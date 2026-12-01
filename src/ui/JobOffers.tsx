// Job offers: shown in a popup right after you search, and in the Work tab
// for the rest of the day. Each offer says exactly what you need and lets
// you apply on the spot.

import { getAction } from '../engine/actions';
import { hireChecklist } from '../engine/careers';
import { getCareer } from '../engine/content';
import { payFor } from '../engine/economy';
import type { GameState } from '../engine/types';

interface ListProps {
  state: GameState;
  onApply: (actionId: string) => void;
}

export function OfferList({ state, onApply }: ListProps) {
  return (
    <div className="offers">
      {state.leads.map((lead) => {
        const career = getCareer(lead.careerId);
        if (!career) return null;
        const level = career.levels[0];
        const { shift } = career;
        const checks = hireChecklist(state, career);
        const actionId = `apply_${career.id}`;
        const blocker = getAction(actionId)?.unavailableReason(state) ?? null;
        return (
          <article key={lead.careerId} className="offer">
            <div className="offer-head">
              <span className="offer-icon" aria-hidden>
                {career.icon}
              </span>
              <div>
                <div className="offer-title">{level.title}</div>
                <div className="offer-sub">
                  {career.employer} · Mon–Fri {shift.onTimeBy}:00–{(shift.onTimeBy + shift.hours) % 24}:00
                </div>
              </div>
              <div className="offer-pay">
                ${payFor(level.payPerShift, state.day)}
                <span>/shift</span>
              </div>
            </div>
            {checks.length > 0 && (
              <ul className="offer-checks">
                {checks.map((c) => (
                  <li key={c.label} className={c.ok ? 'ok' : 'missing'}>
                    {c.ok ? '✓' : '✗'} {c.label}
                  </li>
                ))}
              </ul>
            )}
            <button className="primary offer-apply" disabled={blocker !== null} onClick={() => onApply(actionId)}>
              Apply · 2 hour interview
            </button>
            {blocker && <div className="offer-why">🔒 {blocker}</div>}
          </article>
        );
      })}
    </div>
  );
}

interface SheetProps extends ListProps {
  onClose: () => void;
}

/** Popup after reading the board, the newspaper or job sites. */
export function OffersSheet({ state, onApply, onClose }: SheetProps) {
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Job offers" onClick={onClose}>
      <section className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-kicker">Job offers · today only</div>
        {state.leads.length === 0 ? (
          <p className="sheet-text">
            Nothing new today. Try another way of searching, or come back tomorrow for fresh offers.
          </p>
        ) : (
          <>
            <p className="sheet-text">
              Apply today before 20:00. Missing something? Get it today and come back, or look again tomorrow.
            </p>
            <OfferList state={state} onApply={onApply} />
          </>
        )}
        <button className="mini-btn sheet-close" onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}

/** Work tab, while unemployed: how finding work works. */
export function JobGuide({ state }: { state: GameState }) {
  if (state.job) return null;
  return (
    <div className="job">
      <div className="job-title">How to get a job</div>
      <ol className="guide">
        <li>
          <strong>Find offers:</strong> the supermarket notice board (free, 1 offer), a newspaper ($2, 2 offers) or job
          sites on a phone (3 offers). Each once a day.
        </li>
        <li>
          <strong>Apply</strong> the same day, 8:00–20:00. Some jobs need things first, like an address or a license.
        </li>
        <li>
          <strong>Show up</strong> for your shifts Monday to Friday. Pay comes Friday night.
        </li>
      </ol>
      <div className="job-line">Need cash right now? Day labour pays $60 if you're at the pickup spot 6:00–9:00.</div>
    </div>
  );
}
