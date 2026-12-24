import { describe, expect, it } from 'vitest';
import { BracketAnalysisReportSchema, Stream1OutputSchema, Stream2OutputSchema } from '../src/core/schema.ts';

describe('Zod report schemas', () => {
  it('validates Stream1Output, Stream2Output, and a complete BracketAnalysisReport', () => {
    const stream1 = Stream1OutputSchema.parse({
      deckIdentity: 'Grixis spellslinger engine.',
      gamePlanArc: 'Ramp early, grind mid, finish with tokens.',
      primaryWinConditions: ['Talrand drake swarm', 'Guttersnipe burn'],
      holisticBracket: 3,
      holisticRange: { typical: 2, ceiling: 3 },
      expectedTurnClock: {
        singlePlayerElimination: 'Turn 7',
        tableWinOrLock: 'Turn 9',
        summary: 'Steady burn clock.',
      },
      subtleIntentSignals: ['Kess pairs cleanly with flashback spells.'],
      signatureCardsAndSynergies: [{ cards: ['Kess, Dissident Mage', 'Guttersnipe'], note: 'Double trigger value.' }],
      whimsyAndRestraint: {
        petCards: ['Shark Typhoon'],
        restraintNotes: ['Skipped 2-card combos.'],
        summary: 'Playful Grixis build.',
      },
      reasoning: 'Fits Bracket 3 nicely.',
    });

    const stream2 = Stream2OutputSchema.parse({
      playstyle: 'Toolbox',
      playstyleRationale: 'Graveyard serves as second hand.',
      velocity: {
        typicalScore: 4.5,
        ceilingScore: 6.2,
        speed: 'Turns 8-9',
        suddenness: 'Telegraphed board engines',
        interaction: 'Strong cheap answers',
        summary: 'Measured tempo.',
        keyCards: ['Young Pyromancer'],
      },
      rudeness: {
        typicalScore: 4.0,
        ceilingScore: 5.5,
        overhead: 'Moderate triggers',
        disruption: 'Counterspells and bounce',
        readability: 'Visible board pieces',
        summary: 'Interactive without locking the table.',
        keyCards: ['Cyclonic Rift'],
      },
      reliability: {
        typicalScore: 6.0,
        ceilingScore: 7.0,
        recoveryStickiness: 'Commander replays spells',
        protection: 'Light countermagic',
        consistency: 'Smooth mana base',
        summary: 'Consistent chassis.',
        keyCards: ['Steam Vents'],
      },
      floorVsCeiling: 'Tight band.',
      focusAndCohesion: {
        level: 'Balanced',
        headline: 'Cohesive chassis',
        diplomaticNote: 'Well aligned across the 99.',
      },
      cardQualityWithinPlan: 'Organic synergy choices.',
      themeWhimsyAndRestraint: { petCards: ['Shark Typhoon'], restraintNotes: [], summary: 'Charming.' },
      manaFixingNote: 'Clean untapped shocks raise the floor smoothly.',
    });

    const stream3 = {
      hardFloor: 3 as const,
      hardFloorLabel: 'Bracket 3 (Clash)',
      floorReasons: ['1 Game Changer'],
      gameChangers: [{ name: 'Cyclonic Rift', category: 'Disruption', isPermanentFastMana: false, source: 'Dec 2026 List' }],
      permanentFastManaCount: 0,
      totalGameChangerCount: 1,
      hasSolRing: true,
      combos: { twoCardDefinite: [], twoCardArguable: [], threePlusCard: [], totalFound: 0, source: 'estimate-bracket' as const },
      massLandDenial: { flaggedCards: [], flaggedCombos: [], hasMLD: false },
      extraTurns: { cards: [], comboExtraTurns: [], recursionPieceCount: 2, flagsMultipleIntent: false, recursionWarning: false, note: 'None' },
      bannedCards: [],
      stats: {
        totalCards: 100,
        commanderCount: 1,
        nonLandCount: 62,
        landCount: 37,
        basicLandCount: 12,
        nonBasicLandCount: 25,
        tappedLandCount: 3,
        tappedLandRatio: 0.081,
        cleanFixingLandCount: 14,
        avgCmcNonLand: 2.75,
        avgCmcAll: 1.71,
        manaCurve: { '0': 0, '1': 12, '2': 22, '3': 14, '4': 8, '5': 3, '6': 2, '7+': 1 },
        typeBreakdown: { Creature: 14, Instant: 22, Sorcery: 14, Artifact: 7, Enchantment: 5, Planeswalker: 0, Battle: 0, Land: 37 },
        functionCounts: { ramp: 9, fastMana: 1, draw: 14, removal: 12, counterspell: 8, wipe: 3, tutor: 1, recursion: 6, protection: 3 },
      },
    };

    const report = BracketAnalysisReportSchema.parse({
      id: 'kess-test',
      createdAt: new Date().toISOString(),
      deckName: 'Kess Test',
      sourceType: 'paste',
      mode: 'antigravity-native',
      commanders: [{ name: 'Kess, Dissident Mage', manaCost: '{1}{U}{B}{R}', typeLine: 'Legendary Creature', colorIdentity: ['U', 'B', 'R'] }],
      colorIdentity: ['U', 'B', 'R'],
      verdict: {
        officialBracket: 3,
        officialBracketName: 'Clash',
        typicalBracket: 2,
        ceilingBracket: 3,
        playstyle: 'Toolbox',
        tldr: 'A fair, cohesive Grixis spellslinger deck.',
        calibrationNuance: null,
      },
      coordinates: {
        typical: { velocity: 4.5, reliability: 6.0, rudeness: 4.0 },
        ceiling: { velocity: 6.2, reliability: 7.0, rudeness: 5.5 },
        spanMagnitude: 2.47,
      },
      identityAndWhimsy: {
        deckIdentity: stream1.deckIdentity,
        gamePlanArc: stream1.gamePlanArc,
        primaryWinConditions: stream1.primaryWinConditions,
        signatureSynergies: stream1.signatureCardsAndSynergies,
        petCards: ['Shark Typhoon'],
        restraintNotes: ['Skipped 2-card combos.'],
        whimsySummary: 'Playful.',
      },
      lensBreakdown: {
        velocity: stream2.velocity,
        reliability: stream2.reliability,
        rudeness: stream2.rudeness,
        floorVsCeilingSummary: stream2.floorVsCeiling,
        focusAndCohesion: stream2.focusAndCohesion,
        cardQualityNote: stream2.cardQualityWithinPlan,
        manaFixingNote: stream2.manaFixingNote,
      },
      streamTensions: [{ severity: 'aligned', title: 'Streams Align', detail: 'All 3 agree.' }],
      rulesSummary: stream3,
      streams: { stream1, stream2, stream3 },
      unresolvedCards: [],
      cardIndex: {},
    });

    expect(report.verdict.officialBracket).toBe(3);
  });
});
