import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { computeDeckHash } from '../src/core/deck-hash.ts';
import { findPreviousReport } from '../src/core/history.ts';
import { slugifyDeckName } from '../src/core/report-builder.ts';
import {
  BracketAnalysisReportSchema,
  EnrichedDeckSchema,
  Stream1OutputSchema,
  Stream2OutputSchema,
  Stream3OutputSchema,
} from '../src/core/schema.ts';
import { buildLayer4Prompt } from '../src/prompts/layer4-synthesizer.ts';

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
  const explicitPrevious = getArg('--previous');
  const reportsDir = resolve(getArg('--reports-dir') ?? 'public/reports');

  if (!runDir) {
    console.error(
      'Usage: npm run assemble-synth -- --run-dir <run-dir> [--previous <prior-report.json>] [--reports-dir public/reports]'
    );
    process.exit(1);
  }

  const absDir = resolve(runDir);
  const deck = EnrichedDeckSchema.parse(parseJsonFile(join(absDir, 'enriched-deck.json')));
  const stream1 = Stream1OutputSchema.parse(parseJsonFile(join(absDir, 'stream1-output.json')));
  const stream2 = Stream2OutputSchema.parse(parseJsonFile(join(absDir, 'stream2-output.json')));
  const stream3 = Stream3OutputSchema.parse(parseJsonFile(join(absDir, 'stream3-output.json')));

  const deckHash = computeDeckHash(deck);
  let previousReport = null;

  if (explicitPrevious && existsSync(resolve(explicitPrevious))) {
    previousReport = BracketAnalysisReportSchema.parse(parseJsonFile(resolve(explicitPrevious)));
  } else {
    previousReport = findPreviousReport(reportsDir, deckHash, slugifyDeckName(deck.deckName));
  }

  const prompt = buildLayer4Prompt({
    deckName: deck.deckName,
    commanders: deck.commanders.map((c) => c.frontFaceName),
    stream1,
    stream2,
    stream3,
    previousReport,
  });

  const outPath = join(absDir, 'layer4-prompt.md');
  writeFileSync(outPath, prompt);
  writeFileSync(
    join(absDir, 'run-meta.json'),
    JSON.stringify(
      {
        deckHash,
        nextRunNumber: previousReport ? (previousReport.runNumber ?? 1) + 1 : 1,
        previousReportId: previousReport?.id ?? null,
      },
      null,
      2
    )
  );

  console.log(`Validated Stream 1, 2, and 3 outputs (deckHash: ${deckHash}).`);
  if (previousReport) {
    console.log(
      `Matched previous saved report "${previousReport.id}" (Run #${previousReport.runNumber ?? 1}) — Layer 4 will synthesize both runs into Run #${(previousReport.runNumber ?? 1) + 1}.`
    );
  }
  console.log(`Wrote Layer 4 Synthesizer prompt to: ${outPath}`);
}

main();
