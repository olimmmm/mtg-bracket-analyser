import { z } from 'zod';

export const FunctionTagSchema = z.enum([
  'ramp',
  'fast_mana',
  'draw',
  'removal',
  'counterspell',
  'wipe',
  'tutor',
  'extra_turn',
  'mld',
  'recursion',
  'protection',
  'clean_fixing_land',
  'tapped_land',
  'colorless_utility_land',
]);

export const BracketNumberSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

export const ParsedCardEntrySchema = z.object({
  name: z.string(),
  quantity: z.number().int().positive(),
  isCommander: z.boolean(),
  rawLine: z.string(),
});

export const ParsedDeckSchema = z.object({
  deckName: z.string().optional(),
  commanders: z.array(ParsedCardEntrySchema),
  mainboard: z.array(ParsedCardEntrySchema),
  skippedSideboardCount: z.number().int().nonnegative(),
  detectedFormat: z.enum(['moxfield', 'archidekt', 'mtgo', 'plain']),
  warnings: z.array(z.string()),
});

export const EnrichedCardSchema = z.object({
  name: z.string(),
  frontFaceName: z.string(),
  quantity: z.number().int().positive(),
  isCommander: z.boolean(),
  manaCost: z.string(),
  cmc: z.number().nonnegative(),
  typeLine: z.string(),
  oracleText: z.string(),
  colorIdentity: z.array(z.string()),
  colors: z.array(z.string()),
  layout: z.string(),
  gameChanger: z.boolean(),
  commanderLegal: z.boolean(),
  tags: z.array(FunctionTagSchema),
  imageUri: z.string().optional(),
  artCropUri: z.string().optional(),
  scryfallUri: z.string().optional(),
});

export const EnrichedDeckSchema = z.object({
  deckName: z.string(),
  sourceType: z.enum(['paste', 'moxfield']),
  sourceUrl: z.string().optional(),
  commanders: z.array(EnrichedCardSchema),
  mainboard: z.array(EnrichedCardSchema),
  colorIdentity: z.array(z.string()),
  rule0ColorIdentity: z.array(z.string()).optional(),
  unresolvedCards: z.array(z.string()),
  skippedSideboardCount: z.number().int().nonnegative(),
  warnings: z.array(z.string()),
  scryfallBatchCount: z.number().int().nonnegative(),
});

// ---------------------------------------------------------------------------
// Stream 1: Blind Holistic Read
// ---------------------------------------------------------------------------
export const Stream1OutputSchema = z.object({
  deckIdentity: z.string(),
  gamePlanArc: z.string(),
  primaryWinConditions: z.array(z.string()),
  holisticBracket: BracketNumberSchema,
  holisticRange: z.object({
    typical: BracketNumberSchema,
    ceiling: BracketNumberSchema,
  }),
  expectedTurnClock: z.object({
    singlePlayerElimination: z.string(),
    tableWinOrLock: z.string(),
    summary: z.string(),
  }),
  subtleIntentSignals: z.array(z.string()),
  signatureCardsAndSynergies: z.array(
    z.object({
      cards: z.array(z.string()),
      note: z.string(),
    })
  ),
  whimsyAndRestraint: z.object({
    petCards: z.array(z.string()),
    restraintNotes: z.array(z.string()),
    summary: z.string(),
  }),
  reasoning: z.string(),
});

// ---------------------------------------------------------------------------
// Stream 2: Blind Analytical Lenses Read
// ---------------------------------------------------------------------------
export const PlaystyleSchema = z.enum(['Linear', 'Toolbox', 'Hybrid']);

export const Stream2OutputSchema = z.object({
  playstyle: PlaystyleSchema.optional(),
  playstyleRationale: z.string().optional(),
  velocity: z.object({
    typicalScore: z.number().min(0).max(12),
    ceilingScore: z.number().min(0).max(12),
    speed: z.string(),
    suddenness: z.string(),
    interaction: z.string(),
    summary: z.string(),
    keyCards: z.array(z.string()),
  }),
  rudeness: z.object({
    typicalScore: z.number().min(0).max(12),
    ceilingScore: z.number().min(0).max(12),
    overhead: z.string(),
    disruption: z.string(),
    readability: z.string(),
    summary: z.string(),
    keyCards: z.array(z.string()),
  }),
  reliability: z.object({
    typicalScore: z.number().min(0).max(12),
    ceilingScore: z.number().min(0).max(12),
    recoveryStickiness: z.string(),
    protection: z.string(),
    consistency: z.string(),
    summary: z.string(),
    keyCards: z.string().array(),
  }),
  floorVsCeiling: z.string(),
  focusAndCohesion: z.object({
    level: z.enum(['Tight', 'Balanced', 'Stretched', 'Split']),
    headline: z.string(),
    diplomaticNote: z.string(),
  }),
  cardQualityWithinPlan: z.string(),
  themeWhimsyAndRestraint: z.object({
    petCards: z.array(z.string()),
    restraintNotes: z.array(z.string()),
    summary: z.string(),
  }),
  manaFixingNote: z.string().nullable(),
});

// ---------------------------------------------------------------------------
// Stream 3: Deterministic Rules Engine
// ---------------------------------------------------------------------------
export const ComboEntrySchema = z.object({
  id: z.string(),
  uses: z.array(z.string()),
  produces: z.array(z.string()),
  manaNeeded: z.string(),
  speed: z.number().nullable(),
  description: z.string(),
  prerequisites: z.string(),
  definitelyTwoCard: z.boolean(),
  arguablyTwoCard: z.boolean(),
  massLandDenial: z.boolean(),
  extraTurn: z.boolean(),
  lock: z.boolean(),
});

export const GameChangerMatchSchema = z.object({
  name: z.string(),
  category: z.string(),
  isPermanentFastMana: z.boolean(),
  source: z.string(),
});

export const DeckStatsSchema = z.object({
  totalCards: z.number().int().nonnegative(),
  commanderCount: z.number().int().nonnegative(),
  nonLandCount: z.number().int().nonnegative(),
  landCount: z.number().int().nonnegative(),
  basicLandCount: z.number().int().nonnegative(),
  nonBasicLandCount: z.number().int().nonnegative(),
  tappedLandCount: z.number().int().nonnegative(),
  tappedLandRatio: z.number().min(0).max(1),
  cleanFixingLandCount: z.number().int().nonnegative(),
  colorlessUtilityLandCount: z.number().int().nonnegative().default(0),
  avgCmcNonLand: z.number().nonnegative(),
  avgCmcAll: z.number().nonnegative(),
  manaCurve: z.record(z.string(), z.number().int().nonnegative()),
  typeBreakdown: z.record(z.string(), z.number().int().nonnegative()),
  functionCounts: z.object({
    ramp: z.number().int().nonnegative(),
    fastMana: z.number().int().nonnegative(),
    draw: z.number().int().nonnegative(),
    removal: z.number().int().nonnegative(),
    counterspell: z.number().int().nonnegative(),
    wipe: z.number().int().nonnegative(),
    tutor: z.number().int().nonnegative(),
    recursion: z.number().int().nonnegative(),
    protection: z.number().int().nonnegative(),
  }),
});

export const Stream3OutputSchema = z.object({
  hardFloor: BracketNumberSchema,
  hardFloorLabel: z.string(),
  floorReasons: z.array(z.string()),
  gameChangers: z.array(GameChangerMatchSchema),
  permanentFastManaCount: z.number().int().nonnegative(),
  totalGameChangerCount: z.number().int().nonnegative(),
  hasSolRing: z.boolean(),
  combos: z.object({
    twoCardDefinite: z.array(ComboEntrySchema),
    twoCardArguable: z.array(ComboEntrySchema),
    threePlusCard: z.array(ComboEntrySchema),
    totalFound: z.number().int().nonnegative(),
    source: z.enum(['estimate-bracket', 'find-my-combos', 'unavailable']),
    warning: z.string().optional(),
  }),
  massLandDenial: z.object({
    flaggedCards: z.array(z.string()),
    flaggedCombos: z.array(z.string()),
    hasMLD: z.boolean(),
  }),
  extraTurns: z.object({
    cards: z.array(z.string()),
    loseTheGameCards: z.array(z.string()).optional(),
    lossBypassEnablers: z.array(z.string()).optional(),
    comboExtraTurns: z.array(z.string()),
    recursionPieceCount: z.number().int().nonnegative(),
    flagsMultipleIntent: z.boolean(),
    recursionWarning: z.boolean(),
    note: z.string(),
  }),
  extraCombats: z
    .object({
      cards: z.array(z.string()),
      count: z.number().int().nonnegative(),
      highDensity: z.boolean(),
    })
    .optional(),
  bannedCards: z.array(z.string()),
  stats: DeckStatsSchema,
});

// ---------------------------------------------------------------------------
// Layer 4: Synthesizer JSON payload (LLM output only — merged with deterministic fields)
// ---------------------------------------------------------------------------
export const Coordinates3DSchema = z.object({
  velocity: z.number().min(0).max(12),
  reliability: z.number().min(0).max(12),
  rudeness: z.number().min(0).max(12),
});

export const LlmVerifiedComboSchema = z.object({
  cards: z.array(z.string()).min(2),
  summary: z.string(),
  isTwoCard: z.boolean().optional(),
  classification: z.enum(['definite_2_card', 'arguable_2_card', 'three_plus_card']).optional(),
});

export const Layer4SynthPayloadSchema = z.object({
  verdict: z.object({
    officialBracket: BracketNumberSchema,
    officialBracketName: z.string(),
    typicalBracket: BracketNumberSchema,
    ceilingBracket: BracketNumberSchema,
    bandLabel: z.string().optional(),
    playstyle: PlaystyleSchema.optional(),
    tldr: z.string(),
    calibrationNuance: z.string().nullable(),
  }),
  coordinates: z.object({
    typical: Coordinates3DSchema,
    ceiling: Coordinates3DSchema,
  }),
  identityAndWhimsy: z.object({
    deckIdentity: z.string(),
    gamePlanArc: z.string(),
    primaryWinConditions: z.array(z.string()),
    signatureSynergies: z.array(
      z.object({
        cards: z.array(z.string()),
        note: z.string(),
      })
    ),
    petCards: z.array(z.string()),
    restraintNotes: z.array(z.string()),
    whimsySummary: z.string(),
  }),
  lensBreakdown: z.object({
    velocity: Stream2OutputSchema.shape.velocity,
    reliability: Stream2OutputSchema.shape.reliability,
    rudeness: Stream2OutputSchema.shape.rudeness,
    floorVsCeilingSummary: z.string(),
    focusAndCohesion: Stream2OutputSchema.shape.focusAndCohesion,
    cardQualityNote: z.string(),
    manaFixingNote: z.string().nullable(),
  }),
  streamTensions: z.array(
    z.object({
      severity: z.enum(['aligned', 'nuance', 'tension']),
      title: z.string(),
      detail: z.string(),
    })
  ),
  llmVerifiedCombos: z.array(LlmVerifiedComboSchema).optional(),
});

// ---------------------------------------------------------------------------
// Full Report driving the UI
// ---------------------------------------------------------------------------
export const CommanderSummarySchema = z.object({
  name: z.string(),
  manaCost: z.string(),
  typeLine: z.string(),
  colorIdentity: z.array(z.string()),
  artCropUri: z.string().optional(),
  imageUri: z.string().optional(),
});

export const CardIndexEntrySchema = z.object({
  manaCost: z.string(),
  cmc: z.number().nonnegative(),
  typeLine: z.string(),
  oracleText: z.string(),
  imageUri: z.string().optional(),
  tags: z.array(FunctionTagSchema),
});

export const BracketAnalysisReportSchema = z.object({
  id: z.string(),
  deckHash: z.string().optional(),
  runNumber: z.number().int().positive().optional(),
  scaleMax: z.number().positive().optional(),
  createdAt: z.string(),
  deckName: z.string(),
  sourceType: z.enum(['paste', 'moxfield']),
  sourceUrl: z.string().optional(),
  mode: z.enum(['antigravity-native', 'local-native', 'gemini-api', 'deterministic-only']),
  modelUsed: z.string().optional(),
  commanders: z.array(CommanderSummarySchema),
  colorIdentity: z.array(z.string()),
  rule0ColorIdentity: z.array(z.string()).optional(),
  verdict: Layer4SynthPayloadSchema.shape.verdict,
  coordinates: z.object({
    typical: Coordinates3DSchema,
    ceiling: Coordinates3DSchema,
    spanMagnitude: z.number().nonnegative(),
  }),
  identityAndWhimsy: Layer4SynthPayloadSchema.shape.identityAndWhimsy,
  lensBreakdown: Layer4SynthPayloadSchema.shape.lensBreakdown,
  streamTensions: Layer4SynthPayloadSchema.shape.streamTensions,
  llmVerifiedCombos: z.array(LlmVerifiedComboSchema).optional(),
  rulesSummary: Stream3OutputSchema,
  streams: z.object({
    stream1: Stream1OutputSchema.nullable(),
    stream2: Stream2OutputSchema.nullable(),
    stream3: Stream3OutputSchema,
  }),
  unresolvedCards: z.array(z.string()),
  cardIndex: z.record(z.string(), CardIndexEntrySchema),
});

export const ReportIndexEntrySchema = z.object({
  id: z.string(),
  deckHash: z.string().optional(),
  runNumber: z.number().int().positive().optional(),
  filename: z.string(),
  deckName: z.string(),
  commanders: z.array(z.string()),
  colorIdentity: z.array(z.string()),
  rule0ColorIdentity: z.array(z.string()).optional(),
  officialBracket: BracketNumberSchema,
  officialBracketName: z.string(),
  bandLabel: z.string().optional(),
  mode: z.enum(['antigravity-native', 'local-native', 'gemini-api', 'deterministic-only']),
  createdAt: z.string(),
});
