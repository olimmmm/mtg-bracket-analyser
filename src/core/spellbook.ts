import type { ComboEntry, EnrichedDeck } from './types.ts';

const SPELLBOOK_BASE = 'https://backend.commanderspellbook.com';

export interface SpellbookResult {
  twoCardDefinite: ComboEntry[];
  twoCardArguable: ComboEntry[];
  threePlusCard: ComboEntry[];
  totalFound: number;
  source: 'estimate-bracket' | 'find-my-combos' | 'unavailable';
  warning?: string;
  flaggedGameChangers: string[];
  flaggedMLDCards: string[];
  flaggedExtraTurnCards: string[];
  flaggedBannedCards: string[];
}

interface SpellbookCardItem {
  card: { name: string };
  quantity: number;
  banned?: boolean;
  gameChanger?: boolean;
  massLandDenial?: boolean;
  extraTurn?: boolean;
}

interface SpellbookRequiresItem {
  template: {
    id: number;
    name: string;
    scryfallQuery?: string;
  };
  quantity?: number;
}

interface SpellbookComboObj {
  id: string;
  uses: Array<{ card: { name: string } }>;
  requires?: SpellbookRequiresItem[];
  produces: Array<{ feature: { name: string } }>;
  manaNeeded?: string;
  description?: string;
  easyPrerequisites?: string;
  notablePrerequisites?: string;
}

interface EstimateBracketResponse {
  cards?: SpellbookCardItem[];
  combos?: Array<{
    combo: SpellbookComboObj;
    relevant?: boolean;
    borderlineRelevant?: boolean;
    definitelyTwoCard?: boolean;
    arguablyTwoCard?: boolean;
    speed?: number | null;
    massLandDenial?: boolean;
    extraTurn?: boolean;
    lock?: boolean;
  }>;
}

interface FindMyCombosResponse {
  results?: {
    included?: Array<SpellbookComboObj & { bracketTag?: string }>;
  };
}

function resolveTemplateCards(
  requires: SpellbookRequiresItem[] | undefined,
  existingUses: string[],
  deck?: EnrichedDeck
): string[] {
  if (!requires || requires.length === 0) return [];
  const usedLower = new Set(existingUses.map((u) => u.toLowerCase().trim()));
  const deckCards = deck ? [...deck.commanders, ...deck.mainboard] : [];
  const resolved: string[] = [];

  const isNonlandPermanent = (typeLine: string) => {
    const front = typeLine.split('//')[0];
    return !/\b(?:land|instant|sorcery)\b/i.test(front);
  };

  for (const req of requires) {
    const qty = Math.max(1, req.quantity ?? 1);
    const tplName = (req.template?.name ?? '').trim();
    const query = (req.template?.scryfallQuery ?? '').trim();
    const lowerTpl = tplName.toLowerCase();

    const candidates = deckCards.filter((card) => {
      const lowerFull = card.name.toLowerCase().trim();
      const lowerFront = card.frontFaceName.toLowerCase().trim();
      if (usedLower.has(lowerFull) || usedLower.has(lowerFront)) return false;

      const frontType = card.typeLine.split('//')[0];
      const kwMatch = query.match(/\bkw:([a-z0-9_-]+)/i);
      if (kwMatch) {
        return new RegExp(`\\b${kwMatch[1]}\\b`, 'i').test(card.oracleText);
      }

      if (/earthbend/i.test(lowerTpl)) {
        return /\bearthbend\b/i.test(card.oracleText);
      }

      if (/castable for \{c\}|mv<=1.*mana=\{c\}/i.test(`${lowerTpl} ${query}`)) {
        if (!isNonlandPermanent(card.typeLine)) return false;
        const mc = card.manaCost.trim();
        return card.cmc === 0 || mc === '{1}' || mc === '{C}' || mc === '{0}';
      }

      if (/castable for \{0\}|\bmv=0\b/i.test(`${lowerTpl} ${query}`)) {
        if (!isNonlandPermanent(card.typeLine)) return false;
        if (/noncreature|-t:creature/i.test(`${lowerTpl} ${query}`) && /\bcreature\b/i.test(frontType)) {
          return false;
        }
        if (/survives/i.test(lowerTpl) && /\bcreature\b/i.test(frontType)) {
          return false;
        }
        return card.cmc === 0;
      }

      const typeMatch = query.match(/\bt:([a-z]+)/i);
      if (typeMatch) {
        return new RegExp(`\\b${typeMatch[1]}\\b`, 'i').test(frontType);
      }

      return false;
    });

    // Prefer fast mana / artifact rocks first, then lowest MV, then alphabetical
    candidates.sort((a, b) => {
      const aRock = a.tags.includes('fast_mana') || a.tags.includes('ramp') ? 0 : 1;
      const bRock = b.tags.includes('fast_mana') || b.tags.includes('ramp') ? 0 : 1;
      if (aRock !== bRock) return aRock - bRock;
      if (a.cmc !== b.cmc) return a.cmc - b.cmc;
      return a.frontFaceName.localeCompare(b.frontFaceName);
    });

    let added = 0;
    for (const c of candidates) {
      if (added >= qty) break;
      const pick = c.frontFaceName || c.name;
      usedLower.add(pick.toLowerCase().trim());
      usedLower.add(c.name.toLowerCase().trim());
      resolved.push(pick);
      added++;
    }
    while (added < qty) {
      resolved.push(tplName ? `[${tplName}]` : '[Additional Piece]');
      added++;
    }
  }

  return resolved;
}

function resolveBasicLandPrerequisite(
  uses: string[],
  prerequisites: string,
  deck?: EnrichedDeck
): string[] {
  if (!deck || uses.length !== 2 || !prerequisites) return uses;
  const match = prerequisites.match(/\bbasic (Plains|Island|Swamp|Mountain|Forest)\b/i);
  if (!match) return uses;
  const landType = match[1].toLowerCase();
  const deckCards = [...deck.commanders, ...deck.mainboard];
  const basic = deckCards.find(
    (c) => /\bbasic\b/i.test(c.typeLine) && new RegExp(`\\b${landType}\\b`, 'i').test(c.typeLine)
  );
  if (!basic) return uses;
  const name = basic.frontFaceName || basic.name;
  if (uses.some((u) => u.toLowerCase().trim() === name.toLowerCase().trim())) return uses;
  return [...uses, name];
}

function mapComboEntry(
  combo: SpellbookComboObj,
  flags: {
    definitelyTwoCard: boolean;
    arguablyTwoCard: boolean;
    speed: number | null;
    massLandDenial: boolean;
    extraTurn: boolean;
    lock: boolean;
  },
  deck?: EnrichedDeck
): ComboEntry {
  const prereqs = [combo.easyPrerequisites, combo.notablePrerequisites]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join(' ');

  const baseUses = combo.uses.map((u) => u.card.name);
  const resolvedReqs = resolveTemplateCards(combo.requires, baseUses, deck);
  let fullUses = [...baseUses, ...resolvedReqs];

  if (!flags.definitelyTwoCard && !flags.arguablyTwoCard && fullUses.length === 2) {
    fullUses = resolveBasicLandPrerequisite(fullUses, prereqs, deck);
  }

  const distinctCount = new Set(fullUses.map((u) => u.toLowerCase().trim())).size;
  const isActuallyThreePlus = distinctCount >= 3;

  return {
    id: combo.id,
    uses: fullUses,
    produces: combo.produces.map((p) => p.feature.name),
    manaNeeded: combo.manaNeeded ?? '',
    speed: flags.speed,
    description: combo.description ?? '',
    prerequisites: prereqs,
    definitelyTwoCard: isActuallyThreePlus ? false : flags.definitelyTwoCard,
    arguablyTwoCard: isActuallyThreePlus ? false : flags.arguablyTwoCard,
    massLandDenial: flags.massLandDenial,
    extraTurn: flags.extraTurn,
    lock: flags.lock,
  };
}

function buildPayload(deck: EnrichedDeck) {
  return {
    main: deck.mainboard.map((c) => ({ card: c.name, quantity: c.quantity })),
    commanders: deck.commanders.map((c) => ({ card: c.name, quantity: c.quantity })),
  };
}

/**
 * Parses total numeric mana cost from a Commander Spellbook manaNeeded string
 * (e.g., "{10}{U}{U}{U}" -> 13, "{2}{G}" -> 3).
 */
export function parseManaNeededTotal(manaNeeded: string): number {
  if (!manaNeeded) return 0;
  let total = 0;
  const tokens = manaNeeded.match(/\{([^}]+)\}/g) ?? [];
  for (const raw of tokens) {
    const inner = raw.slice(1, -1).trim();
    if (/^\d+$/.test(inner)) {
      total += Number.parseInt(inner, 10);
    } else if (/^[WUBRGC]$|^[WUBRG]\/[WUBRG2P]$/i.test(inner)) {
      total += 1;
    }
  }
  return total;
}

function isManaIntensiveScalingFinisher(entry: ComboEntry): boolean {
  const totalMana = parseManaNeededTotal(entry.manaNeeded);
  // Guard massive late-game scaling mana dumps (e.g. 13-mana Prologue to Phyresis + Expansion Algorithm)
  // from being auto-labeled Definite 2-Card Combos.
  if (totalMana >= 10) return true;
  if (entry.speed !== null && entry.speed <= 1 && totalMana >= 8) return true;
  return false;
}

const DECISIVE_COMBO_OUTPUT_REGEX =
  /\b(?:win the game|loses? the game|damage|lifeloss|life loss|poison|(?<!self-)mill\b|(?:near-)?infinite (?:[a-z]+ )*mana\b|card draw|draw your library|creature tokens?|treasure tokens?|clue tokens?|food tokens?|blood tokens?|tokens?\b|infinitely large|infinite power|infinite \+1\/\+1|extra turn|infinite turns|combat phase|sacrifices? all|destroy all|exile all|return all|take control|steal|lock|can't cast|can't play|skip|infinite lifegain(?! triggers)|near-infinite lifegain(?! triggers))\b/i;

/**
 * Returns true when a 2-card combo only loops untaps, taps, or bare triggers
 * (ETB/LTB/death/storm/cast/scry/self-mill) without winning, locking the table,
 * or generating decisive resources (mana, cards, tokens, damage, mill, counters) on its own.
 */
export function isDoNothingTwoCardLoop(entry: ComboEntry): boolean {
  if (entry.lock || entry.extraTurn || entry.massLandDenial) return false;
  if (!entry.produces || entry.produces.length === 0) return false;
  return !entry.produces.some((feature) => DECISIVE_COMBO_OUTPUT_REGEX.test(feature));
}

/**
 * Cleans and deduplicates Spellbook combo lists:
 * 1. Overrides Commander Spellbook's "commander doesn't count" convention: any combo with
 *    3+ distinct participating cards (including the commander) is classified under threePlusCard.
 * 2. Demotes mana-intensive scaling finishers (e.g. >=10 mana or speed<=1 & >=8 mana) from definite 2-card to arguable 2-card.
 * 3. Demotes do-nothing 2-card loops (pure untap/trigger loops without decisive win/resource output) to arguable 2-card.
 * 4. Deduplicates exact card-set duplicates across and within tiers.
 * 5. Drops bare 1- or 2-card template partials from threePlusCard when superseded by a complete combo containing those exact cards.
 */
export function cleanAndDeduplicateCombos(raw: {
  twoCardDefinite: ComboEntry[];
  twoCardArguable: ComboEntry[];
  threePlusCard: ComboEntry[];
}): {
  twoCardDefinite: ComboEntry[];
  twoCardArguable: ComboEntry[];
  threePlusCard: ComboEntry[];
} {
  const twoCardDefinite: ComboEntry[] = [];
  const twoCardArguable: ComboEntry[] = [];
  const threePlusCard: ComboEntry[] = [...raw.threePlusCard];

  const distinctCardCount = (uses: string[]) =>
    new Set(uses.map((u) => u.toLowerCase().trim())).size;

  for (const entry of raw.twoCardDefinite) {
    if (distinctCardCount(entry.uses) >= 3) {
      threePlusCard.push({
        ...entry,
        definitelyTwoCard: false,
        arguablyTwoCard: false,
      });
    } else if (isManaIntensiveScalingFinisher(entry) || isDoNothingTwoCardLoop(entry)) {
      twoCardArguable.push({
        ...entry,
        definitelyTwoCard: false,
        arguablyTwoCard: true,
      });
    } else {
      twoCardDefinite.push(entry);
    }
  }

  for (const entry of raw.twoCardArguable) {
    if (distinctCardCount(entry.uses) >= 3) {
      threePlusCard.push({
        ...entry,
        definitelyTwoCard: false,
        arguablyTwoCard: false,
      });
    } else {
      twoCardArguable.push(entry);
    }
  }

  const keyOf = (uses: string[]) =>
    uses
      .map((u) => u.toLowerCase().trim())
      .sort()
      .join('||');

  const dedupeExact = (list: ComboEntry[]): ComboEntry[] => {
    const seen = new Set<string>();
    const out: ComboEntry[] = [];
    for (const item of list) {
      const k = keyOf(item.uses);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    return out;
  };

  const defClean = dedupeExact(twoCardDefinite);
  const argClean = dedupeExact(twoCardArguable);
  const threeDeduped = dedupeExact(threePlusCard);

  const allCompleteSets = [...defClean, ...argClean, ...threeDeduped].map(
    (c) => new Set(c.uses.map((u) => u.toLowerCase().trim()))
  );

  const threeClean = threeDeduped.filter((entry) => {
    // Only filter bare 1-2 card template partials when a concrete superset combo is already listed.
    if (entry.uses.length > 2) return true;
    const entryCards = entry.uses.map((u) => u.toLowerCase().trim());
    const hasStrictSuperset = allCompleteSets.some(
      (other) => other.size > entryCards.length && entryCards.every((c) => other.has(c))
    );
    return !hasStrictSuperset;
  });

  return {
    twoCardDefinite: defClean,
    twoCardArguable: argClean,
    threePlusCard: threeClean,
  };
}

/**
 * Queries Commander Spellbook /estimate-bracket/ (with fallback to /find-my-combos/)
 * for deterministic 2-card and 3+ card combo detection plus Dec 2026 card flags.
 */
export async function lookupSpellbookCombos(deck: EnrichedDeck): Promise<SpellbookResult> {
  const body = JSON.stringify(buildPayload(deck));

  try {
    const response = await fetch(`${SPELLBOOK_BASE}/estimate-bracket/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'MTGBracketAnalyzer/1.0',
      },
      body,
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = (await response.json()) as EstimateBracketResponse;
    const rawTwoDef: ComboEntry[] = [];
    const rawTwoArg: ComboEntry[] = [];
    const rawThreePlus: ComboEntry[] = [];

    for (const item of data.combos ?? []) {
      const entry = mapComboEntry(
        item.combo,
        {
          definitelyTwoCard: Boolean(item.definitelyTwoCard),
          arguablyTwoCard: Boolean(item.arguablyTwoCard),
          speed: typeof item.speed === 'number' ? item.speed : null,
          massLandDenial: Boolean(item.massLandDenial),
          extraTurn: Boolean(item.extraTurn),
          lock: Boolean(item.lock),
        },
        deck
      );

      if (entry.definitelyTwoCard) {
        rawTwoDef.push(entry);
      } else if (entry.arguablyTwoCard) {
        rawTwoArg.push(entry);
      } else {
        rawThreePlus.push(entry);
      }
    }

    const { twoCardDefinite, twoCardArguable, threePlusCard } = cleanAndDeduplicateCombos({
      twoCardDefinite: rawTwoDef,
      twoCardArguable: rawTwoArg,
      threePlusCard: rawThreePlus,
    });

    const flaggedGameChangers: string[] = [];
    const flaggedMLDCards: string[] = [];
    const flaggedExtraTurnCards: string[] = [];
    const flaggedBannedCards: string[] = [];

    for (const card of data.cards ?? []) {
      if (card.gameChanger) flaggedGameChangers.push(card.card.name);
      if (card.massLandDenial) flaggedMLDCards.push(card.card.name);
      if (card.extraTurn) flaggedExtraTurnCards.push(card.card.name);
      if (card.banned) flaggedBannedCards.push(card.card.name);
    }

    return {
      twoCardDefinite,
      twoCardArguable,
      threePlusCard,
      totalFound: twoCardDefinite.length + twoCardArguable.length + threePlusCard.length,
      source: 'estimate-bracket',
      flaggedGameChangers,
      flaggedMLDCards,
      flaggedExtraTurnCards,
      flaggedBannedCards,
    };
  } catch (primaryErr) {
    // Fallback to /find-my-combos/
    try {
      const response = await fetch(`${SPELLBOOK_BASE}/find-my-combos/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'MTGBracketAnalyzer/1.0',
        },
        body,
        signal: AbortSignal.timeout(20_000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as FindMyCombosResponse;
      const rawTwoDef: ComboEntry[] = [];
      const rawThreePlus: ComboEntry[] = [];

      for (const combo of data.results?.included ?? []) {
        const producesExtraTurn = combo.produces.some((p) =>
          /extra turn|infinite turns/i.test(p.feature.name)
        );
        const producesMLD = combo.produces.some((p) =>
          /destroy all lands|mass land/i.test(p.feature.name)
        );
        const entry = mapComboEntry(
          combo,
          {
            definitelyTwoCard: combo.uses.length === 2 && (combo.requires?.length ?? 0) === 0,
            arguablyTwoCard: false,
            speed: null,
            massLandDenial: producesMLD,
            extraTurn: producesExtraTurn,
            lock: combo.produces.some((p) => /lock|can't cast|can't play/i.test(p.feature.name)),
          },
          deck
        );

        if (entry.definitelyTwoCard) rawTwoDef.push(entry);
        else rawThreePlus.push(entry);
      }

      const { twoCardDefinite, twoCardArguable, threePlusCard } = cleanAndDeduplicateCombos({
        twoCardDefinite: rawTwoDef,
        twoCardArguable: [],
        threePlusCard: rawThreePlus,
      });

      return {
        twoCardDefinite,
        twoCardArguable,
        threePlusCard,
        totalFound: twoCardDefinite.length + twoCardArguable.length + threePlusCard.length,
        source: 'find-my-combos',
        warning: `Used /find-my-combos/ fallback because /estimate-bracket/ failed (${primaryErr instanceof Error ? primaryErr.message : 'error'}).`,
        flaggedGameChangers: [],
        flaggedMLDCards: [],
        flaggedExtraTurnCards: [],
        flaggedBannedCards: [],
      };
    } catch (fallbackErr) {
      return {
        twoCardDefinite: [],
        twoCardArguable: [],
        threePlusCard: [],
        totalFound: 0,
        source: 'unavailable',
        warning: `Commander Spellbook lookup unavailable (${fallbackErr instanceof Error ? fallbackErr.message : 'error'}). Combo audit skipped.`,
        flaggedGameChangers: [],
        flaggedMLDCards: [],
        flaggedExtraTurnCards: [],
        flaggedBannedCards: [],
      };
    }
  }
}
