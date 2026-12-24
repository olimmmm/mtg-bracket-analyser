import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import gameChangersConfig from '../src/config/game-changers.json' with { type: 'json' };
import type { EnrichedDeck, Stream1Output, Stream2Output, Stream3Output } from '../src/core/types.ts';
import { buildLayer4Prompt } from '../src/prompts/layer4-synthesizer.ts';
import { buildStream1Prompt } from '../src/prompts/stream1-holistic.ts';
import { buildStream2Prompt } from '../src/prompts/stream2-lenses.ts';
import { VERBATIM_CALIBRATION_PRINCIPLES, VERBATIM_LENSES_FRAMEWORK } from '../src/prompts/verbatim-specs.ts';

const sampleDeck: EnrichedDeck = {
  deckName: 'Sample Blindness Check',
  sourceType: 'paste',
  commanders: [
    {
      name: 'Kess, Dissident Mage',
      frontFaceName: 'Kess, Dissident Mage',
      quantity: 1,
      isCommander: true,
      manaCost: '{1}{U}{B}{R}',
      cmc: 4,
      typeLine: 'Legendary Creature — Human Wizard',
      oracleText: 'Flying. During each of your turns, you may cast an instant or sorcery card from your graveyard.',
      colorIdentity: ['U', 'B', 'R'],
      colors: ['U', 'B', 'R'],
      layout: 'normal',
      gameChanger: false,
      commanderLegal: true,
      tags: ['recursion'],
    },
  ],
  mainboard: [
    {
      name: 'Rhystic Study',
      frontFaceName: 'Rhystic Study',
      quantity: 1,
      isCommander: false,
      manaCost: '{2}{U}',
      cmc: 3,
      typeLine: 'Enchantment',
      oracleText: 'Whenever an opponent casts a spell, you may draw a card unless that player pays {1}.',
      colorIdentity: ['U'],
      colors: ['U'],
      layout: 'normal',
      gameChanger: true,
      commanderLegal: true,
      tags: ['draw'],
    },
  ],
  colorIdentity: ['U', 'B', 'R'],
  unresolvedCards: [],
  skippedSideboardCount: 0,
  warnings: [],
  scryfallBatchCount: 1,
};

const sampleS1: Stream1Output = {
  deckIdentity: 'Test',
  gamePlanArc: 'Test',
  primaryWinConditions: ['Combat'],
  holisticBracket: 3,
  holisticRange: { typical: 2, ceiling: 3 },
  expectedTurnClock: { singlePlayerElimination: 'T6', tableWinOrLock: 'T8', summary: 'Mid' },
  subtleIntentSignals: [],
  signatureCardsAndSynergies: [],
  whimsyAndRestraint: { petCards: [], restraintNotes: [], summary: 'Balanced' },
  reasoning: 'Cohesive',
};

const sampleS2: Stream2Output = {
  playstyle: 'Toolbox',
  playstyleRationale: 'Good recursion',
  velocity: { typicalScore: 4, ceilingScore: 6, speed: 'T8', suddenness: 'Moderate', interaction: 'Good', summary: 'Solid', keyCards: [] },
  rudeness: { typicalScore: 3, ceilingScore: 5, overhead: 'Low', disruption: 'Light', readability: 'Clear', summary: 'Fair', keyCards: [] },
  reliability: { typicalScore: 5, ceilingScore: 6.5, recoveryStickiness: 'Strong', protection: 'Counterspells', consistency: 'Clean mana', summary: 'Steady', keyCards: [] },
  floorVsCeiling: 'Moderate span',
  focusAndCohesion: { level: 'Balanced', headline: 'Solid', diplomaticNote: 'Cohesive' },
  cardQualityWithinPlan: 'Organic',
  themeWhimsyAndRestraint: { petCards: [], restraintNotes: [], summary: 'Fun' },
  manaFixingNote: null,
};

const sampleS3: Stream3Output = {
  hardFloor: 3,
  hardFloorLabel: 'Bracket 3 (Clash)',
  floorReasons: ['1 Game Changer'],
  gameChangers: [{ name: 'Rhystic Study', category: 'Resource Advantage', isPermanentFastMana: false, source: 'Dec 2026 List' }],
  permanentFastManaCount: 0,
  totalGameChangerCount: 1,
  hasSolRing: false,
  combos: { twoCardDefinite: [], twoCardArguable: [], threePlusCard: [], totalFound: 0, source: 'estimate-bracket' },
  massLandDenial: { flaggedCards: [], flaggedCombos: [], hasMLD: false },
  extraTurns: { cards: [], comboExtraTurns: [], recursionPieceCount: 0, flagsMultipleIntent: false, recursionWarning: false, note: 'None' },
  bannedCards: [],
  stats: {
    totalCards: 2,
    commanderCount: 1,
    nonLandCount: 2,
    landCount: 0,
    basicLandCount: 0,
    nonBasicLandCount: 0,
    tappedLandCount: 0,
    tappedLandRatio: 0,
    cleanFixingLandCount: 0,
    colorlessUtilityLandCount: 0,
    avgCmcNonLand: 3.5,
    avgCmcAll: 3.5,
    manaCurve: { '0': 0, '1': 0, '2': 0, '3': 1, '4': 1, '5': 0, '6': 0, '7+': 0 },
    typeBreakdown: { Creature: 1, Enchantment: 1 },
    functionCounts: { ramp: 0, fastMana: 0, draw: 1, removal: 0, counterspell: 0, wipe: 0, tutor: 0, recursion: 1, protection: 0 },
  },
};

describe('Config integrity & prompt verbatim/blindness checks', () => {
  it('has exactly 59 official Game Changers with 12 Permanent Fast Mana cards and no Sol Ring', () => {
    expect(gameChangersConfig.cards).toHaveLength(59);
    const fastMana = gameChangersConfig.cards.filter((c) => c.isPermanentFastMana);
    expect(fastMana).toHaveLength(12);
    expect(gameChangersConfig.cards.some((c) => c.name.toLowerCase() === 'sol ring')).toBe(false);
  });

  it('keeps Stream 1 blind to Stream 2 lenses and Stream 3 outputs', () => {
    const p1 = buildStream1Prompt(sampleDeck);
    expect(p1).toContain('December 14, 2026');
    expect(p1).not.toContain('Velocity (Proactive Clock & Tempo)');
    expect(p1).not.toContain('Rudeness (Table Friction & Cognitive Load)');
    expect(p1).not.toContain('Stream 3');
  });

  it('keeps Stream 2 blind to Dec 2026 bracket definitions and 0-12 bracket mapping while embedding full verbatim lenses & recalibrated sub-axis weights', () => {
    const p2 = buildStream2Prompt(sampleDeck);
    expect(p2).toContain(VERBATIM_LENSES_FRAMEWORK);
    expect(p2).toContain(VERBATIM_CALIBRATION_PRINCIPLES);
    // Strict sub-bullet assertions
    expect(p2).toContain('Speed:');
    expect(p2).toContain('Suddenness (Mechanical):');
    expect(p2).toContain('Interaction (Tempo Efficiency):');
    expect(p2).toContain('Overhead:');
    expect(p2).toContain('Disruption (Proactive Denial):');
    expect(p2).toContain('Readability & Telegraphing (Cognitive):');
    expect(p2).toContain('Recovery & Stickiness:');
    expect(p2).toContain('Protection:');
    expect(p2).toContain('Consistency:');
    expect(p2).toContain('Focus / Cohesion (Low-End Dilution Signal — Diplomatic):');
    expect(p2).toContain('Cohesion / Ceiling vs. Chassis');
    expect(p2).toContain('Brackets ≠ Power Level (Overlap Is Normal):');
    expect(p2).toContain('Floor vs. Ceiling Asymmetry & Clean Mana Fixing:');
    expect(p2).toContain('0–12');
    // Recalibrated Stream 2 rules
    expect(p2).not.toContain('occasional stumbles');
    expect(p2).toContain('Chassis Reliability');
    expect(p2).toContain('barbell curves');
    expect(p2).toContain('absolute format scale');
    expect(p2).toContain('2.5–3.5');
    expect(p2).toContain('colorless utility lands');
    // Blindness checks (must NOT see bracket definitions or direct 0-12 bracket table)
    expect(p2).not.toContain('December 14, 2026');
    expect(p2).not.toContain('Permanent Fast Mana (12 cards');
    expect(p2).not.toContain('Bracket 5: Unlimited');
    expect(p2).not.toContain('Low Bracket 2');
    expect(p2).not.toContain('High Bracket 5');
  });

  it('includes full verbatim lenses, calibration principles, Rudeness threshold floor, granular bandLabel, llmVerifiedCombos, and previous-run synthesis in Layer 4 prompt', () => {
    const p4 = buildLayer4Prompt({
      deckName: sampleDeck.deckName,
      commanders: ['Kess, Dissident Mage'],
      stream1: sampleS1,
      stream2: sampleS2,
      stream3: sampleS3,
    });
    expect(p4).toContain(VERBATIM_LENSES_FRAMEWORK);
    expect(p4).toContain(VERBATIM_CALIBRATION_PRINCIPLES);
    expect(p4).toContain('Low Bracket 2');
    expect(p4).toContain('High Bracket 5');
    expect(p4).toContain('NOT x + y + z = k');
    expect(p4).toContain('Rudeness as a low-bracket threshold floor');
    expect(p4).toContain('Fringe B5');
    expect(p4).toContain('llmVerifiedCombos');
    expect(p4).toContain('Unchainable Lose-the-Game Extra Turns');
    expect(p4).toContain('Effective 2-Card Engines');
    expect(p4).toContain('Do-Nothing 2-Card Loops');
    expect(p4).toContain('Strict Relevance & Silence Rule');
    expect(p4).not.toContain('Previous Analysis Run');

    const p4WithPrev = buildLayer4Prompt({
      deckName: sampleDeck.deckName,
      commanders: ['Kess, Dissident Mage'],
      stream1: sampleS1,
      stream2: sampleS2,
      stream3: sampleS3,
      previousReport: {
        id: 'sample',
        runNumber: 1,
        createdAt: '2026-12-22T00:00:00Z',
        deckName: sampleDeck.deckName,
        sourceType: 'paste',
        mode: 'local-native',
        commanders: [],
        colorIdentity: ['U', 'B', 'R'],
        verdict: {
          officialBracket: 3,
          officialBracketName: 'Clash',
          typicalBracket: 3,
          ceilingBracket: 3,
          playstyle: 'Toolbox',
          tldr: 'Prev verdict.',
          calibrationNuance: null,
        },
        coordinates: {
          typical: { velocity: 5, reliability: 6, rudeness: 4 },
          ceiling: { velocity: 7, reliability: 7, rudeness: 6 },
          spanMagnitude: 3.0,
        },
        identityAndWhimsy: {
          deckIdentity: 'Prev',
          gamePlanArc: 'Prev',
          primaryWinConditions: [],
          signatureSynergies: [],
          petCards: [],
          restraintNotes: [],
          whimsySummary: 'Prev',
        },
        lensBreakdown: {
          velocity: sampleS2.velocity,
          reliability: sampleS2.reliability,
          rudeness: sampleS2.rudeness,
          floorVsCeilingSummary: 'Prev',
          focusAndCohesion: sampleS2.focusAndCohesion,
          cardQualityNote: 'Prev',
          manaFixingNote: null,
        },
        streamTensions: [],
        rulesSummary: sampleS3,
        streams: { stream1: sampleS1, stream2: sampleS2, stream3: sampleS3 },
        unresolvedCards: [],
        cardIndex: {},
      },
    });
    expect(p4WithPrev).toContain('Previous Analysis Run for This Exact Decklist (Run #1)');
    expect(p4WithPrev).toContain('Do NOT make the report longer');

    const specFile = readFileSync(
      resolve('.agents/skills/mtg-bracket-analyzer/references/lenses-and-calibration-spec.md'),
      'utf8'
    );
    expect(specFile).toContain(VERBATIM_LENSES_FRAMEWORK);
    expect(specFile).toContain(VERBATIM_CALIBRATION_PRINCIPLES);
  });
});
