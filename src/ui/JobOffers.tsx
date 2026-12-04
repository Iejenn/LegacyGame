// Job offers: a popup right after you search (showing only what that search
// found), and compact rows in the Work tab for the rest of the day.

import { useEffect } from 'react';
import { getAction } from '../engine/actions';
import { hireChecklist, interviewChance, interviewTips } from '../engine/careers';
import { getCareer } from '../engine/content';
import { payFor } from '../engine/economy';
import type { GameState, Lead } from '../engine/types';

interface ListProps {
  state: GameState;
  leads: Lead[];
  onApply: (actionId: string) => void;
}

/** Full offer cards with the requirements checklist (used in the popup). */
function OfferCards({ state, leads, onApply }: ListProps) {
  return (
    <div className="offers">
      {leads.map((lead) => {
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
                ${payFor(level.payPerShift, state.day, state)}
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
            {blocker === null && <Odds state={state} careerId={lead.careerId} />}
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

/** Interview odds and what would raise them. */
function Odds({ state, careerId }: { state: GameState; careerId: string }) {
  const pct = Math.round(interviewChance(state, careerId) * 100);
  const referral = state.leads.some((l) => l.careerId === careerId && l.source === 'referral') || state.tags.includes('has_referral');
  const tips = interviewTips(state);
  return (
    <div className="offer-odds">
      Interview odds: <strong>{pct}%</strong>
      {referral && <span> · someone put in a word for you</span>}
      {tips.length > 0 && <span> · to improve: {tips.join(', ')}</span>}
    </div>
  );
}

/** One line per offer (Work tab): job, pay, what's missing, apply. */
export function OfferRows({ state, leads, onApply }: ListProps) {
  return (
    <div className="offer-rows">
      {leads.map((lead) => {
        const career = getCareer(lead.careerId);
        if (!career) return null;
        const missing = hireChecklist(state, career).filter((c) => !c.ok);
        const actionId = `apply_${career.id}`;
        const blocker = getAction(actionId)?.unavailableReason(state) ?? null;
        return (
          <div key={lead.careerId} className="offer-row">
            <span className="offer-icon" aria-hidden>
              {career.icon}
            </span>
            <div className="offer-row-main">
              <div className="offer-row-title">
                {career.levels[0].title} <span>${payFor(career.levels[0].payPerShift, state.day)}/shift</span>
              </div>
              <div className={missing.length ? 'offer-row-sub missing' : 'offer-row-sub'}>
                {missing.length
                  ? `Missing: ${missing.map((m) => m.label).join(', ')}`
                  : (blocker ?? `Interview odds ${Math.round(interviewChance(state, lead.careerId) * 100)}%`)}
              </div>
            </div>
            <button className="mini-btn offer-row-btn" disabled={blocker !== null} onClick={() => onApply(actionId)}>
              Apply
            </button>
          </div>
        );
      })}
    </div>
  );
}

interface SheetProps {
  state: GameState;
  /** Only show offers found by this search (board, newspaper or phone). */
  source: string;
  onApply: (actionId: string) => void;
  onClose: () => void;
}

const SOURCE_TITLE: Record<string, string> = {
  board: 'Notice board',
  newspaper: 'Newspaper',
  phone: 'Job sites',
};

/** Popup after reading the board, the newspaper or job sites. */
export function OffersSheet({ state, source, onApply, onClose }: SheetProps) {
  const leads = state.leads.filter((l) => l.source === source);

  // Lock the page behind the popup so only the popup scrolls.
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Job offers" onClick={onClose}>
      <section className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-kicker">
          {SOURCE_TITLE[source] ?? 'Job offers'} · today only
        </div>
        {leads.length === 0 ? (
          <p className="sheet-text">Nothing new here today. Try another way of searching, or come back tomorrow.</p>
        ) : (
          <>
            <p className="sheet-text">Apply today before 20:00, or look again tomorrow.</p>
            <OfferCards state={state} leads={leads} onApply={onApply} />
          </>
        )}
        <button className="mini-btn sheet-close" onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}

/** Work tab, while unemployed with no offers yet: a short how-to. */
export function JobGuide({ state }: { state: GameState }) {
  if (state.job || state.leads.length > 0) return null;
  return (
    <div className="job-note">
      <strong>No job yet.</strong> Check the notice board (free) or a newspaper ($2) below, then apply the same day
      between 8:00 and 20:00.
    </div>
  );
}
