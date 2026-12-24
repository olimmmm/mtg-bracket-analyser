import { useRef, type ChangeEvent } from 'react';
import type { ReportIndexEntry } from '../core/types.ts';

interface HeaderBarProps {
  reports: ReportIndexEntry[];
  activeReportId: string | null;
  onSelectReport: (id: string) => void;
  onOpenAnalyze: () => void;
  onImportJson: (file: File) => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  exportingPdf: boolean;
  canExport: boolean;
  geminiConfigured: boolean;
}

export function HeaderBar({
  reports,
  activeReportId,
  onSelectReport,
  onOpenAnalyze,
  onImportJson,
  onExportJson,
  onExportPdf,
  exportingPdf,
  canExport,
  geminiConfigured,
}: HeaderBarProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJson(file);
    e.target.value = '';
  };

  return (
    <header className="header-bar">
      <div className="header-inner">
        <div className="brand-group">
          <span className="brand-title">EDH Bracket Analyzer</span>
          <span className="brand-tag">Dec 14, 2026 Rules</span>
        </div>

        <div className="header-controls">
          <span className={`mode-badge ${geminiConfigured ? 'mode-badge-live' : 'mode-badge-native'}`}>
            {geminiConfigured ? 'Gemini API Live' : 'Local Pipeline'}
          </span>

          {reports.length > 0 && (
            <select
              id="report-switcher"
              className="report-select"
              aria-label="Select saved deck report"
              value={activeReportId ?? ''}
              onChange={(e) => onSelectReport(e.target.value)}
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  B{r.officialBracket} · {r.deckName}
                </option>
              ))}
            </select>
          )}

          <a
            id="link-deck-galaxy"
            href="/deck-galaxy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm"
            title="Compare all analyzed decks on a single 3D graph"
          >
            All Decks 3D
          </a>

          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            id="btn-import-json"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            Import JSON
          </button>
          <button
            id="btn-export-json"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onExportJson}
            disabled={!canExport}
          >
            Export JSON
          </button>
          <button
            id="btn-export-pdf"
            type="button"
            className="btn btn-sm"
            onClick={onExportPdf}
            disabled={!canExport || exportingPdf}
          >
            {exportingPdf ? 'Preparing PDF…' : 'Export PDF'}
          </button>
          <button
            id="btn-open-analyze"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenAnalyze}
          >
            + Analyze Deck
          </button>
        </div>
      </div>
    </header>
  );
}
