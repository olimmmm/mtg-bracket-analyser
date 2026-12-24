import { BRACKET_GHOST_ANCHORS, BRACKET_METADATA } from '../config/bracket-guidelines.ts';
import { computeDeckHash } from './deck-hash.ts';
import { AXIS_MAX, deriveBandLabel } from './scale.ts';
import { BracketAnalysisReportSchema } from './schema.ts';
import type {
  BracketAnalysisReport,
  BracketNumber,
  CardIndexEntry,
  CommanderSummary,
  Coordinates3D,
  EnrichedDeck,
  Layer4SynthPayload,
  Stream1Output,
  Stream2Output,
  Stream3Output,
} from './types.ts';

export function slugifyDeckName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `deck-${Date.now()}`;
}

export function computeSpanMagnitude(typical: Coordinates3D, ceiling: Coordinates3D): number {
  const dv = ceiling.velocity - typical.velocity;
  const dr = ceiling.reliability - typical.reliability;
  const du = ceiling.rudeness - typical.rudeness;
  return Number(Math.sqrt(dv * dv + dr * dr + du * du).toFixed(2));
}

export function buildCardIndex(deck: EnrichedDeck): Record<string, CardIndexEntry> {
  const index: Record<string, CardIndexEntry> = {};
  for (const card of [...deck.commanders, ...deck.mainboard]) {
    const entry: CardIndexEntry = {
      manaCost: card.manaCost,
      cmc: card.cmc,
      typeLine: card.typeLine,
      oracleText: card.oracleText,
      imageUri: card.imageUri,
      tags: card.tags,
    };
    index[card.name] = entry;
    if (card.frontFaceName !== card.name) {
      index[card.frontFaceName] = entry;
    }
  }
  return index;
}

export function buildCommanderSummaries(deck: EnrichedDeck): CommanderSummary[] {
  return deck.commanders.map((c) => ({
    name: c.name,
    manaCost: c.manaCost,
    typeLine: c.typeLine,
    colorIdentity: c.colorIdentity,
    artCropUri: c.artCropUri,
    imageUri: c.imageUri,
  }));
}

export function assembleFullReport(params: {
  id?: string;
  deck: EnrichedDeck;
  stream1: Stream1Output;
  stream2: Stream2Output;
  stream3: Stream3Output;
  layer4: Layer4SynthPayload;
  mode: 'local-native' | 'antigravity-native' | 'gemini-api';
  modelUsed?: string;
  runNumber?: number;
}): BracketAnalysisReport {
  const id = params.id ?? slugifyDeckName(params.deck.deckName);
  const deckHash = computeDeckHash(params.deck);
  const officialBracket = params.layer4.verdict.officialBracket;
  const normalizedName = BRACKET_METADATA[officialBracket].name;

  const spanMagnitude = computeSpanMagnitude(
    params.layer4.coordinates.typical,
    params.layer4.coordinates.ceiling
  );

  const bandLabel =
    params.layer4.verdict.bandLabel?.trim() ||
    deriveBandLabel({
      officialBracket,
      typicalBracket: params.layer4.verdict.typicalBracket,
      ceilingBracket: params.layer4.verdict.ceilingBracket,
      typical: params.layer4.coordinates.typical,
      ceiling: params.layer4.coordinates.ceiling,
      hardFloor: params.stream3.hardFloor,
    });

  const report: BracketAnalysisReport = {
    id,
    deckHash,
    runNumber: params.runNumber ?? 1,
    scaleMax: AXIS_MAX,
    createdAt: new Date().toISOString(),
    deckName: params.deck.deckName,
    sourceType: params.deck.sourceType,
    sourceUrl: params.deck.sourceUrl,
    mode: params.mode,
    modelUsed: params.modelUsed,
    commanders: buildCommanderSummaries(params.deck),
    colorIdentity: params.deck.colorIdentity,
    ...(params.deck.rule0ColorIdentity && params.deck.rule0ColorIdentity.length > 0
      ? { rule0ColorIdentity: params.deck.rule0ColorIdentity }
      : {}),
    verdict: {
      ...params.layer4.verdict,
      officialBracketName: normalizedName,
      bandLabel,
    },
    coordinates: {
      typical: params.layer4.coordinates.typical,
      ceiling: params.layer4.coordinates.ceiling,
      spanMagnitude,
    },
    identityAndWhimsy: params.layer4.identityAndWhimsy,
    lensBreakdown: params.layer4.lensBreakdown,
    streamTensions: params.layer4.streamTensions,
    ...(params.layer4.llmVerifiedCombos && params.layer4.llmVerifiedCombos.length > 0
      ? { llmVerifiedCombos: params.layer4.llmVerifiedCombos }
      : {}),
    rulesSummary: params.stream3,
    streams: {
      stream1: params.stream1,
      stream2: params.stream2,
      stream3: params.stream3,
    },
    unresolvedCards: params.deck.unresolvedCards,
    cardIndex: buildCardIndex(params.deck),
  };

  return BracketAnalysisReportSchema.parse(report);
}

/**
 * Produces an instant deterministic-only rules scan when running
 * without an API key in the web UI, before full AI analysis is invoked.
 */
export function buildDeterministicOnlyReport(
  deck: EnrichedDeck,
  stream3: Stream3Output
): BracketAnalysisReport {
  const floor: BracketNumber = stream3.hardFloor;
  const deckHash = computeDeckHash(deck);
  const anchor = BRACKET_GHOST_ANCHORS.find((a) => a.bracket === floor) ?? BRACKET_GHOST_ANCHORS[1];
  const typical: Coordinates3D = {
    velocity: anchor.velocity,
    reliability: Math.min(AXIS_MAX, Number((anchor.reliability + (stream3.stats.cleanFixingLandCount >= 8 ? 0.6 : 0)).toFixed(1))),
    rudeness: anchor.rudeness,
  };
  const ceiling: Coordinates3D = {
    velocity: Math.min(AXIS_MAX, Number((anchor.velocity + (stream3.permanentFastManaCount > 0 ? 1.8 : 0.9)).toFixed(1))),
    reliability: Math.min(AXIS_MAX, Number((typical.reliability + (stream3.stats.functionCounts.tutor >= 3 ? 1.2 : 0.6)).toFixed(1))),
    rudeness: Math.min(AXIS_MAX, Number((anchor.rudeness + (stream3.massLandDenial.hasMLD ? 2.2 : 0.8)).toFixed(1))),
  };

  const report: BracketAnalysisReport = {
    id: `${slugifyDeckName(deck.deckName)}-scan`,
    deckHash,
    runNumber: 1,
    scaleMax: AXIS_MAX,
    createdAt: new Date().toISOString(),
    deckName: deck.deckName,
    sourceType: deck.sourceType,
    sourceUrl: deck.sourceUrl,
    mode: 'deterministic-only',
    commanders: buildCommanderSummaries(deck),
    colorIdentity: deck.colorIdentity,
    verdict: {
      officialBracket: floor,
      officialBracketName: BRACKET_METADATA[floor].name,
      typicalBracket: floor,
      ceilingBracket: floor,
      tldr: `Rules-only scan: ${stream3.hardFloorLabel}. ${stream3.floorReasons[0]} Run a full analysis to evaluate gameplay speed, interaction profile, and deck identity.`,
      calibrationNuance: null,
    },
    coordinates: {
      typical,
      ceiling,
      spanMagnitude: computeSpanMagnitude(typical, ceiling),
    },
    identityAndWhimsy: {
      deckIdentity: 'Rules scan completed with Scryfall Oracle data and Commander Spellbook combo checks. Run full analysis for the gameplay narrative.',
      gamePlanArc: 'Pending full deck evaluation.',
      primaryWinConditions:
        stream3.combos.twoCardDefinite.length > 0
          ? stream3.combos.twoCardDefinite.map((c) => `2-Card Combo: ${c.uses.join(' + ')}`)
          : stream3.combos.threePlusCard.slice(0, 3).map((c) => `3+ Card Combo: ${c.uses.join(' + ')}`),
      signatureSynergies: [],
      petCards: [],
      restraintNotes: stream3.totalGameChangerCount === 0 ? ['Zero official Game Changers included.'] : [],
      whimsySummary: 'Off-meta card choices and deckbuilding restraint are evaluated during full analysis.',
    },
    lensBreakdown: {
      velocity: {
        typicalScore: typical.velocity,
        ceilingScore: ceiling.velocity,
        speed: `Average nonland mana value: ${stream3.stats.avgCmcNonLand}`,
        suddenness: `${stream3.combos.twoCardDefinite.length} definite 2-card combo(s), ${stream3.combos.threePlusCard.length} 3+ card combo(s)`,
        interaction: `${stream3.stats.functionCounts.counterspell} counterspell(s), ${stream3.stats.functionCounts.removal} removal, ${stream3.stats.functionCounts.wipe} wipe(s)`,
        summary: 'Approximate position anchored to the rules floor until full analysis runs.',
        keyCards: stream3.gameChangers.filter((g) => g.isPermanentFastMana).map((g) => g.name),
      },
      reliability: {
        typicalScore: typical.reliability,
        ceilingScore: ceiling.reliability,
        recoveryStickiness: `${stream3.stats.functionCounts.recursion} recursion/copy piece(s), ${stream3.stats.functionCounts.draw} draw/advantage piece(s)`,
        protection: `${stream3.stats.functionCounts.protection} protection piece(s)`,
        consistency: `${stream3.stats.landCount} lands (${stream3.stats.cleanFixingLandCount} clean fixing, ${stream3.stats.tappedLandCount} tapped), ${stream3.stats.functionCounts.tutor} tutor(s)`,
        summary: 'Approximate position anchored to the rules floor until full analysis runs.',
        keyCards: stream3.gameChangers.filter((g) => g.category === 'Tutors').map((g) => g.name),
      },
      rudeness: {
        typicalScore: typical.rudeness,
        ceilingScore: ceiling.rudeness,
        overhead: 'Full turn-overhead evaluation runs during full analysis.',
        disruption: `${stream3.stats.functionCounts.wipe} wipe(s), ${stream3.stats.functionCounts.counterspell} counterspell(s), MLD: ${stream3.massLandDenial.hasMLD ? 'Yes' : 'No'}`,
        readability: 'Full board-readability evaluation runs during full analysis.',
        summary: 'Approximate position anchored to the rules floor until full analysis runs.',
        keyCards: [...stream3.massLandDenial.flaggedCards, ...stream3.gameChangers.filter((g) => g.category === 'Disruption').map((g) => g.name)],
      },
      floorVsCeilingSummary: 'Run full analysis to measure the deck’s typical-game-to-ceiling band.',
      focusAndCohesion: {
        level: 'Balanced',
        headline: 'Awaiting Full Deck Evaluation',
        diplomaticNote: 'Cohesion / Ceiling vs. Chassis evaluation requires full analysis of all 100 cards.',
      },
      cardQualityNote: 'Pending full deck evaluation.',
      manaFixingNote:
        stream3.stats.cleanFixingLandCount >= 5
          ? `Detected ${stream3.stats.cleanFixingLandCount} untapped multi-color / fetch fixing land(s) and ${Math.round(stream3.stats.tappedLandRatio * 100)}% tapped-land ratio.`
          : null,
    },
    streamTensions: [],
    rulesSummary: stream3,
    streams: {
      stream1: null,
      stream2: null,
      stream3,
    },
    unresolvedCards: deck.unresolvedCards,
    cardIndex: buildCardIndex(deck),
  };

  return BracketAnalysisReportSchema.parse(report);
}
