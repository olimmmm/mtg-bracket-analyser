import gameChangersConfig from '../config/game-changers.json' with { type: 'json' };
import { cleanAndDeduplicateCombos, type SpellbookResult } from './spellbook.ts';
import {
  isExcludedFromMLD,
  isExtraCombatCard,
  isExtraTurnBlockerOrOpponentGift,
  isLoseTheGameExtraTurn,
  isLossTriggerBypassEnabler,
  isRepeatableExtraTurnPermanent,
  isSpellRecursionOrCopyCard,
} from './tagger.ts';
import type {
  BracketNumber,
  DeckStats,
  EnrichedCard,
  EnrichedDeck,
  GameChangerMatch,
  Stream3Output,
} from './types.ts';

interface GcConfigEntry {
  name: string;
  category: string;
  isPermanentFastMana: boolean;
}

const GC_LOOKUP = new Map<string, GcConfigEntry>();
for (const entry of gameChangersConfig.cards) {
  GC_LOOKUP.set(entry.name.toLowerCase(), entry);
}

function normalizeName(name: string): string {
  return name.toLowerCase().trim();
}

function findGameChangerMeta(card: EnrichedCard): GcConfigEntry | undefined {
  return (
    GC_LOOKUP.get(normalizeName(card.name)) ??
    GC_LOOKUP.get(normalizeName(card.frontFaceName))
  );
}

function computeDeckStats(deck: EnrichedDeck): DeckStats {
  const allCards = [...deck.commanders, ...deck.mainboard];
  let totalCards = 0;
  let commanderCount = 0;
  let landCount = 0;
  let basicLandCount = 0;
  let nonBasicLandCount = 0;
  let tappedLandCount = 0;
  let cleanFixingLandCount = 0;
  let colorlessUtilityLandCount = 0;
  let nonLandCount = 0;
  let nonLandCmcSum = 0;
  let allCmcSum = 0;

  const manaCurve: Record<string, number> = {
    '0': 0,
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
    '7+': 0,
  };

  const typeBreakdown: Record<string, number> = {
    Creature: 0,
    Instant: 0,
    Sorcery: 0,
    Artifact: 0,
    Enchantment: 0,
    Planeswalker: 0,
    Battle: 0,
    Land: 0,
  };

  const functionCounts = {
    ramp: 0,
    fastMana: 0,
    draw: 0,
    removal: 0,
    counterspell: 0,
    wipe: 0,
    tutor: 0,
    recursion: 0,
    protection: 0,
  };

  for (const card of allCards) {
    const qty = card.quantity;
    totalCards += qty;
    if (card.isCommander) commanderCount += qty;
    allCmcSum += card.cmc * qty;

    const tl = card.typeLine;
    const isLand = /\bland\b/i.test(tl);

    if (isLand) {
      landCount += qty;
      typeBreakdown.Land += qty;
      if (/\bbasic\b/i.test(tl)) basicLandCount += qty;
      else nonBasicLandCount += qty;
      if (card.tags.includes('tapped_land')) tappedLandCount += qty;
      if (card.tags.includes('clean_fixing_land')) cleanFixingLandCount += qty;
      if (card.tags.includes('colorless_utility_land')) colorlessUtilityLandCount += qty;
    } else {
      nonLandCount += qty;
      nonLandCmcSum += card.cmc * qty;
      const bucket = Math.floor(card.cmc);
      const key = bucket >= 7 ? '7+' : String(Math.max(0, bucket));
      manaCurve[key] = (manaCurve[key] ?? 0) + qty;

      if (/\bcreature\b/i.test(tl)) typeBreakdown.Creature += qty;
      if (/\binstant\b/i.test(tl)) typeBreakdown.Instant += qty;
      if (/\bsorcery\b/i.test(tl)) typeBreakdown.Sorcery += qty;
      if (/\bartifact\b/i.test(tl)) typeBreakdown.Artifact += qty;
      if (/\benchantment\b/i.test(tl)) typeBreakdown.Enchantment += qty;
      if (/\bplaneswalker\b/i.test(tl)) typeBreakdown.Planeswalker += qty;
      if (/\bbattle\b/i.test(tl)) typeBreakdown.Battle += qty;
    }

    if (card.tags.includes('ramp')) functionCounts.ramp += qty;
    if (card.tags.includes('fast_mana')) functionCounts.fastMana += qty;
    if (card.tags.includes('draw')) functionCounts.draw += qty;
    if (card.tags.includes('removal')) functionCounts.removal += qty;
    if (card.tags.includes('counterspell')) functionCounts.counterspell += qty;
    if (card.tags.includes('wipe')) functionCounts.wipe += qty;
    if (card.tags.includes('tutor')) functionCounts.tutor += qty;
    if (card.tags.includes('recursion')) functionCounts.recursion += qty;
    if (card.tags.includes('protection')) functionCounts.protection += qty;
  }

  return {
    totalCards,
    commanderCount,
    nonLandCount,
    landCount,
    basicLandCount,
    nonBasicLandCount,
    tappedLandCount,
    tappedLandRatio: landCount > 0 ? Number((tappedLandCount / landCount).toFixed(3)) : 0,
    cleanFixingLandCount,
    colorlessUtilityLandCount,
    avgCmcNonLand: nonLandCount > 0 ? Number((nonLandCmcSum / nonLandCount).toFixed(2)) : 0,
    avgCmcAll: totalCards > 0 ? Number((allCmcSum / totalCards).toFixed(2)) : 0,
    manaCurve,
    typeBreakdown,
    functionCounts,
  };
}

/**
 * Pure deterministic December 14, 2026 Commander Brackets Rules Engine (Stream 3).
 */
export function evaluateDeterministicRules(
  deck: EnrichedDeck,
  spellbookRaw: SpellbookResult
): Stream3Output {
  const cleanedCombos = cleanAndDeduplicateCombos({
    twoCardDefinite: spellbookRaw.twoCardDefinite,
    twoCardArguable: spellbookRaw.twoCardArguable,
    threePlusCard: spellbookRaw.threePlusCard,
  });
  const spellbook: SpellbookResult = {
    ...spellbookRaw,
    ...cleanedCombos,
    totalFound:
      cleanedCombos.twoCardDefinite.length +
      cleanedCombos.twoCardArguable.length +
      cleanedCombos.threePlusCard.length,
  };

  const allCards = [...deck.commanders, ...deck.mainboard];
  const spellbookGcSet = new Set(spellbook.flaggedGameChangers.map(normalizeName));
  const spellbookMldSet = new Set(spellbook.flaggedMLDCards.map(normalizeName));
  const spellbookExtraTurnSet = new Set(spellbook.flaggedExtraTurnCards.map(normalizeName));
  const spellbookBannedSet = new Set(spellbook.flaggedBannedCards.map(normalizeName));

  const gameChangers: GameChangerMatch[] = [];
  const seenGc = new Set<string>();
  const mldCards = new Set<string>();
  const standardExtraTurnCards = new Set<string>();
  const loseTheGameExtraTurnCards = new Set<string>();
  const repeatableExtraTurnEngines = new Set<string>();
  const lossBypassEnablers = new Set<string>();
  const extraCombatCards = new Set<string>();
  const bannedCards = new Set<string>();
  let hasSolRing = false;
  let spellRecursionCount = 0;

  for (const card of allCards) {
    const lowerFull = normalizeName(card.name);
    const lowerFront = normalizeName(card.frontFaceName);

    if (lowerFront === 'sol ring') {
      hasSolRing = true;
    }

    // --- Game Changers (union of Dec 2026 local config + Scryfall live + Spellbook live) ---
    const configHit = findGameChangerMeta(card);
    const scryfallHit = card.gameChanger;
    const spellbookHit = spellbookGcSet.has(lowerFull) || spellbookGcSet.has(lowerFront);

    if ((configHit || scryfallHit || spellbookHit) && !seenGc.has(lowerFront)) {
      seenGc.add(lowerFront);
      const sources: string[] = [];
      if (configHit) sources.push('Dec 2026 List');
      if (scryfallHit) sources.push('Scryfall');
      if (spellbookHit) sources.push('Spellbook');

      gameChangers.push({
        name: configHit?.name ?? card.frontFaceName,
        category: configHit?.category ?? 'Uncategorized (Live Sync)',
        isPermanentFastMana: Boolean(configHit?.isPermanentFastMana),
        source: sources.join(' + '),
      });
    }

    // --- MLD (explicitly excludes high-mana non-lock creatures like Vorinclex, Voice of Hunger) ---
    if (
      !isExcludedFromMLD(lowerFull) &&
      !isExcludedFromMLD(lowerFront) &&
      (card.tags.includes('mld') ||
        spellbookMldSet.has(lowerFull) ||
        spellbookMldSet.has(lowerFront))
    ) {
      mldCards.add(card.frontFaceName);
    }

    // --- Extra Turns (excludes extra-turn blockers like Trouble in Pairs & opponent gifts like Perch Protection) ---
    if (
      !isExtraTurnBlockerOrOpponentGift(card.oracleText) &&
      (card.tags.includes('extra_turn') ||
        spellbookExtraTurnSet.has(lowerFull) ||
        spellbookExtraTurnSet.has(lowerFront))
    ) {
      if (isLoseTheGameExtraTurn(card)) {
        loseTheGameExtraTurnCards.add(card.frontFaceName);
      } else {
        standardExtraTurnCards.add(card.frontFaceName);
        if (isRepeatableExtraTurnPermanent(card)) {
          repeatableExtraTurnEngines.add(card.frontFaceName);
        }
      }
    }

    // --- End-step loss-trigger bypass enablers (for lose-the-game extra-turn chaining check) ---
    if (isLossTriggerBypassEnabler(card)) {
      lossBypassEnablers.add(card.frontFaceName);
    }

    // --- Extra Combats (soft Velocity / burst metadata for Layer 4) ---
    if (isExtraCombatCard(card)) {
      extraCombatCards.add(card.frontFaceName);
    }

    // --- Spell Recursion / Copy Shell (for extra-turn intent heuristic) ---
    if (isSpellRecursionOrCopyCard(card)) {
      spellRecursionCount += card.quantity;
    }

    // --- Commander Legality / Bans ---
    if (!card.commanderLegal || spellbookBannedSet.has(lowerFull) || spellbookBannedSet.has(lowerFront)) {
      bannedCards.add(card.frontFaceName);
    }
  }

  // Sort Game Changers: Permanent Fast Mana first, then category, then name
  gameChangers.sort((a, b) => {
    if (a.isPermanentFastMana !== b.isPermanentFastMana) {
      return a.isPermanentFastMana ? -1 : 1;
    }
    const catCmp = a.category.localeCompare(b.category);
    return catCmp !== 0 ? catCmp : a.name.localeCompare(b.name);
  });

  const totalGameChangerCount = gameChangers.length;
  const permanentFastManaCount = gameChangers.filter((gc) => gc.isPermanentFastMana).length;

  const allCombos = [
    ...spellbook.twoCardDefinite,
    ...spellbook.twoCardArguable,
    ...spellbook.threePlusCard,
  ];
  const mldCombos = allCombos
    .filter((c) => c.massLandDenial)
    .map((c) => c.uses.join(' + '));
  const extraTurnCombos = allCombos
    .filter((c) => c.extraTurn)
    .map((c) => c.uses.join(' + '));

  const standardExtraTurnList = [...standardExtraTurnCards].sort();
  const loseTheGameList = [...loseTheGameExtraTurnCards].sort();
  const lossBypassList = [...lossBypassEnablers].sort();
  const extraCombatList = [...extraCombatCards].sort();
  const extraTurnList = [...new Set([...standardExtraTurnList, ...loseTheGameList])].sort();
  const repeatableEngineList = [...repeatableExtraTurnEngines].sort();

  // Multiple lose-the-game extra turns do NOT trigger the Bracket 4+ chained-turns floor
  // unless the deck also contains an enabler that bypasses the end-step loss trigger.
  const canBypassLossTrigger = lossBypassList.length > 0;
  const effectiveChainableExtraTurnCount =
    standardExtraTurnList.length + (canBypassLossTrigger ? loseTheGameList.length : 0);

  const flagsMultipleExtraTurnIntent =
    effectiveChainableExtraTurnCount > 1 ||
    extraTurnCombos.length > 0 ||
    repeatableEngineList.length > 0;
  const recursionWarning =
    standardExtraTurnList.length === 1 &&
    !flagsMultipleExtraTurnIntent &&
    spellRecursionCount >= 3;

  let extraTurnNote = 'No extra-turn effects detected.';
  if (repeatableEngineList.length > 0) {
    extraTurnNote = `Repeatable extra-turn engine detected (${repeatableEngineList.join(', ')}), triggering the Dec 2026 "multiple additional turns" intent check (Bracket 4+ floor).`;
  } else if (extraTurnCombos.length > 0) {
    extraTurnNote = `Detected extra-turn combo(s): ${extraTurnCombos.join('; ')} (Bracket 4+ floor).`;
  } else if (standardExtraTurnList.length > 1) {
    extraTurnNote = `Found ${standardExtraTurnList.length} chainable extra-turn cards (${standardExtraTurnList.join(', ')}), triggering the Dec 2026 "multiple additional turns" intent check (Bracket 4+ floor).`;
  } else if (canBypassLossTrigger && effectiveChainableExtraTurnCount > 1) {
    extraTurnNote = `Found ${effectiveChainableExtraTurnCount} extra-turn spells including lose-the-game variants (${loseTheGameList.join(', ')}) paired with loss-trigger bypass enabler(s) (${lossBypassList.join(', ')}), triggering the Dec 2026 "multiple additional turns" intent check (Bracket 4+ floor).`;
  } else if (standardExtraTurnList.length === 0 && loseTheGameList.length > 1) {
    extraTurnNote = `${loseTheGameList.length} unchainable lose-the-game extra-turn spells (${loseTheGameList.join(', ')}) with no loss-trigger bypass enabler — not a chained-turn Rules Floor; evaluate as explosive burst tempo.`;
  } else if (standardExtraTurnList.length === 1 && loseTheGameList.length >= 1) {
    extraTurnNote = `1 standard extra-turn spell (${standardExtraTurnList[0]}) plus ${loseTheGameList.length} unchainable lose-the-game extra-turn spell${loseTheGameList.length === 1 ? '' : 's'} (${loseTheGameList.join(', ')}) — evaluate holistically for burst tempo.`;
  } else if (recursionWarning) {
    extraTurnNote = `Single extra-turn spell (${standardExtraTurnList[0]}) paired with ${spellRecursionCount} instant/sorcery recursion or copy pieces — borderline intent; flagged for holistic review.`;
  } else if (standardExtraTurnList.length === 0 && loseTheGameList.length === 1) {
    extraTurnNote = `Single unchainable lose-the-game extra-turn spell (${loseTheGameList[0]}) — allowed in Brackets 1–3.`;
  } else if (standardExtraTurnList.length === 1) {
    extraTurnNote = `Single one-shot extra-turn spell (${standardExtraTurnList[0]}) with limited recursion (${spellRecursionCount} ${spellRecursionCount === 1 ? 'piece' : 'pieces'}) — allowed in Brackets 1–3.`;
  }

  const hasMLD = mldCards.size > 0 || mldCombos.length > 0;

  // --- Calculate Official Dec 14, 2026 Hardcoded Floor ---
  let hardFloor: BracketNumber = 2;
  const floorReasons: string[] = [];

  const raiseFloor = (to: BracketNumber, reason: string) => {
    if (to > hardFloor) {
      hardFloor = to;
    }
    floorReasons.push(reason);
  };

  if (totalGameChangerCount > 6) {
    raiseFloor(5, `${totalGameChangerCount} Game Changers exceeds Bracket 4 cap of 6.`);
  } else if (totalGameChangerCount >= 4) {
    raiseFloor(4, `${totalGameChangerCount} Game Changers exceeds Bracket 3 cap of 3 (within Bracket 4 cap of 6).`);
  } else if (totalGameChangerCount >= 1) {
    raiseFloor(3, `${totalGameChangerCount} Game Changer${totalGameChangerCount === 1 ? '' : 's'} (within Bracket 3 cap of 3).`);
  }

  if (permanentFastManaCount > 3) {
    raiseFloor(5, `${permanentFastManaCount} Permanent Fast Mana Game Changers exceeds Bracket 4 cap of 3.`);
  } else if (permanentFastManaCount >= 1) {
    const names = gameChangers.filter((g) => g.isPermanentFastMana).map((g) => g.name).join(', ');
    raiseFloor(
      4,
      `${permanentFastManaCount} Permanent Fast Mana Game Changer${permanentFastManaCount === 1 ? '' : 's'} (${names}) — prohibited in Bracket 3 under Dec 14, 2026 rules.`
    );
  }

  if (spellbook.twoCardDefinite.length > 0) {
    const sample = spellbook.twoCardDefinite
      .slice(0, 2)
      .map((c) => c.uses.join(' + '))
      .join('; ');
    raiseFloor(
      4,
      `${spellbook.twoCardDefinite.length} definite 2-card combo${spellbook.twoCardDefinite.length === 1 ? '' : 's'} (${sample}) — prohibited in Bracket 3 under Dec 14, 2026 rules.`
    );
  }

  if (flagsMultipleExtraTurnIntent) {
    raiseFloor(4, extraTurnNote);
  }

  if (hasMLD) {
    const details = [
      ...(mldCards.size > 0 ? [`card(s): ${[...mldCards].join(', ')}`] : []),
      ...(mldCombos.length > 0 ? [`combo(s): ${mldCombos.join('; ')}`] : []),
    ].join(' | ');
    raiseFloor(5, `Mass Land Denial detected (${details}) — only unrestricted in Bracket 5 (Unlimited).`);
  }

  if (floorReasons.length === 0) {
    floorReasons.push(
      'Zero Game Changers, zero Permanent Fast Mana GCs, zero definite 2-card combos, no MLD, and no multiple extra-turn intent detected.'
    );
  }

  const labelMap: Record<BracketNumber, string> = {
    1: 'Bracket 1 (Exhibition)',
    2: 'Bracket 1–2 (Exhibition / Battlecruiser)',
    3: 'Bracket 3 (Clash)',
    4: 'Bracket 4 (High-Power)',
    5: 'Bracket 5 (Unlimited)',
  };

  return {
    hardFloor,
    hardFloorLabel: labelMap[hardFloor],
    floorReasons,
    gameChangers,
    permanentFastManaCount,
    totalGameChangerCount,
    hasSolRing,
    combos: {
      twoCardDefinite: spellbook.twoCardDefinite,
      twoCardArguable: spellbook.twoCardArguable,
      threePlusCard: spellbook.threePlusCard,
      totalFound: spellbook.totalFound,
      source: spellbook.source,
      warning: spellbook.warning,
    },
    massLandDenial: {
      flaggedCards: [...mldCards].sort(),
      flaggedCombos: mldCombos,
      hasMLD,
    },
    extraTurns: {
      cards: extraTurnList,
      ...(loseTheGameList.length > 0 ? { loseTheGameCards: loseTheGameList } : {}),
      ...(loseTheGameList.length > 0 && lossBypassList.length > 0
        ? { lossBypassEnablers: lossBypassList }
        : {}),
      comboExtraTurns: extraTurnCombos,
      recursionPieceCount: spellRecursionCount,
      flagsMultipleIntent: flagsMultipleExtraTurnIntent,
      recursionWarning,
      note: extraTurnNote,
    },
    ...(extraCombatList.length > 0
      ? {
          extraCombats: {
            cards: extraCombatList,
            count: extraCombatList.length,
            highDensity: extraCombatList.length >= 4,
          },
        }
      : {}),
    bannedCards: [...bannedCards].sort(),
    stats: computeDeckStats(deck),
  };
}
