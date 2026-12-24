import type { BracketAnalysisReport } from '../core/types.ts';
import { CardChip } from './CardChip.tsx';

export function IdentityWhimsySection({ report }: { report: BracketAnalysisReport }) {
  const { identityAndWhimsy, cardIndex } = report;

  return (
    <section className="section-surface" aria-label="Deck Identity, Signature Lines, and Whimsy">
      <div className="section-header">
        <div>
          <div className="section-kicker">Identity First · Craft &amp; Personality</div>
          <h2 className="section-title">Identity, Signature Lines &amp; Whimsy</h2>
        </div>
        <p className="section-subtitle">
          What the deck is genuinely trying to do, standout interactions, and where the brewer
          expressed flavor or deliberate restraint.
        </p>
      </div>

      <div className="identity-grid">
        <div className="prose-block">
          <p className="prose-lead">{identityAndWhimsy.deckIdentity}</p>
          <p className="prose-body">{identityAndWhimsy.gamePlanArc}</p>

          {identityAndWhimsy.primaryWinConditions.length > 0 && (
            <div>
              <div className="sub-heading">Primary Win Conditions</div>
              <ul className="win-list">
                {identityAndWhimsy.primaryWinConditions.map((win, idx) => (
                  <li key={idx}>{win}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="whimsy-panel">
          <div>
            <div className="sub-heading" style={{ color: 'var(--accent-brass)' }}>
              Theme, Whimsy &amp; Deliberate Restraint
            </div>
            <p className="prose-body" style={{ color: 'var(--ink-parchment)' }}>
              {identityAndWhimsy.whimsySummary}
            </p>
          </div>

          {identityAndWhimsy.petCards.length > 0 && (
            <div>
              <div className="sub-heading">Pet Cards &amp; Flavor Choices</div>
              <div className="chip-row">
                {identityAndWhimsy.petCards.map((name) => (
                  <CardChip key={name} name={name} cardIndex={cardIndex} />
                ))}
              </div>
            </div>
          )}

          {identityAndWhimsy.restraintNotes.length > 0 && (
            <div>
              <div className="sub-heading">Deliberate Restraint</div>
              <ul className="win-list">
                {identityAndWhimsy.restraintNotes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {identityAndWhimsy.signatureSynergies.length > 0 && (
        <div className="synergy-list">
          {identityAndWhimsy.signatureSynergies.map((syn, idx) => (
            <div key={idx} className="synergy-item">
              <div className="chip-row">
                {syn.cards.map((name) => (
                  <CardChip key={name} name={name} cardIndex={cardIndex} />
                ))}
              </div>
              <p className="prose-body" style={{ fontSize: '13px' }}>
                {syn.note}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
