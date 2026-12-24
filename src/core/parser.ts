import type { ParsedCardEntry, ParsedDeck } from './types.ts';

type SectionKind = 'commander' | 'main' | 'skip';

const SECTION_HEADERS: Array<{ pattern: RegExp; kind: SectionKind }> = [
  { pattern: /^commander(?:\s*\(\d+\))?:?$/i, kind: 'commander' },
  { pattern: /^command\s+zone:?$/i, kind: 'commander' },
  { pattern: /^deck:?$/i, kind: 'main' },
  { pattern: /^mainboard(?:\s*\(\d+\))?:?$/i, kind: 'main' },
  { pattern: /^main\s+deck:?$/i, kind: 'main' },
  { pattern: /^sideboard(?:\s*\(\d+\))?:?$/i, kind: 'skip' },
  { pattern: /^maybeboard(?:\s*\(\d+\))?:?$/i, kind: 'skip' },
  { pattern: /^considering(?:\s*\(\d+\))?:?$/i, kind: 'skip' },
  { pattern: /^tokens?(?:\s*\(\d+\))?:?$/i, kind: 'skip' },
  { pattern: /^companion:?$/i, kind: 'skip' },
];

function stripLineAnnotations(rawCardPart: string): {
  name: string;
  isCommanderTag: boolean;
  detectedArchidekt: boolean;
  detectedMoxfield: boolean;
} {
  let text = rawCardPart.trim();
  let isCommanderTag = false;
  let detectedArchidekt = false;
  let detectedMoxfield = false;

  // Detect and remove Moxfield commander/foil/etched tags like *CMDR*, *F*, *E*
  if (/\*CMDR\*/i.test(text)) {
    isCommanderTag = true;
    detectedMoxfield = true;
  }
  if (/\*(?:F|E|CMDR)\*/i.test(text)) {
    detectedMoxfield = true;
    text = text.replace(/\*(?:F|E|CMDR)\*/gi, ' ');
  }

  // Detect Archidekt commander/category tags like [Commander{top}], [Ramp], ^Have,#37d67a^
  if (/\[Commander(?:\{[^}]*\})?\]/i.test(text)) {
    isCommanderTag = true;
    detectedArchidekt = true;
  }
  if (/\[[^\]]+\]/.test(text)) {
    detectedArchidekt = true;
    text = text.replace(/\[[^\]]+\]/g, ' ');
  }
  if (/\^[^^]+\^/.test(text)) {
    detectedArchidekt = true;
    text = text.replace(/\^[^^]+\^/g, ' ');
  }

  // Strip Moxfield / MTGO / Archidekt trailing set + collector number: e.g. "(CMM) 410" or "(cmm) 410a" or "(PLST) C19-46"
  const setCollectorMatch = text.match(/^(.*?)\s+\([A-Za-z0-9]{2,6}\)(?:\s+[A-Za-z0-9★\-]+)?\s*$/);
  if (setCollectorMatch && setCollectorMatch[1].trim().length > 0) {
    text = setCollectorMatch[1];
    detectedMoxfield = true;
  }

  // Strip trailing foil markers like "★" or "# ..."
  text = text.replace(/\s+#.*$/, '').replace(/\s+★\s*$/, '').trim();

  // Normalize single slash between DFC faces to " // " only when written as "A / B"
  text = text.replace(/\s+\/\s+/g, ' // ').replace(/\s{2,}/g, ' ').trim();

  return { name: text, isCommanderTag, detectedArchidekt, detectedMoxfield };
}

function normalizeKey(name: string): string {
  return name.toLowerCase().trim();
}

function parseOverrideCommanders(override?: string): Set<string> {
  if (!override || !override.trim()) return new Set();
  return new Set(
    override
      .split(/[\n;]|\s+\|\|\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(normalizeKey)
  );
}

/**
 * Parses a raw Commander decklist in Moxfield, Archidekt, MTGO/Arena, or plain format.
 */
export function parseDecklist(
  rawText: string,
  options?: { deckName?: string; commanderOverride?: string }
): ParsedDeck {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const warnings: string[] = [];
  let section: SectionKind = 'main';
  let sawExplicitCommanderSection = false;
  let sawExplicitCommanderTag = false;
  let skippedSideboardCount = 0;

  let hasArchidekt = false;
  let hasMoxfield = false;
  let hasMtgoX = false;

  // Group parsed entries in blocks separated by blank lines (for fallback commander heuristic)
  const blocks: Array<Array<{ entry: ParsedCardEntry; explicitCommander: boolean }>> = [];
  let currentBlock: Array<{ entry: ParsedCardEntry; explicitCommander: boolean }> = [];

  const flushBlock = () => {
    if (currentBlock.length > 0) {
      blocks.push(currentBlock);
      currentBlock = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBlock();
      continue;
    }

    // Check section headers
    const matchedHeader = SECTION_HEADERS.find((h) => h.pattern.test(trimmed));
    if (matchedHeader) {
      flushBlock();
      section = matchedHeader.kind;
      if (section === 'commander') {
        sawExplicitCommanderSection = true;
      }
      continue;
    }

    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
      continue;
    }

    // Match optional quantity prefix: "1 ", "1x ", "1X "
    const qtyMatch = trimmed.match(/^(\d+)(x)?\s+(.+)$/i);
    const quantity = qtyMatch ? Number.parseInt(qtyMatch[1], 10) : 1;
    if (qtyMatch && qtyMatch[2]) {
      hasMtgoX = true;
    }
    const cardPart = qtyMatch ? qtyMatch[3] : trimmed;

    if (!Number.isFinite(quantity) || quantity <= 0) {
      warnings.push(`Skipped invalid quantity line: "${trimmed}"`);
      continue;
    }

    if (section === 'skip') {
      skippedSideboardCount += quantity;
      continue;
    }

    const stripped = stripLineAnnotations(cardPart);
    if (!stripped.name) {
      warnings.push(`Skipped empty card name on line: "${trimmed}"`);
      continue;
    }

    if (stripped.detectedArchidekt) hasArchidekt = true;
    if (stripped.detectedMoxfield) hasMoxfield = true;

    const explicitCommander = section === 'commander' || stripped.isCommanderTag;
    if (stripped.isCommanderTag) {
      sawExplicitCommanderTag = true;
    }

    currentBlock.push({
      explicitCommander,
      entry: {
        name: stripped.name,
        quantity,
        isCommander: explicitCommander,
        rawLine: trimmed,
      },
    });
  }
  flushBlock();

  const allItems = blocks.flat();
  const overrideSet = parseOverrideCommanders(options?.commanderOverride);

  // Apply explicit commander override if supplied
  if (overrideSet.size > 0) {
    let matchedCount = 0;
    for (const item of allItems) {
      const fullKey = normalizeKey(item.entry.name);
      const frontKey = normalizeKey(item.entry.name.split(' // ')[0]);
      if (overrideSet.has(fullKey) || overrideSet.has(frontKey)) {
        item.entry.isCommander = true;
        item.explicitCommander = true;
        matchedCount += 1;
      } else {
        item.entry.isCommander = false;
        item.explicitCommander = false;
      }
    }
    // If override commander was not listed in the decklist body, add it explicitly
    for (const overrideName of (options?.commanderOverride ?? '')
      .split(/[\n;]|\s+\|\|\s+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      const key = normalizeKey(overrideName);
      const alreadyPresent = allItems.some((item) => {
        const fullKey = normalizeKey(item.entry.name);
        const frontKey = normalizeKey(item.entry.name.split(' // ')[0]);
        return fullKey === key || frontKey === key;
      });
      if (!alreadyPresent) {
        allItems.unshift({
          explicitCommander: true,
          entry: {
            name: overrideName,
            quantity: 1,
            isCommander: true,
            rawLine: `1 ${overrideName} [Override]`,
          },
        });
        matchedCount += 1;
      }
    }
    if (matchedCount === 0) {
      warnings.push('Commander override did not match any card names.');
    }
  } else if (!sawExplicitCommanderSection && !sawExplicitCommanderTag && blocks.length >= 2) {
    // Common Moxfield / MTGO export heuristic: 1–2 cards alone in the first block separated by a blank line
    const firstBlockQty = blocks[0].reduce((sum, item) => sum + item.entry.quantity, 0);
    const totalQty = allItems.reduce((sum, item) => sum + item.entry.quantity, 0);
    if (firstBlockQty >= 1 && firstBlockQty <= 2 && totalQty >= 98) {
      for (const item of blocks[0]) {
        item.entry.isCommander = true;
      }
      warnings.push(
        `Inferred commander(s) from leading block: ${blocks[0].map((i) => i.entry.name).join(', ')}.`
      );
    }
  }

  // Merge duplicates while keeping commander vs mainboard distinct
  const commanderMap = new Map<string, ParsedCardEntry>();
  const mainMap = new Map<string, ParsedCardEntry>();

  for (const { entry } of allItems) {
    const key = normalizeKey(entry.name);
    const target = entry.isCommander ? commanderMap : mainMap;
    const existing = target.get(key);
    if (existing) {
      existing.quantity += entry.quantity;
    } else {
      target.set(key, { ...entry });
    }
  }

  const commanders = [...commanderMap.values()];
  const mainboard = [...mainMap.values()];

  const totalCards =
    commanders.reduce((sum, c) => sum + c.quantity, 0) +
    mainboard.reduce((sum, c) => sum + c.quantity, 0);

  if (commanders.length === 0) {
    warnings.push(
      'No commander detected. Add a "Commander" header, mark with *CMDR*, or enter a Commander override.'
    );
  }
  if (totalCards !== 100 && totalCards > 0) {
    warnings.push(`Deck contains ${totalCards} cards (standard Commander decks have 100).`);
  }

  let detectedFormat: ParsedDeck['detectedFormat'] = 'plain';
  if (hasArchidekt) detectedFormat = 'archidekt';
  else if (hasMoxfield) detectedFormat = 'moxfield';
  else if (hasMtgoX) detectedFormat = 'mtgo';

  return {
    deckName: options?.deckName?.trim() || undefined,
    commanders,
    mainboard,
    skippedSideboardCount,
    detectedFormat,
    warnings,
  };
}
