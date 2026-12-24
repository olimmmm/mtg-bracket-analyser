import {
  formatQualitativeRange,
  scoreToPercent,
  scoreToQualitativeLabel,
} from '../core/scale.ts';
import type { BracketAnalysisReport } from '../core/types.ts';
import { CardChip } from './CardChip.tsx';

function RangeBar({
  typical,
  ceiling,
  color,
}: {
  typical: number;
  ceiling: number;
  color: string;
}) {
  const left = scoreToPercent(typical);
  const right = Math.max(left, scoreToPercent(ceiling));
  const label = formatQualitativeRange(typical, ceiling);

  return (
    <div className="range-track" aria-label={`Level: ${label}`}>
      <div
        className="range-fill"
        style={{
          left: `${left}%`,
          width: `${Math.max(2.5, right - left)}%`,
          background: color,
          opacity: 0.6,
        }}
      />
      <div
        className="range-dot"
        style={{ left: `${left}%`, background: color }}
        title={`Typical: ${scoreToQualitativeLabel(typical)}`}
      />
      <div
        className="range-dot range-dot-ceiling"
        style={{ left: `${right}%`, background: '#F3D2BE' }}
        title={`Ceiling: ${scoreToQualitativeLabel(ceiling)}`}
      />
    </div>
  );
}

export function LensBreakdownSection({ report }: { report: BracketAnalysisReport }) {
  const { lensBreakdown, cardIndex } = report;
  const { velocity, reliability, rudeness, focusAndCohesion } = lensBreakdown;

  return (
    <section className="section-surface" aria-label="Analytical Lens Breakdown">
      <div className="section-header">
        <div>
          <div className="section-kicker">Gameplay Profile · Typical → Ceiling</div>
          <h2 className="section-title">Lens Breakdown &amp; Cohesion</h2>
        </div>
        <p className="section-subtitle">{lensBreakdown.floorVsCeilingSummary}</p>
      </div>

      <div className="lens-grid">
        {/* Velocity */}
        <article className="lens-column">
          <div className="lens-col-header">
            <h3 className="lens-col-title" style={{ color: 'var(--axis-velocity)' }}>
              Velocity
            </h3>
            <span className="lens-score-range" style={{ color: 'var(--axis-velocity)' }}>
              {formatQualitativeRange(velocity.typicalScore, velocity.ceilingScore)}
            </span>
          </div>
          <RangeBar typical={velocity.typicalScore} ceiling={velocity.ceilingScore} color="var(--axis-velocity)" />
          <p className="prose-body" style={{ fontSize: '13.5px' }}>
            {velocity.summary}
          </p>
          <div className="sub-axis-list">
            <div className="sub-axis-item">
              <strong>Speed:</strong> {velocity.speed}
            </div>
            <div className="sub-axis-item">
              <strong>Suddenness:</strong> {velocity.suddenness}
            </div>
            <div className="sub-axis-item">
              <strong>Interaction (Tempo):</strong> {velocity.interaction}
            </div>
          </div>
          {velocity.keyCards.length > 0 && (
            <div className="chip-row" style={{ marginTop: 'auto' }}>
              {velocity.keyCards.slice(0, 5).map((name) => (
                <CardChip key={name} name={name} cardIndex={cardIndex} />
              ))}
            </div>
          )}
        </article>

        {/* Reliability */}
        <article className="lens-column">
          <div className="lens-col-header">
            <h3 className="lens-col-title" style={{ color: 'var(--axis-reliability)' }}>
              Reliability
            </h3>
            <span className="lens-score-range" style={{ color: 'var(--axis-reliability)' }}>
              {formatQualitativeRange(reliability.typicalScore, reliability.ceilingScore)}
            </span>
          </div>
          <RangeBar typical={reliability.typicalScore} ceiling={reliability.ceilingScore} color="var(--axis-reliability)" />
          <p className="prose-body" style={{ fontSize: '13.5px' }}>
            {reliability.summary}
          </p>
          <div className="sub-axis-list">
            <div className="sub-axis-item">
              <strong>Recovery &amp; Stickiness:</strong> {reliability.recoveryStickiness}
            </div>
            <div className="sub-axis-item">
              <strong>Protection:</strong> {reliability.protection}
            </div>
            <div className="sub-axis-item">
              <strong>Consistency:</strong> {reliability.consistency}
            </div>
          </div>
          {reliability.keyCards.length > 0 && (
            <div className="chip-row" style={{ marginTop: 'auto' }}>
              {reliability.keyCards.slice(0, 5).map((name) => (
                <CardChip key={name} name={name} cardIndex={cardIndex} />
              ))}
            </div>
          )}
        </article>

        {/* Rudeness */}
        <article className="lens-column">
          <div className="lens-col-header">
            <h3 className="lens-col-title" style={{ color: 'var(--axis-rudeness)' }}>
              Rudeness
            </h3>
            <span className="lens-score-range" style={{ color: 'var(--axis-rudeness)' }}>
              {formatQualitativeRange(rudeness.typicalScore, rudeness.ceilingScore)}
            </span>
          </div>
          <RangeBar typical={rudeness.typicalScore} ceiling={rudeness.ceilingScore} color="var(--axis-rudeness)" />
          <p className="prose-body" style={{ fontSize: '13.5px' }}>
            {rudeness.summary}
          </p>
          <div className="sub-axis-list">
            <div className="sub-axis-item">
              <strong>Overhead:</strong> {rudeness.overhead}
            </div>
            <div className="sub-axis-item">
              <strong>Disruption:</strong> {rudeness.disruption}
            </div>
            <div className="sub-axis-item">
              <strong>Readability &amp; Telegraphing:</strong> {rudeness.readability}
            </div>
          </div>
          {rudeness.keyCards.length > 0 && (
            <div className="chip-row" style={{ marginTop: 'auto' }}>
              {rudeness.keyCards.slice(0, 5).map((name) => (
                <CardChip key={name} name={name} cardIndex={cardIndex} />
              ))}
            </div>
          )}
        </article>
      </div>

      <div className="focus-callout">
        <div>
          <div className="sub-heading">
            Cohesion / Ceiling vs. Chassis
            <span className="focus-badge">{focusAndCohesion.level}</span>
          </div>
          <h4 style={{ fontSize: '15.5px', marginBottom: '6px' }}>{focusAndCohesion.headline}</h4>
          <p className="prose-body" style={{ fontSize: '13.5px' }}>
            {focusAndCohesion.diplomaticNote}
          </p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>
            <div className="sub-heading">Card Quality Within Plan</div>
            <p className="prose-body" style={{ fontSize: '13px' }}>
              {lensBreakdown.cardQualityNote}
            </p>
          </div>
          {lensBreakdown.manaFixingNote && (
            <div>
              <div className="sub-heading">Mana Fixing &amp; Floor Note</div>
              <p className="prose-body" style={{ fontSize: '13px' }}>
                {lensBreakdown.manaFixingNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
