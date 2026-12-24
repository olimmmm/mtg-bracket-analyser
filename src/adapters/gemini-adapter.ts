import { fetchMoxfieldDeck } from '../core/moxfield.ts';
import { parseDecklist } from '../core/parser.ts';
import { assembleFullReport } from '../core/report-builder.ts';
import { evaluateDeterministicRules } from '../core/rules-engine.ts';
import { enrichDeckWithScryfall } from '../core/scryfall.ts';
import {
  Layer4SynthPayloadSchema,
  Stream1OutputSchema,
  Stream2OutputSchema,
} from '../core/schema.ts';
import { lookupSpellbookCombos } from '../core/spellbook.ts';
import type { BracketAnalysisReport, EnrichedDeck, Stream3Output } from '../core/types.ts';
import { buildLayer4Prompt } from '../prompts/layer4-synthesizer.ts';
import { buildStream1Prompt } from '../prompts/stream1-holistic.ts';
import { buildStream2Prompt } from '../prompts/stream2-lenses.ts';

export interface GeminiConfig {
  apiKey: string;
  model: string;
  previousReport?: BracketAnalysisReport | null;
}

export interface AnalyzeDeckInput {
  rawText?: string;
  moxfieldUrl?: string;
  deckName?: string;
  commanderOverride?: string;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function callGeminiJson(prompt: string, config: GeminiConfig): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API returned an empty response payload.');
  }

  return JSON.parse(stripJsonFences(text));
}

async function runStream3(deck: EnrichedDeck): Promise<Stream3Output> {
  const spellbook = await lookupSpellbookCombos(deck);
  return evaluateDeterministicRules(deck, spellbook);
}

/**
 * Option C — Mode B Adapter:
 * Runs Streams 1, 2, and 3 in true parallel via Promise.all using GEMINI_API_KEY,
 * then runs Layer 4 Final Synthesizer (incorporating any previous run if regenerating
 * for the same decklist) and validates all layers via Zod.
 */
export async function runFullGeminiAnalysis(
  input: AnalyzeDeckInput,
  config: GeminiConfig,
  resolvePreviousReport?: (deck: EnrichedDeck) => BracketAnalysisReport | null
): Promise<BracketAnalysisReport> {
  let enriched: EnrichedDeck;

  if (input.moxfieldUrl && input.moxfieldUrl.trim()) {
    const imported = await fetchMoxfieldDeck(input.moxfieldUrl);
    if (!imported.ok) {
      throw new Error(imported.message);
    }
    enriched = await enrichDeckWithScryfall(imported.deck, {
      sourceType: 'moxfield',
      sourceUrl: imported.deckUrl,
      deckName: input.deckName || imported.deckName,
    });
  } else if (input.rawText && input.rawText.trim()) {
    const parsed = parseDecklist(input.rawText, {
      deckName: input.deckName,
      commanderOverride: input.commanderOverride,
    });
    enriched = await enrichDeckWithScryfall(parsed, {
      sourceType: 'paste',
      deckName: input.deckName,
    });
  } else {
    throw new Error('Provide either raw decklist text or a Moxfield URL.');
  }

  // True parallel blind execution: Stream 1, Stream 2, and Stream 3 never see each other or prior runs
  const [stream1Raw, stream2Raw, stream3] = await Promise.all([
    callGeminiJson(buildStream1Prompt(enriched), config),
    callGeminiJson(buildStream2Prompt(enriched), config),
    runStream3(enriched),
  ]);

  const stream1 = Stream1OutputSchema.parse(stream1Raw);
  const stream2 = Stream2OutputSchema.parse(stream2Raw);
  const previousReport = config.previousReport ?? (resolvePreviousReport ? resolvePreviousReport(enriched) : null);

  const layer4Prompt = buildLayer4Prompt({
    deckName: enriched.deckName,
    commanders: enriched.commanders.map((c) => c.frontFaceName),
    stream1,
    stream2,
    stream3,
    previousReport,
  });

  const layer4Raw = await callGeminiJson(layer4Prompt, config);
  const layer4 = Layer4SynthPayloadSchema.parse(layer4Raw);

  return assembleFullReport({
    deck: enriched,
    stream1,
    stream2,
    stream3,
    layer4,
    mode: 'gemini-api',
    modelUsed: config.model,
    runNumber: previousReport ? (previousReport.runNumber ?? 1) + 1 : 1,
  });
}
