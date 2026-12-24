import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildBracketReportPdf } from '../src/core/pdf-export.ts';
import { BracketAnalysisReportSchema } from '../src/core/schema.ts';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

function exportOne(reportPath: string, outPath: string) {
  const raw = JSON.parse(readFileSync(reportPath, 'utf8'));
  const report = BracketAnalysisReportSchema.parse(raw);
  const doc = buildBracketReportPdf(report, null);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, Buffer.from(doc.output('arraybuffer')));
  console.log(`Exported ${outPath} (${doc.getNumberOfPages()} pages)`);
}

function main() {
  const slug = getArg('--slug');
  const reportArg = getArg('--report');
  const outArg = getArg('--out');
  const exportAll = hasFlag('--all');

  if (!slug && !reportArg && !exportAll) {
    console.error(
      'Usage:\n' +
        '  npm run export-pdf -- --slug <report-slug> [--out <output.pdf>]\n' +
        '  npm run export-pdf -- --report <path/to/report.json> [--out <output.pdf>]\n' +
        '  npm run export-pdf -- --all [--out <output-dir>]'
    );
    process.exit(1);
  }

  if (exportAll) {
    const reportsDir = resolve('public/reports');
    const outDir = resolve(outArg ?? 'exports');
    const files = readdirSync(reportsDir)
      .filter((f) => f.endsWith('.json') && f !== 'index.json')
      .sort();
    for (const file of files) {
      const id = file.replace(/\.json$/, '');
      exportOne(join(reportsDir, file), join(outDir, `${id}-bracket-report.pdf`));
    }
    return;
  }

  const reportPath = reportArg
    ? resolve(reportArg)
    : resolve('public/reports', `${slug}.json`);

  if (!existsSync(reportPath)) {
    console.error(`Report not found: ${reportPath}`);
    process.exit(1);
  }

  const derivedSlug = slug ?? reportPath.split(/[\\/]/).pop()!.replace(/\.json$/, '');
  const outPath = outArg
    ? resolve(outArg)
    : resolve('exports', `${derivedSlug}-bracket-report.pdf`);

  exportOne(reportPath, outPath);
}

main();
