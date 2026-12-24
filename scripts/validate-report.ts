import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { computeDeckHash } from '../src/core/deck-hash.ts';
import { findPreviousReport } from '../src/core/history.ts';
import { assembleFullReport, slugifyDeckName } from '../src/core/report-builder.ts';
import {
  EnrichedDeckSchema,
  Layer4SynthPayloadSchema,
  Stream1OutputSchema,
  Stream2OutputSchema,
  Stream3OutputSchema,
} from '../src/core/schema.ts';
import type { ReportIndexEntry } from '../src/core/types.ts';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return undefined;
}

function parseJsonFile(path: string): unknown {
  const raw = readFileSync(path, 'utf8').trim();
  const fenced = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return JSON.parse(fenced ? fenced[1].trim() : raw);
}

function main() {
  const runDir = getArg('--run-dir');
  const publish = process.argv.includes('--publish');
  const explicitId = getArg('--id');

  if (!runDir) {
    console.error('Usage: npm run validate-report -- --run-dir <run-dir> [--publish] [--id <slug>]');
    process.exit(1);
  }

  const absDir = resolve(runDir);
  const deck = EnrichedDeckSchema.parse(parseJsonFile(join(absDir, 'enriched-deck.json')));
  const stream1 = Stream1OutputSchema.parse(parseJsonFile(join(absDir, 'stream1-output.json')));
  const stream2 = Stream2OutputSchema.parse(parseJsonFile(join(absDir, 'stream2-output.json')));
  const stream3 = Stream3OutputSchema.parse(parseJsonFile(join(absDir, 'stream3-output.json')));
  const layer4 = Layer4SynthPayloadSchema.parse(parseJsonFile(join(absDir, 'layer4-output.json')));

  const publicDir = resolve('public/reports');
  let runNumber = 1;
  const runMetaPath = join(absDir, 'run-meta.json');
  if (existsSync(runMetaPath)) {
    try {
      const meta = JSON.parse(readFileSync(runMetaPath, 'utf8')) as { nextRunNumber?: number };
      if (meta.nextRunNumber && meta.nextRunNumber >= 1) runNumber = meta.nextRunNumber;
    } catch {
      // Fallback below
    }
  } else {
    const prev = findPreviousReport(
      publicDir,
      computeDeckHash(deck),
      explicitId ?? slugifyDeckName(deck.deckName)
    );
    if (prev) runNumber = (prev.runNumber ?? 1) + 1;
  }

  const report = assembleFullReport({
    id: explicitId,
    deck,
    stream1,
    stream2,
    stream3,
    layer4,
    mode: 'local-native',
    runNumber,
  });

  const reportPath = join(absDir, 'report.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`Validated full BracketAnalysisReport (Run #${report.runNumber}): ${reportPath}`);
  console.log(
    `Verdict: Bracket ${report.verdict.officialBracket} (${report.verdict.officialBracketName}) | Band: ${report.verdict.bandLabel ?? `B${report.verdict.typicalBracket}->B${report.verdict.ceilingBracket}`} | Hidden 0-12: (${report.coordinates.typical.velocity},${report.coordinates.typical.reliability},${report.coordinates.typical.rudeness}) -> (${report.coordinates.ceiling.velocity},${report.coordinates.ceiling.reliability},${report.coordinates.ceiling.rudeness})`
  );

  if (publish) {
    mkdirSync(publicDir, { recursive: true });
    const filename = `${report.id}.json`;
    writeFileSync(join(publicDir, filename), JSON.stringify(report, null, 2));

    const indexPath = join(publicDir, 'index.json');
    let index: ReportIndexEntry[] = [];
    if (existsSync(indexPath)) {
      try {
        index = JSON.parse(readFileSync(indexPath, 'utf8')) as ReportIndexEntry[];
      } catch {
        index = [];
      }
    }
    const nextEntry: ReportIndexEntry = {
      id: report.id,
      deckHash: report.deckHash,
      runNumber: report.runNumber,
      filename,
      deckName: report.deckName,
      commanders: report.commanders.map((c) => c.name),
      colorIdentity: report.colorIdentity,
      ...(report.rule0ColorIdentity && report.rule0ColorIdentity.length > 0
        ? { rule0ColorIdentity: report.rule0ColorIdentity }
        : {}),
      officialBracket: report.verdict.officialBracket,
      officialBracketName: report.verdict.officialBracketName,
      ...(report.verdict.bandLabel ? { bandLabel: report.verdict.bandLabel } : {}),
      mode: report.mode,
      createdAt: report.createdAt,
    };
    const merged = [nextEntry, ...index.filter((entry) => entry.id !== report.id)];
    writeFileSync(indexPath, JSON.stringify(merged, null, 2));
    console.log(`Published to dashboard: public/reports/${filename} (index.json updated).`);
  }
}

main();
