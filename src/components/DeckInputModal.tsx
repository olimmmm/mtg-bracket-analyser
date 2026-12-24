import { useState } from 'react';
import type { BracketAnalysisReport } from '../core/types.ts';

interface DeckInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReportLoaded: (report: BracketAnalysisReport) => void;
  geminiConfigured: boolean;
  defaultModel: string;
}

export function DeckInputModal({
  isOpen,
  onClose,
  onReportLoaded,
  geminiConfigured,
  defaultModel,
}: DeckInputModalProps) {
  const [tab, setTab] = useState<'paste' | 'moxfield'>('paste');
  const [deckName, setDeckName] = useState('');
  const [commanderOverride, setCommanderOverride] = useState('');
  const [rawText, setRawText] = useState('');
  const [moxfieldUrl, setMoxfieldUrl] = useState('');
  const [model, setModel] = useState(defaultModel || 'gemini-2.5-pro');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [copiedSkill, setCopiedSkill] = useState(false);

  if (!isOpen) return null;

  const safeParseJson = async <T,>(resp: Response): Promise<{ data: T | null; rawText: string }> => {
    const rawText = await resp.text();
    try {
      return { data: JSON.parse(rawText) as T, rawText };
    } catch {
      return { data: null, rawText };
    }
  };

  const handleMoxfieldFetch = async () => {
    setError(null);
    setInfo(null);
    if (!moxfieldUrl.trim()) {
      setError('Enter a Moxfield deck URL (e.g., https://moxfield.com/decks/...).');
      return;
    }
    setBusy('Fetching Moxfield deck...');
    try {
      const resp = await fetch('/api/moxfield', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: moxfieldUrl }),
      });
      const { data } = await safeParseJson<{
        ok?: boolean;
        message?: string;
        deckName?: string;
        deck?: {
          commanders: Array<{ quantity: number; name: string }>;
          mainboard: Array<{ quantity: number; name: string }>;
        };
      }>(resp);
      if (!resp.ok || !data?.ok || !data.deck) {
        setError(
          data?.message ||
            'Direct Moxfield import is unavailable in this environment (HTTP ' +
              resp.status +
              '). Open your deck on Moxfield, click Export → Copy for Moxfield, and paste the text below.'
        );
        setTab('paste');
        return;
      }
      const lines = [
        'Commander',
        ...data.deck.commanders.map((c) => `${c.quantity} ${c.name}`),
        '',
        'Deck',
        ...data.deck.mainboard.map((c) => `${c.quantity} ${c.name}`),
      ];
      setDeckName(data.deckName || deckName);
      setRawText(lines.join('\n'));
      setTab('paste');
      setInfo(`Imported "${data.deckName}" from Moxfield! Choose Deterministic Scan or Full 4-Layer AI Analysis.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to contact /api/moxfield.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeterministicScan = async () => {
    setError(null);
    setInfo(null);
    if (!rawText.trim()) {
      setError('Paste a decklist first (Moxfield, Archidekt, MTGO, or plain text).');
      return;
    }
    setBusy('Enriching via Scryfall & checking Commander Spellbook...');
    try {
      const resp = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, deckName, commanderOverride }),
      });
      const { data: payload, rawText: bodyText } = await safeParseJson<
        BracketAnalysisReport & { error?: string }
      >(resp);
      if (!resp.ok || !payload) {
        throw new Error(
          payload?.error ||
            `Deterministic scan endpoint returned HTTP ${resp.status}${bodyText ? ` (${bodyText.slice(0, 120)})` : ''}. If previewing inside a restricted browser sandbox, run "npm run prepare-deck" via CLI or open locally.`
        );
      }
      onReportLoaded(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deterministic scan failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleGeminiAnalyze = async () => {
    setError(null);
    setInfo(null);
    if (!rawText.trim() && !moxfieldUrl.trim()) {
      setError('Paste a decklist first.');
      return;
    }
    setBusy('Running Streams 1, 2 & 3 in parallel + Layer 4 synthesis via Gemini...');
    try {
      const resp = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: tab === 'paste' ? rawText : undefined,
          moxfieldUrl: tab === 'moxfield' ? moxfieldUrl : undefined,
          deckName,
          commanderOverride,
          model,
        }),
      });
      const { data: payload, rawText: bodyText } = await safeParseJson<
        BracketAnalysisReport & { error?: string }
      >(resp);
      if (!resp.ok || !payload) {
        throw new Error(
          payload?.error ||
            `Gemini analysis endpoint returned HTTP ${resp.status}${bodyText ? ` (${bodyText.slice(0, 120)})` : ''}.`
        );
      }
      onReportLoaded(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gemini API analysis failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleCopySkillPrompt = async () => {
    const label = deckName.trim() || 'my Commander deck';
    const cmdText = `Analyze "${label}" using the mtg-bracket-analyzer skill and publish the updated report.`;
    try {
      await navigator.clipboard.writeText(cmdText);
      setCopiedSkill(true);
      setTimeout(() => setCopiedSkill(false), 2200);
    } catch {
      setInfo(cmdText);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyze-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div>
            <div className="section-kicker">Decklist Import &amp; Evaluation</div>
            <h2 id="analyze-modal-title" className="modal-title">
              Analyze a Commander Decklist
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={Boolean(busy)}>
            Close
          </button>
        </div>

        <div className="tab-row">
          <button
            id="modal-tab-paste"
            type="button"
            className={`btn btn-sm ${tab === 'paste' ? 'btn-active' : 'btn-ghost'}`}
            onClick={() => setTab('paste')}
          >
            Paste Decklist
          </button>
          <button
            id="modal-tab-moxfield"
            type="button"
            className={`btn btn-sm ${tab === 'moxfield' ? 'btn-active' : 'btn-ghost'}`}
            onClick={() => setTab('moxfield')}
          >
            Import Moxfield URL
          </button>
        </div>

        {error && (
          <div id="modal-error-banner" className="modal-alert" role="alert">
            {error}
          </div>
        )}
        {info && (
          <div id="modal-info-banner" className="modal-alert modal-alert-info">
            {info}
          </div>
        )}

        <div className="field-grid">
          <label className="field-label">
            Deck Name (optional)
            <input
              id="input-deck-name"
              className="field-input"
              type="text"
              placeholder="e.g., Kess Archive Spellslinger"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
            />
          </label>
          <label className="field-label">
            Commander Override (optional)
            <input
              id="input-commander"
              className="field-input"
              type="text"
              placeholder="Auto-detected from header or *CMDR*"
              value={commanderOverride}
              onChange={(e) => setCommanderOverride(e.target.value)}
            />
          </label>
        </div>

        {tab === 'moxfield' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label className="field-label">
              Moxfield Deck URL
              <input
                id="input-moxfield-url"
                className="field-input"
                type="url"
                placeholder="https://moxfield.com/decks/..."
                value={moxfieldUrl}
                onChange={(e) => setMoxfieldUrl(e.target.value)}
              />
            </label>
            <div className="muted" style={{ fontSize: '12.5px' }}>
              Best-effort direct import. If Moxfield blocks automated requests (Cloudflare 403), we
              will switch you to Paste mode with quick Export → Copy for Moxfield instructions.
            </div>
            <div>
              <button
                id="btn-fetch-moxfield"
                type="button"
                className="btn btn-primary"
                onClick={handleMoxfieldFetch}
                disabled={Boolean(busy)}
              >
                {busy ? busy : 'Fetch from Moxfield'}
              </button>
            </div>
          </div>
        ) : (
          <label className="field-label">
            Decklist Text (Moxfield, Archidekt, MTGO/Arena, or plain lines)
            <textarea
              id="input-decklist-text"
              className="field-textarea"
              placeholder={`Commander\n1 Kess, Dissident Mage\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n...`}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
          </label>
        )}

        {geminiConfigured && (
          <label className="field-label" style={{ maxWidth: '300px' }}>
            Gemini Model (API Mode)
            <input
              id="input-gemini-model"
              className="field-input"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>
        )}

        {!geminiConfigured && (
          <div className="muted" style={{ fontSize: '12px' }}>
            Running in <strong>Local Pipeline</strong> mode. Rules Scans run live right here; for
            full AI evaluation, run the local skill workflow or add <code>GEMINI_API_KEY</code> to{' '}
            <code>.env.local</code>.
          </div>
        )}

        <div className="modal-actions">
          <button
            id="btn-copy-skill-prompt"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleCopySkillPrompt}
            disabled={Boolean(busy)}
          >
            {copiedSkill ? 'Copied Prompt' : 'Copy Analysis Prompt'}
          </button>

          <div className="action-group">
            <button
              id="btn-run-scan"
              type="button"
              className="btn"
              onClick={handleDeterministicScan}
              disabled={Boolean(busy) || tab !== 'paste'}
            >
              {busy ? busy : 'Run Rules Scan'}
            </button>
            <button
              id="btn-run-gemini"
              type="button"
              className="btn btn-primary"
              onClick={handleGeminiAnalyze}
              disabled={Boolean(busy) || !geminiConfigured}
              title={
                geminiConfigured
                  ? 'Runs full parallel AI analysis via Gemini API'
                  : 'Add GEMINI_API_KEY to .env.local to enable live Gemini API mode'
              }
            >
              Run Full Analysis
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
