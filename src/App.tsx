import { useEffect, useRef, useState } from 'react';
import { DeckInputModal } from './components/DeckInputModal.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { IdentityWhimsySection } from './components/IdentityWhimsySection.tsx';
import { LensBreakdownSection } from './components/LensBreakdownSection.tsx';
import { LensCube3D, type LensCubeHandle } from './components/LensCube3D.tsx';
import { RulesAndTensionsSection } from './components/RulesAndTensionsSection.tsx';
import { VerdictBanner } from './components/VerdictBanner.tsx';
import { buildBracketReportPdf } from './core/pdf-export.ts';
import { BracketAnalysisReportSchema } from './core/schema.ts';
import type { BracketAnalysisReport, ReportIndexEntry } from './core/types.ts';

interface AppConfig {
  mode: 'gemini-api' | 'local-native' | 'antigravity-native';
  geminiConfigured: boolean;
  defaultModel: string;
}

export function App() {
  const cubeRef = useRef<LensCubeHandle>(null);
  const reportCacheRef = useRef<Record<string, BracketAnalysisReport>>({});
  const [config, setConfig] = useState<AppConfig>({
    mode: 'local-native',
    geminiConfigured: false,
    defaultModel: 'gemini-2.5-pro',
  });
  const [reports, setReports] = useState<ReportIndexEntry[]>([]);
  const [activeReport, setActiveReport] = useState<BracketAnalysisReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfReady, setPdfReady] = useState<{ url: string; filename: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (pdfReady?.url) URL.revokeObjectURL(pdfReady.url);
    };
  }, [pdfReady]);

  const loadReportById = async (id: string, list: ReportIndexEntry[]) => {
    const entry = list.find((r) => r.id === id);
    if (!entry) return;
    if (reportCacheRef.current[id]) {
      setError(null);
      setActiveReport(reportCacheRef.current[id]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/reports/${entry.filename}?v=${Date.now()}`);
      if (!resp.ok) throw new Error(`Could not load report (${resp.status}).`);
      const data = BracketAnalysisReportSchema.parse(await resp.json());
      reportCacheRef.current[id] = data;
      setActiveReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse report JSON.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const [cfgResp, repResp] = await Promise.all([
          fetch('/api/config').catch(() => null),
          fetch('/reports/index.json?v=' + Date.now()).catch(() => null),
        ]);

        if (!cancelled && cfgResp?.ok) {
          const cfg = (await cfgResp.json()) as AppConfig;
          setConfig(cfg);
        }

        let list: ReportIndexEntry[] = [];
        if (repResp?.ok) {
          list = (await repResp.json()) as ReportIndexEntry[];
        } else {
          const apiListResp = await fetch('/api/reports').catch(() => null);
          if (apiListResp?.ok) {
            const payload = (await apiListResp.json()) as { reports?: ReportIndexEntry[] };
            list = payload.reports ?? [];
          }
        }

        if (!cancelled) {
          setReports(list);
          if (list.length > 0) {
            await loadReportById(list[0].id, list);
          } else {
            setLoading(false);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Startup failed.');
          setLoading(false);
        }
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleImportJson = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const parsed = BracketAnalysisReportSchema.parse(JSON.parse(text));
      setActiveReport(parsed);
    } catch (err) {
      setError(err instanceof Error ? `Invalid report JSON: ${err.message}` : 'Invalid report JSON.');
    }
  };

  const handleExportJson = () => {
    if (!activeReport) return;
    const blob = new Blob([JSON.stringify(activeReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    if (!activeReport) return;
    setExportingPdf(true);
    setError(null);
    try {
      const doc = buildBracketReportPdf(activeReport);
      const filename = `${activeReport.id}-bracket-report.pdf`;
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);

      if (pdfReady?.url) URL.revokeObjectURL(pdfReady.url);
      setPdfReady({ url, filename });

      // Trigger direct download immediately
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError(err instanceof Error ? `Could not generate PDF: ${err.message}` : 'Could not generate PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleReportLoaded = (report: BracketAnalysisReport) => {
    reportCacheRef.current[report.id] = report;
    setActiveReport(report);
    const entry: ReportIndexEntry = {
      id: report.id,
      deckHash: report.deckHash,
      runNumber: report.runNumber,
      filename: `${report.id}.json`,
      deckName: report.deckName,
      commanders: report.commanders.map((c) => c.name),
      colorIdentity: report.colorIdentity,
      officialBracket: report.verdict.officialBracket,
      officialBracketName: report.verdict.officialBracketName,
      mode: report.mode,
      createdAt: report.createdAt,
    };
    setReports((prev) => [entry, ...prev.filter((item) => item.id !== report.id)]);
  };

  return (
    <div className="app-shell">
      <HeaderBar
        reports={reports}
        activeReportId={activeReport?.id ?? null}
        onSelectReport={(id) => void loadReportById(id, reports)}
        onOpenAnalyze={() => setModalOpen(true)}
        onImportJson={(file) => void handleImportJson(file)}
        onExportJson={handleExportJson}
        onExportPdf={() => void handleExportPdf()}
        exportingPdf={exportingPdf}
        canExport={Boolean(activeReport)}
        geminiConfigured={config.geminiConfigured}
      />

      <main className="main-container">
        {pdfReady && (
          <div id="pdf-ready-banner" className="pdf-ready-banner no-print" role="status">
            <span>
              Light-mode PDF generated: <strong>{pdfReady.filename}</strong>
            </span>
            <div className="action-group">
              <a
                id="btn-download-pdf-direct"
                className="btn btn-primary btn-sm"
                href={pdfReady.url}
                download={pdfReady.filename}
              >
                Download PDF
              </a>
              <a
                id="btn-open-pdf-tab"
                className="btn btn-sm"
                href={pdfReady.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open PDF
              </a>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPdfReady(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="modal-alert" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state">
            <h2>Loading deck report…</h2>
            <p>Fetching deck analysis and Scryfall card data.</p>
          </div>
        ) : activeReport ? (
          <>
            <VerdictBanner report={activeReport} />
            <LensCube3D ref={cubeRef} report={activeReport} />
            <IdentityWhimsySection report={activeReport} />
            <LensBreakdownSection report={activeReport} />
            <RulesAndTensionsSection report={activeReport} />
          </>
        ) : (
          <div className="empty-state">
            <h2>Ready to Analyze Your Commander Deck</h2>
            <p>
              Paste a Moxfield, Archidekt, or MTGO decklist for a rules scan, or run the full local
              analysis pipeline.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              + Analyze Deck
            </button>
          </div>
        )}
      </main>

      <footer className="footer-bar">
        December 14, 2026 Commander Brackets Beta Update · Card data via Scryfall API · Combos via
        Commander Spellbook · Unofficial fan content.
      </footer>

      <DeckInputModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onReportLoaded={handleReportLoaded}
        geminiConfigured={config.geminiConfigured}
        defaultModel={config.defaultModel}
      />
    </div>
  );
}
