import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BracketAnalysisReportSchema } from './schema.ts';
import type { BracketAnalysisReport } from './types.ts';

/**
 * Finds the most recent saved full AI analysis report matching the given deckHash
 * (or fallback report id) so Layer 4 can synthesize and judge both runs.
 * Ignores deterministic-only scans.
 */
export function findPreviousReport(
  reportsDir: string,
  deckHash: string,
  preferredId?: string
): BracketAnalysisReport | null {
  if (!existsSync(reportsDir)) return null;

  const matches: BracketAnalysisReport[] = [];
  for (const file of readdirSync(reportsDir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    try {
      const parsed = BracketAnalysisReportSchema.parse(
        JSON.parse(readFileSync(join(reportsDir, file), 'utf8'))
      );
      if (parsed.mode === 'deterministic-only') continue;
      if (
        (parsed.deckHash && parsed.deckHash === deckHash) ||
        (preferredId && parsed.id === preferredId)
      ) {
        matches.push(parsed);
      }
    } catch {
      // Skip legacy or incompatible files cleanly
    }
  }

  if (matches.length === 0) return null;
  matches.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return matches[0];
}
