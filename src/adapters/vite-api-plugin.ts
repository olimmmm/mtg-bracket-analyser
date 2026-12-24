import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import { computeDeckHash } from '../core/deck-hash.ts';
import { findPreviousReport } from '../core/history.ts';
import { fetchMoxfieldDeck } from '../core/moxfield.ts';
import { parseDecklist } from '../core/parser.ts';
import { buildDeterministicOnlyReport, slugifyDeckName } from '../core/report-builder.ts';
import { evaluateDeterministicRules } from '../core/rules-engine.ts';
import { enrichDeckWithScryfall } from '../core/scryfall.ts';
import { BracketAnalysisReportSchema } from '../core/schema.ts';
import { lookupSpellbookCombos } from '../core/spellbook.ts';
import type { BracketAnalysisReport, ReportIndexEntry } from '../core/types.ts';
import { runFullGeminiAnalysis } from './gemini-adapter.ts';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  return JSON.parse(text) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function loadTagCache(rootDir: string): { extraTurnNames?: Set<string>; mldNames?: Set<string> } {
  const cachePath = join(rootDir, '.cache', 'scryfall-tags.json');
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

function readReportsIndex(reportsDir: string): ReportIndexEntry[] {
  if (!existsSync(reportsDir)) return [];
  const indexPath = join(reportsDir, 'index.json');
  if (existsSync(indexPath)) {
    try {
      return JSON.parse(readFileSync(indexPath, 'utf8')) as ReportIndexEntry[];
    } catch {
      // Fall through to auto-scan
    }
  }
  const entries: ReportIndexEntry[] = [];
  for (const file of readdirSync(reportsDir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    try {
      const report = BracketAnalysisReportSchema.parse(
        JSON.parse(readFileSync(join(reportsDir, file), 'utf8'))
      );
      entries.push({
        id: report.id,
        deckHash: report.deckHash,
        runNumber: report.runNumber,
        filename: file,
        deckName: report.deckName,
        commanders: report.commanders.map((c) => c.name),
        colorIdentity: report.colorIdentity,
        officialBracket: report.verdict.officialBracket,
        officialBracketName: report.verdict.officialBracketName,
        mode: report.mode,
        createdAt: report.createdAt,
      });
    } catch {
      // Skip malformed JSON files
    }
  }
  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function saveReportToPublic(reportsDir: string, report: BracketAnalysisReport) {
  mkdirSync(reportsDir, { recursive: true });
  const filename = `${report.id}.json`;
  writeFileSync(join(reportsDir, filename), JSON.stringify(report, null, 2));

  const existing = readReportsIndex(reportsDir).filter((e) => e.id !== report.id);
  const nextEntry: ReportIndexEntry = {
    id: report.id,
    deckHash: report.deckHash,
    runNumber: report.runNumber,
    filename,
    deckName: report.deckName,
    commanders: report.commanders.map((c) => c.name),
    colorIdentity: report.colorIdentity,
    officialBracket: report.verdict.officialBracket,
    officialBracketName: report.verdict.officialBracketName,
    mode: report.mode,
    createdAt: report.createdAt,
  };
  writeFileSync(join(reportsDir, 'index.json'), JSON.stringify([nextEntry, ...existing], null, 2));
}

export function mtgAnalyzerApiPlugin(): Plugin {
  return {
    name: 'mtg-bracket-analyzer-api',
    configureServer(server) {
      const rootDir = resolve(server.config.root || process.cwd());
      const reportsDir = join(rootDir, 'public', 'reports');

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const env = loadEnv(server.config.mode, rootDir, '');
        const apiKey = (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
        const defaultModel = (env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-pro').trim();
        const pathname = req.url.split('?')[0];

        try {
          if (pathname === '/api/config' && req.method === 'GET') {
            return sendJson(res, 200, {
              mode: apiKey ? 'gemini-api' : 'local-native',
              geminiConfigured: Boolean(apiKey),
              defaultModel,
            });
          }

          if (pathname === '/api/reports' && req.method === 'GET') {
            return sendJson(res, 200, { reports: readReportsIndex(reportsDir) });
          }

          if (pathname === '/api/moxfield' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const url = typeof body.url === 'string' ? body.url : '';
            const result = await fetchMoxfieldDeck(url);
            return sendJson(res, result.ok ? 200 : result.blockedByCloudflare ? 403 : 400, result);
          }

          if (pathname === '/api/scan' && req.method === 'POST') {
            const body = await readJsonBody(req);
            const rawText = typeof body.rawText === 'string' ? body.rawText : '';
            const deckName = typeof body.deckName === 'string' ? body.deckName : undefined;
            const commanderOverride =
              typeof body.commanderOverride === 'string' ? body.commanderOverride : undefined;

            if (!rawText.trim()) {
              return sendJson(res, 400, { error: 'Paste a decklist before scanning.' });
            }

            const parsed = parseDecklist(rawText, { deckName, commanderOverride });
            const enriched = await enrichDeckWithScryfall(parsed, {
              sourceType: 'paste',
              deckName,
              tagContext: loadTagCache(rootDir),
            });
            const spellbook = await lookupSpellbookCombos(enriched);
            const stream3 = evaluateDeterministicRules(enriched, spellbook);
            const report = buildDeterministicOnlyReport(enriched, stream3);

            return sendJson(res, 200, report);
          }

          if (pathname === '/api/analyze' && req.method === 'POST') {
            if (!apiKey) {
              return sendJson(res, 400, {
                error:
                  'GEMINI_API_KEY is not configured in .env.local. Use Rules Scan + local CLI pipeline, or add GEMINI_API_KEY to .env.local.',
              });
            }

            const body = await readJsonBody(req);
            const report = await runFullGeminiAnalysis(
              {
                rawText: typeof body.rawText === 'string' ? body.rawText : undefined,
                moxfieldUrl: typeof body.moxfieldUrl === 'string' ? body.moxfieldUrl : undefined,
                deckName: typeof body.deckName === 'string' ? body.deckName : undefined,
                commanderOverride:
                  typeof body.commanderOverride === 'string' ? body.commanderOverride : undefined,
              },
              {
                apiKey,
                model: typeof body.model === 'string' && body.model.trim() ? body.model.trim() : defaultModel,
              },
              (enriched) =>
                findPreviousReport(
                  reportsDir,
                  computeDeckHash(enriched),
                  slugifyDeckName(enriched.deckName)
                )
            );
            saveReportToPublic(reportsDir, report);
            return sendJson(res, 200, report);
          }

          return sendJson(res, 404, { error: `Unknown API route: ${pathname}` });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Internal server error';
          return sendJson(res, 500, { error: message });
        }
      });
    },
  };
}
