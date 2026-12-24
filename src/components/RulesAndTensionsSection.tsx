import { useState } from 'react';
import type { BracketAnalysisReport, ComboEntry } from '../core/types.ts';
import { CardChip } from './CardChip.tsx';

function ManaCurveChart({ curve }: { curve: Record<string, number> }) {
  const buckets = ['0', '1', '2', '3', '4', '5', '6', '7+'];
  const values = buckets.map((b) => curve[b] ?? 0);
  const maxVal = Math.max(1, ...values);

  return (
    <div className="curve-wrap">
      <div className="sub-heading">Nonland Mana Curve (MV)</div>
      <svg viewBox="0 0 360 130" width="100%" height="130" role="img" aria-label="Mana curve bar chart">
        {buckets.map((bucket, idx) => {
          const val = values[idx];
          const barHeight = Math.round((val / maxVal) * 82);
          const x = 14 + idx * 42;
          const y = 100 - barHeight;
          return (
            <g key={bucket}>
              <rect
                x={x}
                y={y}
                width={28}
                height={Math.max(2, barHeight)}
                rx={4}
                fill={val === maxVal ? '#C89B54' : 'rgba(200, 155, 84, 0.55)'}
              />
              <text
                x={x + 14}
                y={Math.max(12, y - 5)}
                textAnchor="middle"
                fill="#ECE6DB"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {val}
              </text>
              <text
                x={x + 14}
                y={120}
                textAnchor="middle"
                fill="#847D72"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {bucket}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ComboList({
  title,
  combos,
  emptyLabel,
}: {
  title: string;
  combos: ComboEntry[];
  emptyLabel?: string;
}) {
  if (combos.length === 0) {
    return emptyLabel ? <div className="muted" style={{ fontSize: '12.5px' }}>{emptyLabel}</div> : null;
  }

  return (
    <div className="gc-group">
      <div className="sub-heading" style={{ marginBottom: 0 }}>
        {title} ({combos.length})
      </div>
      {combos.map((combo) => (
        <details key={combo.id} className="combo-details">
          <summary>
            <span>{combo.uses.join(' + ')}</span>
            <span className="tag-pill">
              {combo.manaNeeded || 'Variable'}
              {combo.lock ? ' · Lock' : ''}
              {combo.extraTurn ? ' · Extra Turn' : ''}
            </span>
          </summary>
          <div className="combo-body">
            <div>
              <strong>Produces:</strong> {combo.produces.join(', ') || 'See description'}
            </div>
            {combo.prerequisites && (
              <div>
                <strong>Prerequisites:</strong> {combo.prerequisites}
              </div>
            )}
            <div style={{ whiteSpace: 'pre-line' }}>{combo.description}</div>
          </div>
        </details>
      ))}
    </div>
  );
}

export function RulesAndTensionsSection({ report }: { report: BracketAnalysisReport }) {
  const { rulesSummary, streamTensions, streams, cardIndex } = report;
  const { stats, gameChangers, combos, massLandDenial, extraTurns } = rulesSummary;
  const [inspectorTab, setInspectorTab] = useState<'all' | 's1' | 's2' | 's3'>('all');

  // Show only substantive tensions/nuances in the user-facing report
  const salientTensions = streamTensions.filter((t) => t.severity !== 'aligned');

  return (
    <section className="section-surface" aria-label="Key Tensions and Rules Audit">
      <div className="section-header">
        <div>
          <div className="section-kicker">Dec 14, 2026 Rules &amp; Deck Metrics</div>
          <h2 className="section-title">
            {salientTensions.length > 0 ? 'Key Tensions & Rules Audit' : 'Rules Audit & Deck Metrics'}
          </h2>
        </div>
        <span className="mono muted no-print" style={{ fontSize: '12px' }}>
          Spellbook: {combos.source}
        </span>
      </div>

      {/* Salient Deck Tensions Only */}
      {salientTensions.length > 0 && (
        <div className="tensions-list">
          {salientTensions.map((t, idx) => (
            <div key={idx} className={`tension-item tension-item-${t.severity}`}>
              <div className="tension-title">{t.title}</div>
              <div className="tension-detail">{t.detail}</div>
            </div>
          ))}
        </div>
      )}

      <div className="audit-stats-grid">
        {/* Left: Deterministic Rules Audit */}
        <div className="audit-block">
          <div className="metric-strip">
            <div className="metric-cell">
              <div className="metric-num">{rulesSummary.hardFloor === 2 ? '1–2' : rulesSummary.hardFloor}</div>
              <div className="metric-lbl">Rules Floor</div>
            </div>
            <div className="metric-cell">
              <div className="metric-num">{rulesSummary.totalGameChangerCount}</div>
              <div className="metric-lbl">Game Changers</div>
            </div>
            <div className="metric-cell">
              <div className="metric-num" style={{ color: rulesSummary.permanentFastManaCount > 0 ? '#c94f4f' : undefined }}>
                {rulesSummary.permanentFastManaCount}
              </div>
              <div className="metric-lbl">Perm. Fast Mana</div>
            </div>
            <div className="metric-cell">
              <div className="metric-num">{combos.twoCardDefinite.length}</div>
              <div className="metric-lbl">2-Card Combos</div>
            </div>
          </div>

          <div className="gc-group">
            <div className="sub-heading" style={{ marginBottom: 0 }}>
              Official Game Changers · B3 Cap: 3 (0 Fast) · B4 Cap: 6 (3 Fast)
            </div>
            {gameChangers.length === 0 ? (
              <div className="gc-row">
                <span className="secondary">No official December 2026 Game Changers detected.</span>
                {rulesSummary.hasSolRing && <span className="tag-pill">Sol Ring exempt</span>}
              </div>
            ) : (
              gameChangers.map((gc) => (
                <div key={gc.name} className={`gc-row ${gc.isPermanentFastMana ? 'gc-row-fast' : ''}`}>
                  <CardChip name={gc.name} cardIndex={cardIndex} />
                  <span className={`tag-pill ${gc.isPermanentFastMana ? 'tag-pill-fast' : ''}`}>
                    {gc.category}
                  </span>
                </div>
              ))
            )}
            {gameChangers.length > 0 && rulesSummary.hasSolRing && (
              <div className="muted" style={{ fontSize: '12px' }}>
                Note: Sol Ring is present and explicitly exempted from Permanent Fast Mana under WotC&apos;s Dec 14, 2026 rules.
              </div>
            )}
          </div>

          <div className="gc-group">
            <div className="sub-heading" style={{ marginBottom: 0 }}>
              Commander Spellbook Combos
            </div>
            {combos.warning && (
              <div className="muted" style={{ fontSize: '12px' }}>{combos.warning}</div>
            )}
            <ComboList
              title="Definite 2-Card Combos (Bracket 4+)"
              combos={combos.twoCardDefinite}
              emptyLabel="No definite 2-card combos detected."
            />
            {(() => {
              const cardSetKey = (cards: string[]) =>
                cards
                  .map((c) => c.toLowerCase().trim())
                  .sort()
                  .join('||');
              const existingArgKeys = new Set(combos.twoCardArguable.map((c) => cardSetKey(c.uses)));
              const llmArg = (report.llmVerifiedCombos ?? []).filter(
                (c) => c.classification === 'arguable_2_card' && !existingArgKeys.has(cardSetKey(c.cards))
              );
              const llmOther = (report.llmVerifiedCombos ?? []).filter(
                (c) => c.classification !== 'arguable_2_card'
              );
              const mergedArguable: ComboEntry[] = [
                ...combos.twoCardArguable,
                ...llmArg.map((c, idx) => ({
                  id: `llm-arg-${idx}`,
                  uses: c.cards,
                  produces: [c.summary],
                  manaNeeded: '',
                  speed: null,
                  description: c.summary,
                  prerequisites: '',
                  definitelyTwoCard: false,
                  arguablyTwoCard: true,
                  massLandDenial: false,
                  extraTurn: false,
                  lock: false,
                })),
              ];
              return (
                <>
                  <ComboList title="Arguable 2-Card Combos" combos={mergedArguable} />
                  <ComboList title="3+ Card Combos" combos={combos.threePlusCard} />
                  {llmOther.length > 0 && (
                    <div className="gc-group" style={{ marginTop: '6px' }}>
                      <div className="sub-heading" style={{ marginBottom: 0 }}>
                        Verified Loops Beyond Spellbook ({llmOther.length})
                      </div>
                      {llmOther.map((loop, idx) => (
                        <div key={idx} className="gc-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <strong>{loop.cards.join(' + ')}</strong>
                            {loop.isTwoCard && <span className="tag-pill tag-pill-fast">2-Card</span>}
                          </div>
                          <div className="secondary" style={{ fontSize: '12.5px' }}>{loop.summary}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          <div className="gc-group">
            <div className="sub-heading" style={{ marginBottom: 0 }}>
              MLD &amp; Extra-Turn Intent Audit
            </div>
            <div className={`gc-row ${massLandDenial.hasMLD ? 'gc-row-fast' : ''}`}>
              <span>
                <strong>Mass Land Denial:</strong>{' '}
                {massLandDenial.hasMLD
                  ? [...massLandDenial.flaggedCards, ...massLandDenial.flaggedCombos].join(', ')
                  : 'None flagged'}
              </span>
              <span className={`tag-pill ${massLandDenial.hasMLD ? 'tag-pill-fast' : ''}`}>
                {massLandDenial.hasMLD ? 'Bracket 5 Floor' : 'Clear'}
              </span>
            </div>
            <div className={`gc-row ${extraTurns.flagsMultipleIntent ? 'gc-row-fast' : ''}`}>
              <span>
                <strong>Extra Turns:</strong> {extraTurns.note}
              </span>
              <span className={`tag-pill ${extraTurns.flagsMultipleIntent ? 'tag-pill-fast' : ''}`}>
                {extraTurns.flagsMultipleIntent
                  ? 'Multiple Intent'
                  : extraTurns.recursionWarning
                  ? 'Recursion Watch'
                  : `${extraTurns.cards.length} Card${extraTurns.cards.length === 1 ? '' : 's'}`}
              </span>
            </div>
            {rulesSummary.bannedCards.length > 0 && (
              <div className="gc-row gc-row-fast">
                <span>
                  <strong>Commander Banned / Non-Legal:</strong> {rulesSummary.bannedCards.join(', ')}
                </span>
                <span className="tag-pill tag-pill-fast">Check Legality</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Objective Deck Stats & Mana Curve */}
        <div className="audit-block">
          <ManaCurveChart curve={stats.manaCurve} />

          <div className="mini-table">
            <div className="mini-kv"><span>Total Cards</span><strong>{stats.totalCards}</strong></div>
            <div className="mini-kv"><span>Avg MV (Nonland)</span><strong>{stats.avgCmcNonLand.toFixed(2)}</strong></div>
            <div className="mini-kv"><span>Lands (Basic / Non)</span><strong>{stats.landCount} ({stats.basicLandCount}/{stats.nonBasicLandCount})</strong></div>
            <div className="mini-kv"><span>Tapped / Slow-Fetch</span><strong>{Math.round(stats.tappedLandRatio * 100)}% ({stats.tappedLandCount})</strong></div>
            <div className="mini-kv"><span>Clean Fixing Lands</span><strong>{stats.cleanFixingLandCount}</strong></div>
            <div className="mini-kv"><span>Colorless Utility Lands</span><strong>{stats.colorlessUtilityLandCount ?? 0}</strong></div>
          </div>

          <div>
            <div className="sub-heading">Functional Counts</div>
            <div className="mini-table">
              <div className="mini-kv"><span>Ramp / Accel</span><strong>{stats.functionCounts.ramp}</strong></div>
              <div className="mini-kv"><span>Card Draw / Adv</span><strong>{stats.functionCounts.draw}</strong></div>
              <div className="mini-kv"><span>Targeted Removal</span><strong>{stats.functionCounts.removal}</strong></div>
              <div className="mini-kv"><span>Counterspells</span><strong>{stats.functionCounts.counterspell}</strong></div>
              <div className="mini-kv"><span>Board Wipes</span><strong>{stats.functionCounts.wipe}</strong></div>
              <div className="mini-kv"><span>Non-Land Tutors</span><strong>{stats.functionCounts.tutor}</strong></div>
              <div className="mini-kv"><span>Recursion / Copy</span><strong>{stats.functionCounts.recursion}</strong></div>
              <div className="mini-kv"><span>Protection</span><strong>{stats.functionCounts.protection}</strong></div>
            </div>
          </div>

          <div>
            <div className="sub-heading">Card Type Breakdown</div>
            <div className="mini-table">
              {Object.entries(stats.typeBreakdown)
                .filter(([, count]) => count > 0)
                .map(([type, count]) => (
                  <div key={type} className="mini-kv">
                    <span>{type}</span>
                    <strong>{count}</strong>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Developer Inspector (hidden completely in Print / PDF) */}
      <details className="inspector-shell no-print" id="raw-stream-inspector">
        <summary className="inspector-summary">
          <span>Developer · Inspect Raw Analysis Data</span>
          <span className="mono muted" style={{ fontSize: '11.5px' }}>
            Toggle JSON
          </span>
        </summary>

        <div className="inspector-tabs">
          {([
            ['all', 'Side by Side'],
            ['s1', 'Holistic'],
            ['s2', 'Lenses'],
            ['s3', 'Rules Engine'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`btn btn-sm ${inspectorTab === key ? 'btn-active' : 'btn-ghost'}`}
              style={{ marginBottom: '10px' }}
              onClick={() => setInspectorTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          className="inspector-grid"
          style={inspectorTab === 'all' ? undefined : { gridTemplateColumns: '1fr' }}
        >
          {(inspectorTab === 'all' || inspectorTab === 's1') && (
            <div className="inspector-pane">
              <div className="inspector-pane-head">Holistic Read</div>
              <pre className="inspector-pre">
                {streams.stream1
                  ? JSON.stringify(streams.stream1, null, 2)
                  : '// Not yet executed in rules-only scan mode.'}
              </pre>
            </div>
          )}

          {(inspectorTab === 'all' || inspectorTab === 's2') && (
            <div className="inspector-pane">
              <div className="inspector-pane-head">Analytical Lenses</div>
              <pre className="inspector-pre">
                {streams.stream2
                  ? JSON.stringify(streams.stream2, null, 2)
                  : '// Not yet executed in rules-only scan mode.'}
              </pre>
            </div>
          )}

          {(inspectorTab === 'all' || inspectorTab === 's3') && (
            <div className="inspector-pane">
              <div className="inspector-pane-head">Rules Engine</div>
              <pre className="inspector-pre">{JSON.stringify(streams.stream3, null, 2)}</pre>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
