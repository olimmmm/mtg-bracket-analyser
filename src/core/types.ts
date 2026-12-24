import type { z } from 'zod';
import type {
  BracketAnalysisReportSchema,
  BracketNumberSchema,
  CardIndexEntrySchema,
  ComboEntrySchema,
  CommanderSummarySchema,
  Coordinates3DSchema,
  DeckStatsSchema,
  EnrichedCardSchema,
  EnrichedDeckSchema,
  FunctionTagSchema,
  GameChangerMatchSchema,
  Layer4SynthPayloadSchema,
  LlmVerifiedComboSchema,
  ParsedCardEntrySchema,
  ParsedDeckSchema,
  PlaystyleSchema,
  ReportIndexEntrySchema,
  Stream1OutputSchema,
  Stream2OutputSchema,
  Stream3OutputSchema,
} from './schema.ts';

export type FunctionTag = z.infer<typeof FunctionTagSchema>;
export type BracketNumber = z.infer<typeof BracketNumberSchema>;
export type ParsedCardEntry = z.infer<typeof ParsedCardEntrySchema>;
export type ParsedDeck = z.infer<typeof ParsedDeckSchema>;
export type EnrichedCard = z.infer<typeof EnrichedCardSchema>;
export type EnrichedDeck = z.infer<typeof EnrichedDeckSchema>;
export type Stream1Output = z.infer<typeof Stream1OutputSchema>;
export type Stream2Output = z.infer<typeof Stream2OutputSchema>;
export type ComboEntry = z.infer<typeof ComboEntrySchema>;
export type GameChangerMatch = z.infer<typeof GameChangerMatchSchema>;
export type DeckStats = z.infer<typeof DeckStatsSchema>;
export type Stream3Output = z.infer<typeof Stream3OutputSchema>;
export type Coordinates3D = z.infer<typeof Coordinates3DSchema>;
export type Playstyle = z.infer<typeof PlaystyleSchema>;
export type LlmVerifiedCombo = z.infer<typeof LlmVerifiedComboSchema>;
export type Layer4SynthPayload = z.infer<typeof Layer4SynthPayloadSchema>;
export type CommanderSummary = z.infer<typeof CommanderSummarySchema>;
export type CardIndexEntry = z.infer<typeof CardIndexEntrySchema>;
export type BracketAnalysisReport = z.infer<typeof BracketAnalysisReportSchema>;
export type ReportIndexEntry = z.infer<typeof ReportIndexEntrySchema>;
