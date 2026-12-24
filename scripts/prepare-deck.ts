import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fetchMoxfieldDeck } from '../src/core/moxfield.ts';
import { parseDecklist } from '../src/core/parser.ts';
import { evaluateDeterministicRules } from '../src/core/rules-engine.ts';
import { enrichDeckWithScryfall } from '../src/core/scryfall.ts';
import { lookupSpellbookCombos } from '../src/core/spellbook.ts';
import { buildStream1Prompt } from '../src/prompts/stream1-holistic.ts';
import { buildStream2Prompt } from '../src/prompts/stream2-lenses.ts';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function loadTagCache(): { extraTurnNames?: Set<string>; mldNames?: Set<string> } {
  const cachePath = resolve('.cache/scryfall-tags.json');
  if (!existsSync(cachePath)) return {};
  try {
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8')) as {
      extraTurns?: string[];
      mld?: string[];
    };
    return {
      extraTurnNames: new Set((parsed.extraTurns ?? []).map((n) => n.toLowerCase())),
      mldNames: new Set((parsed.mld ?? []).map((n) => n.toLowerCase())),
    };
  } catch {
    return {};
  }
}

async function main() {
  const input = getArg('--input');
  const outDir = getArg('--out');
  const deckName = getArg('--name');
  const commanderOverride = getArg('--commander');
  const rule0CiArg = getArg('--rule0-color-identity') ?? getArg('--color-identity');
  const rule0ColorIdentity = rule0CiArg
    ? rule0CiArg
        .toUpperCase()
        .replace(/[^WUBRG]/g, '')
        .split('')
    : undefined;

  if (!input || !outDir) {
    console.error(
      'Usage: npm run prepare-deck -- --input <decklist-file|moxfield-url> --out <run-dir> [--name "Deck Name"] [--commander "Commander Name"] [--rule0-color-identity R]'
    );
    process.exit(1);
  }

  let parsed;
  let sourceType: 'paste' | 'moxfield' = 'paste';
  let sourceUrl: string | undefined;

  if (/moxfield\.com\/decks\//i.test(input)) {
    sourceType = 'moxfield';
    const imported = await fetchMoxfieldDeck(input);
    if (!imported.ok) {
      console.error(`Moxfield import failed: ${imported.message}`);
      process.exit(1);
    }
    parsed = imported.deck;
    sourceUrl = imported.deckUrl;
  } else {
    const rawText = readFileSync(resolve(input), 'utf8');
    parsed = parseDecklist(rawText, { deckName, commanderOverride });
  }

  console.log(`Parsed (${parsed.detectedFormat}): ${parsed.commanders.length} commander(s), ${parsed.mainboard.length} mainboard entry/entries.`);
  if (parsed.warnings.length > 0) {
    console.log('Parser warnings:', parsed.warnings.join(' | '));
  }

  console.log('Enriching via Scryfall /cards/collection...');
  const enriched = await enrichDeckWithScryfall(parsed, {
    sourceType,
    sourceUrl,
    deckName,
    rule0ColorIdentity,
    tagContext: loadTagCache(),
  });
  console.log(`Scryfall enriched in ${enriched.scryfallBatchCount} batch(es). Unresolved: ${enriched.unresolvedCards.length}.`);
  if (enriched.unresolvedCards.length > 0) {
    console.log('Unresolved cards:', enriched.unresolvedCards.join(', '));
  }

  console.log('Querying Commander Spellbook /estimate-bracket/...');
  const spellbook = await lookupSpellbookCombos(enriched);
  console.log(`Spellbook (${spellbook.source}): ${spellbook.totalFound} combo(s) (${spellbook.twoCardDefinite.length} definite 2-card, ${spellbook.twoCardArguable.length} arguable 2-card, ${spellbook.threePlusCard.length} 3+ card).`);
  if (spellbook.warning) {
    console.log('Spellbook warning:', spellbook.warning);
  }

  const stream3 = evaluateDeterministicRules(enriched, spellbook);
  const stream1Prompt = buildStream1Prompt(enriched);
  const stream2Prompt = buildStream2Prompt(enriched);

  const absOut = resolve(outDir);
  mkdirSync(absOut, { recursive: true });
  writeFileSync(join(absOut, 'enriched-deck.json'), JSON.stringify(enriched, null, 2));
  writeFileSync(join(absOut, 'stream1-prompt.md'), stream1Prompt);
  writeFileSync(join(absOut, 'stream2-prompt.md'), stream2Prompt);
  writeFileSync(join(absOut, 'stream3-output.json'), JSON.stringify(stream3, null, 2));

  console.log(`\nPrepared isolated blind run artifacts in: ${absOut}`);
  console.log(`- Hardcoded Floor (Stream 3): ${stream3.hardFloorLabel}`);
  console.log(`- Game Changers: ${stream3.totalGameChangerCount} (${stream3.permanentFastManaCount} Permanent Fast Mana)`);
  console.log(`- MLD Flagged: ${stream3.massLandDenial.hasMLD ? 'Yes' : 'No'}`);
  console.log(`- Extra-Turn Flag: ${stream3.extraTurns.flagsMultipleIntent ? 'Yes (multiple intent)' : stream3.extraTurns.recursionWarning ? 'Recursion warning' : 'No'}`);
  console.log('\nNext step: Run two isolated blind subagents reading ONLY stream1-prompt.md and stream2-prompt.md.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
