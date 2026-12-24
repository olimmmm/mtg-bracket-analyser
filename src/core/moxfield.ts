import type { ParsedCardEntry, ParsedDeck } from './types.ts';

export type MoxfieldImportResult =
  | {
      ok: true;
      deck: ParsedDeck;
      deckUrl: string;
      deckName: string;
    }
  | {
      ok: false;
      blockedByCloudflare: boolean;
      status?: number;
      deckUrl: string;
      message: string;
    };

export function extractMoxfieldId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/moxfield\.com\/decks\/([A-Za-z0-9_-]+)/i);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Za-z0-9_-]{10,32}$/.test(trimmed)) return trimmed;
  return null;
}

interface MoxfieldBoardCard {
  quantity?: number;
  card?: { name?: string };
}

interface MoxfieldApiResponse {
  name?: string;
  boards?: {
    commanders?: { cards?: Record<string, MoxfieldBoardCard> };
    mainboard?: { cards?: Record<string, MoxfieldBoardCard> };
    sideboard?: { cards?: Record<string, MoxfieldBoardCard> };
    maybeboard?: { cards?: Record<string, MoxfieldBoardCard> };
  };
}

/**
 * Best-effort Moxfield URL fetcher.
 * Does NOT attempt to bypass Cloudflare or bot checks; returns a clean fallback
 * guiding the user to Export -> Copy for Moxfield if blocked (HTTP 403).
 */
export async function fetchMoxfieldDeck(urlOrId: string): Promise<MoxfieldImportResult> {
  const id = extractMoxfieldId(urlOrId);
  const deckUrl = id ? `https://www.moxfield.com/decks/${id}` : urlOrId.trim();

  if (!id) {
    return {
      ok: false,
      blockedByCloudflare: false,
      deckUrl,
      message: 'Could not find a valid Moxfield deck ID in that URL. Expected format: https://moxfield.com/decks/<id>',
    };
  }

  try {
    const response = await fetch(`https://api2.moxfield.com/v3/decks/all/${encodeURIComponent(id)}`, {
      method: 'GET',
      headers: {
        'User-Agent': 'MTGBracketAnalyzer/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (response.status === 403 || contentType.includes('text/html')) {
      return {
        ok: false,
        blockedByCloudflare: true,
        status: response.status,
        deckUrl,
        message:
          'Moxfield blocked automated requests from this network (Cloudflare 403). Open your deck on Moxfield, click Export → Copy for Moxfield, and paste the decklist into the Paste tab below.',
      };
    }

    if (response.status === 404) {
      return {
        ok: false,
        blockedByCloudflare: false,
        status: 404,
        deckUrl,
        message: 'Moxfield deck not found (404). Make sure the deck exists and is set to Public or Unlisted.',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        blockedByCloudflare: false,
        status: response.status,
        deckUrl,
        message: `Moxfield returned HTTP ${response.status}. You can export and paste the decklist directly instead.`,
      };
    }

    const data = (await response.json()) as MoxfieldApiResponse;
    const commanders: ParsedCardEntry[] = [];
    const mainboard: ParsedCardEntry[] = [];

    for (const item of Object.values(data.boards?.commanders?.cards ?? {})) {
      if (item.card?.name) {
        commanders.push({
          name: item.card.name,
          quantity: item.quantity ?? 1,
          isCommander: true,
          rawLine: `${item.quantity ?? 1} ${item.card.name}`,
        });
      }
    }

    for (const item of Object.values(data.boards?.mainboard?.cards ?? {})) {
      if (item.card?.name) {
        mainboard.push({
          name: item.card.name,
          quantity: item.quantity ?? 1,
          isCommander: false,
          rawLine: `${item.quantity ?? 1} ${item.card.name}`,
        });
      }
    }

    const skippedSideboardCount =
      Object.values(data.boards?.sideboard?.cards ?? {}).reduce((s, c) => s + (c.quantity ?? 0), 0) +
      Object.values(data.boards?.maybeboard?.cards ?? {}).reduce((s, c) => s + (c.quantity ?? 0), 0);

    const deckName = data.name?.trim() || `Moxfield Deck (${id})`;
    return {
      ok: true,
      deckUrl,
      deckName,
      deck: {
        deckName,
        commanders,
        mainboard,
        skippedSideboardCount,
        detectedFormat: 'moxfield',
        warnings: [],
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      blockedByCloudflare: false,
      deckUrl,
      message: `Unable to reach Moxfield (${message}). Please export via Export → Copy for Moxfield and paste the text directly.`,
    };
  }
}
