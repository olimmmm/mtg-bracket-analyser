import { tagCardFunctions, type TagContext } from './tagger.ts';
import type { EnrichedCard, EnrichedDeck, ParsedCardEntry, ParsedDeck } from './types.ts';

const SCRYFALL_BASE = 'https://api.scryfall.com';
const USER_AGENT = 'MTGBracketAnalyzer/1.0';
const BATCH_SIZE = 75;
const RATE_LIMIT_MS = 100;

interface ScryfallCardFace {
  name: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  colors?: string[];
  image_uris?: {
    normal?: string;
    art_crop?: string;
    small?: string;
  };
}

interface ScryfallCard {
  name: string;
  mana_cost?: string | null;
  cmc?: number;
  type_line?: string;
  oracle_text?: string | null;
  color_identity?: string[];
  colors?: string[];
  layout?: string;
  game_changer?: boolean;
  legalities?: Record<string, string>;
  card_faces?: ScryfallCardFace[];
  image_uris?: {
    normal?: string;
    art_crop?: string;
    small?: string;
  };
  scryfall_uri?: string;
}

interface ScryfallCollectionResponse {
  data?: ScryfallCard[];
  not_found?: Array<{ name?: string }>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeName(name: string): string {
  return name.toLowerCase().trim();
}

function frontFaceOf(name: string): string {
  return name.split(' // ')[0].trim();
}

function extractScryfallFields(card: ScryfallCard) {
  const faces = card.card_faces ?? [];
  const oracleText =
    card.oracle_text && card.oracle_text.trim().length > 0
      ? card.oracle_text
      : faces
          .map((f) => `${f.name}: ${f.oracle_text ?? ''}`.trim())
          .filter(Boolean)
          .join('\n//\n');

  const manaCost =
    card.mana_cost && card.mana_cost.trim().length > 0
      ? card.mana_cost
      : faces
          .map((f) => f.mana_cost ?? '')
          .filter(Boolean)
          .join(' // ');

  const typeLine = card.type_line ?? faces.map((f) => f.type_line ?? '').filter(Boolean).join(' // ');
  const colors = card.colors ?? faces[0]?.colors ?? [];
  const imageUri = card.image_uris?.normal ?? faces[0]?.image_uris?.normal;
  const artCropUri = card.image_uris?.art_crop ?? faces[0]?.image_uris?.art_crop;

  return {
    name: card.name,
    frontFaceName: frontFaceOf(card.name),
    manaCost,
    cmc: typeof card.cmc === 'number' ? card.cmc : 0,
    typeLine,
    oracleText,
    colorIdentity: card.color_identity ?? [],
    colors,
    layout: card.layout ?? 'normal',
    gameChanger: Boolean(card.game_changer),
    commanderLegal: card.legalities?.commander !== 'banned' && card.legalities?.commander !== 'not_legal',
    imageUri,
    artCropUri,
    scryfallUri: card.scryfall_uri,
  };
}

function indexScryfallCard(map: Map<string, ReturnType<typeof extractScryfallFields>>, raw: ScryfallCard) {
  const fields = extractScryfallFields(raw);
  map.set(normalizeName(fields.name), fields);
  map.set(normalizeName(fields.frontFaceName), fields);
  if (raw.card_faces) {
    for (const face of raw.card_faces) {
      map.set(normalizeName(face.name), fields);
    }
  }
}

async function fetchCollectionBatch(names: string[]): Promise<ScryfallCollectionResponse> {
  const response = await fetch(`${SCRYFALL_BASE}/cards/collection`, {
    method: 'POST',
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      identifiers: names.map((name) => ({ name })),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Scryfall /cards/collection failed (${response.status}): ${body.slice(0, 200)}`);
  }

  return (await response.json()) as ScryfallCollectionResponse;
}

async function fetchFuzzyCard(name: string): Promise<ScryfallCard | null> {
  try {
    const response = await fetch(
      `${SCRYFALL_BASE}/cards/named?fuzzy=${encodeURIComponent(name)}`,
      {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!response.ok) return null;
    return (await response.json()) as ScryfallCard;
  } catch {
    return null;
  }
}

/**
 * Fetches all card names matching a Scryfall search query (handles pagination).
 */
export async function fetchScryfallQueryNames(query: string): Promise<string[]> {
  const names = new Set<string>();
  let nextUrl: string | null = `${SCRYFALL_BASE}/cards/search?q=${encodeURIComponent(query)}`;

  while (nextUrl) {
    const response = await fetch(nextUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      if (response.status === 404) break;
      throw new Error(`Scryfall search failed (${response.status}) for query "${query}"`);
    }

    const payload = (await response.json()) as {
      data?: Array<{ name: string }>;
      has_more?: boolean;
      next_page?: string;
    };

    for (const card of payload.data ?? []) {
      names.add(card.name);
      names.add(frontFaceOf(card.name));
    }

    nextUrl = payload.has_more && payload.next_page ? payload.next_page : null;
    if (nextUrl) await sleep(RATE_LIMIT_MS);
  }

  return [...names];
}

function buildEnrichedEntry(
  entry: ParsedCardEntry,
  fields: ReturnType<typeof extractScryfallFields>,
  tagCtx?: TagContext
): EnrichedCard {
  const tags = tagCardFunctions(fields, tagCtx);
  return {
    ...fields,
    quantity: entry.quantity,
    isCommander: entry.isCommander,
    tags,
  };
}

/**
 * Enriches a parsed decklist via Scryfall /cards/collection (<=75 cards/request, rate limited).
 */
export async function enrichDeckWithScryfall(
  parsed: ParsedDeck,
  options?: {
    sourceType?: 'paste' | 'moxfield';
    sourceUrl?: string;
    deckName?: string;
    rule0ColorIdentity?: string[];
    tagContext?: TagContext;
  }
): Promise<EnrichedDeck> {
  const allEntries = [...parsed.commanders, ...parsed.mainboard];
  const uniqueNames: string[] = [];
  const seen = new Set<string>();

  for (const entry of allEntries) {
    const key = normalizeName(entry.name);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueNames.push(entry.name);
    }
  }

  const cardMap = new Map<string, ReturnType<typeof extractScryfallFields>>();
  const notFoundNames: string[] = [];
  let batchCount = 0;

  for (let i = 0; i < uniqueNames.length; i += BATCH_SIZE) {
    if (batchCount > 0) await sleep(RATE_LIMIT_MS);
    const chunk = uniqueNames.slice(i, i + BATCH_SIZE);
    batchCount += 1;
    const result = await fetchCollectionBatch(chunk);
    for (const card of result.data ?? []) {
      indexScryfallCard(cardMap, card);
    }
    for (const nf of result.not_found ?? []) {
      if (nf.name) notFoundNames.push(nf.name);
    }
  }

  // Fuzzy fallback for any unmatched entries (e.g., front-face-only DFC names)
  const unresolvedCards: string[] = [];
  for (const missing of notFoundNames) {
    if (cardMap.has(normalizeName(missing)) || cardMap.has(normalizeName(frontFaceOf(missing)))) {
      continue;
    }
    await sleep(RATE_LIMIT_MS);
    const fuzzy = await fetchFuzzyCard(frontFaceOf(missing));
    if (fuzzy) {
      indexScryfallCard(cardMap, fuzzy);
      // Map original user query string so lookups succeed
      cardMap.set(normalizeName(missing), extractScryfallFields(fuzzy));
    } else {
      unresolvedCards.push(missing);
    }
  }

  const resolveEntry = (entry: ParsedCardEntry): EnrichedCard | null => {
    const hit =
      cardMap.get(normalizeName(entry.name)) ??
      cardMap.get(normalizeName(frontFaceOf(entry.name)));
    if (!hit) return null;
    return buildEnrichedEntry(entry, hit, options?.tagContext);
  };

  const commanders = parsed.commanders.map(resolveEntry).filter((c): c is EnrichedCard => c !== null);
  const mainboard = parsed.mainboard.map(resolveEntry).filter((c): c is EnrichedCard => c !== null);

  // Derive deck color identity (prefer commanders; fall back to union of mainboard)
  const ciSet = new Set<string>();
  const ciSource = commanders.length > 0 ? commanders : mainboard;
  for (const c of ciSource) {
    for (const pip of c.colorIdentity) {
      ciSet.add(pip);
    }
  }
  const colorOrder = ['W', 'U', 'B', 'R', 'G'];
  const colorIdentity = colorOrder.filter((pip) => ciSet.has(pip));

  const fallbackName =
    options?.deckName?.trim() ||
    parsed.deckName?.trim() ||
    (commanders.length > 0 ? `${commanders.map((c) => c.frontFaceName).join(' / ')}` : 'Untitled Commander Deck');

  return {
    deckName: fallbackName,
    sourceType: options?.sourceType ?? 'paste',
    sourceUrl: options?.sourceUrl,
    commanders,
    mainboard,
    colorIdentity,
    ...(options?.rule0ColorIdentity && options.rule0ColorIdentity.length > 0
      ? { rule0ColorIdentity: colorOrder.filter((pip) => options.rule0ColorIdentity!.includes(pip)) }
      : {}),
    unresolvedCards,
    skippedSideboardCount: parsed.skippedSideboardCount,
    warnings: parsed.warnings,
    scryfallBatchCount: batchCount,
  };
}
