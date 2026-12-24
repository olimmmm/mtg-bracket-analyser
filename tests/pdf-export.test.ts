import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBracketReportPdf, pdfSafeText } from '../src/core/pdf-export.ts';
import { BracketAnalysisReportSchema } from '../src/core/schema.ts';

const SAMPLE_REPORT_PATH = resolve('public/reports/danny-pink.json');

describe('buildBracketReportPdf', () => {
  it('generates a valid multi-page light-mode PDF without Antigravity clutter', () => {
    const raw = JSON.parse(readFileSync(SAMPLE_REPORT_PATH, 'utf8'));
    const report = BracketAnalysisReportSchema.parse(raw);

    const doc = buildBracketReportPdf(report, null);
    const pdfStr = doc.output('datauristring');
    const rawPdf = doc.output();

    expect(pdfStr.startsWith('data:application/pdf')).toBe(true);
    expect(rawPdf.startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(rawPdf).toContain('Danny Pink');
    expect(rawPdf).toContain('RELATIVE TO TYPICAL B4');
    expect(rawPdf).toContain('Below B4');
    expect(rawPdf).toContain('B4 Avg');
    expect(rawPdf).toContain('Above B4');
    expect(rawPdf).toContain('BAND');
    expect(rawPdf).toContain('RULES FLOOR');
    expect(rawPdf).toContain('GAME CHANGERS');
    expect(rawPdf).not.toContain('PLAYSTYLE');
    expect(rawPdf).toContain('CEILING SPIKE');
    expect(rawPdf).not.toContain('FLOOR -> CEILING SPREAD');
    expect(rawPdf.toLowerCase()).not.toContain('antigravity');
    expect(rawPdf).not.toContain('Stream 1');
  });

  it('normalizes unicode punctuation cleanly for built-in PDF fonts', () => {
    expect(pdfSafeText('B3 → B4 — “Clash” · ≠')).toBe('B3 -> B4 - "Clash" | !=');
  });

  it('renders Rule-0 proxy color identity header and llmVerifiedCombos cleanly', () => {
    const raw = JSON.parse(readFileSync(SAMPLE_REPORT_PATH, 'utf8'));
    const report = BracketAnalysisReportSchema.parse({
      ...raw,
      rule0ColorIdentity: ['R'],
      llmVerifiedCombos: [
        {
          cards: ['Toph, Hardheaded Teacher', 'Genju of the Spires', 'Phyrexian Altar'],
          summary: 'Infinite casts and landfall triggers.',
        },
        {
          cards: ['Gravecrawler', 'Warren Soultrader'],
          summary: 'Effective 2-card engine with high payoff density.',
          classification: 'arguable_2_card',
        },
      ],
    });
    const rawPdf = buildBracketReportPdf(report, null).output();
    expect(rawPdf).toContain('R \\(Rule-0\\)');
    expect(rawPdf).toContain('Verified Loops \\(Beyond Spellbook\\)');
    expect(rawPdf).toContain('Arguable 2-Card Combos');
    expect(rawPdf).toContain('Gravecrawler + Warren Soultrader');
  });

  it('appends (+X more) when 3+ card combos are truncated in PDF output', () => {
    const raw = JSON.parse(readFileSync(SAMPLE_REPORT_PATH, 'utf8'));
    const makeCombo = (n: number) => ({
      id: `c-${n}`,
      uses: [`Card A${n}`, `Card B${n}`, `Card C${n}`],
      produces: ['Infinite mana'],
      manaNeeded: '',
      speed: 4,
      description: 'Test combo',
      prerequisites: '',
      definitelyTwoCard: false,
      arguablyTwoCard: false,
      massLandDenial: false,
      extraTurn: false,
      lock: false,
    });
    const report = BracketAnalysisReportSchema.parse({
      ...raw,
      rulesSummary: {
        ...raw.rulesSummary,
        combos: {
          ...raw.rulesSummary.combos,
          threePlusCard: [1, 2, 3, 4, 5, 6].map(makeCombo),
          totalFound: 6,
        },
      },
    });
    const rawPdf = buildBracketReportPdf(report, null).output();
    expect(rawPdf).toContain('3+ Card Combos \\(6\\)');
    expect(rawPdf).toContain('\\(+2 more\\)');
  });
});
