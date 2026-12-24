import { BRACKET_METADATA } from '../config/bracket-guidelines.ts';
import { deriveBandLabel } from '../core/scale.ts';
import type { BracketAnalysisReport } from '../core/types.ts';
import { ColorIdentityPips } from './ManaPips.tsx';

export function VerdictBanner({ report }: { report: BracketAnalysisReport }) {
  const { verdict, commanders, colorIdentity, rule0ColorIdentity, rulesSummary, coordinates } = report;
  const meta = BRACKET_METADATA[verdict.officialBracket];
  const heroArt = commanders.find((c) => c.artCropUri)?.artCropUri;
  const effectiveColors = rule0ColorIdentity && rule0ColorIdentity.length > 0 ? rule0ColorIdentity : colorIdentity;
  const isRule0Proxy = Boolean(rule0ColorIdentity && rule0ColorIdentity.length > 0);
  const bandText = deriveBandLabel({
    officialBracket: verdict.officialBracket,
    typicalBracket: verdict.typicalBracket,
    ceilingBracket: verdict.ceilingBracket,
    bandLabel: verdict.bandLabel,
    typical: coordinates.typical,
    ceiling: coordinates.ceiling,
    hardFloor: rulesSummary.hardFloor,
  });

  return (
    <section className="verdict-banner" aria-label="Bracket Verdict and Band">
      {heroArt && (
        <div
          className="verdict-art-backdrop"
          style={{ backgroundImage: `url(${heroArt})` }}
          aria-hidden="true"
        />
      )}
      <div className="verdict-scrim" aria-hidden="true" />

      <div className="verdict-content">
        <div>
          <div className="verdict-meta-row">
            <ColorIdentityPips colors={effectiveColors} />
            {isRule0Proxy && (
              <span className="tag-pill" style={{ fontSize: '10.5px', padding: '1px 6px' }}>
                Rule-0
              </span>
            )}
            <span className="mono muted" style={{ fontSize: '11.5px', letterSpacing: '0.06em' }}>
              {report.mode === 'deterministic-only'
                ? 'Rules-Only Scan · Dec 14, 2026 Guidelines'
                : 'Commander Bracket Report · Dec 14, 2026 Guidelines'}
            </span>
          </div>

          <h1 className="verdict-deck-name">{report.deckName}</h1>
          <div className="verdict-commanders">
            {commanders.length > 0
              ? `Commander${commanders.length > 1 ? 's' : ''}: ${commanders.map((c) => c.name).join(' // ')}`
              : 'Commander unspecified'}
            {report.unresolvedCards.length > 0 && (
              <span className="muted"> · {report.unresolvedCards.length} unresolved name(s)</span>
            )}
          </div>

          <p className="verdict-tldr">{verdict.tldr}</p>

          {verdict.calibrationNuance && (
            <div className="verdict-nuance">{verdict.calibrationNuance}</div>
          )}

          {report.mode === 'deterministic-only' && (
            <div className="deterministic-callout">
              Rules floor only ({rulesSummary.hardFloorLabel}). Run the full local analysis pipeline
              or configure <code>GEMINI_API_KEY</code> in <code>.env.local</code> for the complete
              gameplay assessment.
            </div>
          )}
        </div>

        <aside className="verdict-score-panel">
          <div className="kv-label">Official Bracket Verdict</div>
          <div className="bracket-readout">
            <span className="bracket-numeral" style={{ color: meta.color }}>
              {verdict.officialBracket}
            </span>
            <div className="bracket-label-group">
              <span className="bracket-tier-name" style={{ color: meta.color }}>
                {verdict.officialBracketName}
              </span>
              <span className="bracket-setup">{meta.expectedSetupTurns}</span>
            </div>
          </div>

          <div className="verdict-kv-grid">
            <div>
              <div className="kv-label">Band</div>
              <div className="kv-value">{bandText}</div>
            </div>
            <div>
              <div className="kv-label">Rules Floor</div>
              <div className="kv-value">
                {rulesSummary.hardFloor === 2 ? 'B1–2' : `B${rulesSummary.hardFloor}`}
              </div>
            </div>
            <div>
              <div className="kv-label">Game Changers</div>
              <div className="kv-value">
                {rulesSummary.totalGameChangerCount}
                {rulesSummary.permanentFastManaCount > 0 && (
                  <span style={{ color: '#c94f4f' }}>
                    {' '}
                    ({rulesSummary.permanentFastManaCount} fast)
                  </span>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
