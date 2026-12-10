// After skipping a week, month or year: one overview instead of a wall of log
// lines. A calendar page with your age, where the money went, and what happened.

import { useState } from 'react';
import { ageOn } from '../engine/age';
import { shortDate } from '../engine/calendar';
import type { GameState, SkipReport } from '../engine/types';
import { Sheet } from './HelpSheets';

const FLOW_LABELS: Record<string, { icon: string; label: string }> = {
  pay: { icon: '💼', label: 'Pay' },
  business: { icon: '🏪', label: 'Businesses and rentals' },
  interest: { icon: '📈', label: 'Savings and investments' },
  bills: { icon: '🧾', label: 'Rent, bills and loans' },
  living: { icon: '🏠', label: 'Living costs' },
  odd: { icon: '🪙', label: 'Odd jobs, gigs and begging' },
  daily: { icon: '🍽️', label: 'Food and daily life' },
  events: { icon: '🎲', label: 'Things that happened (below)' },
  savings: { icon: '🏦', label: 'Taken from your savings' },
  fun: { icon: '🎉', label: 'Going out and fun' },
  hobbies: { icon: '🎨', label: 'Hobbies and talents' },
  shopping: { icon: '🛍️', label: 'Shopping' },
  school: { icon: '🎓', label: 'School and courses' },
  staff: { icon: '🛎️', label: 'Household staff' },
  luxury: { icon: '🏡', label: 'Homes, cars and luxury' },
  kids: { icon: '👪', label: 'Kids and family' },
  pets: { icon: '🐾', label: 'Pets' },
  health: { icon: '🩺', label: 'Health and doctors' },
  people: { icon: '❤️', label: 'People in your life' },
  gifts: { icon: '🎂', label: 'Birthdays and gifts' },
  crime: { icon: '🕶️', label: 'Crime' },
  estate: { icon: '⚖️', label: 'Inheritance' },
  other: { icon: '✨', label: 'Everything else' },
};

const money = (n: number) => `${n < 0 ? '−' : '+'}$${Math.abs(n).toLocaleString()}`;
/** The biggest moments shown before "Everything that happened". */
const SHOWN = 5;

export function SkipSummary({ state, report, onClose }: { state: GameState; report: SkipReport; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const net = report.moneyTo - report.moneyFrom;
  // Biggest amounts first, in or out: that's what explains the total.
  const flows = [...report.flows].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const biggest = Math.max(1, ...flows.map((f) => Math.abs(f.amount)));
  // Older saves have only the plain list; newer ones are merged and ranked by impact.
  const moments = report.moments ?? report.highlights.map((text) => ({ text, money: 0, count: 1, warning: false }));
  const shown = all ? moments : moments.slice(0, SHOWN);
  const days = report.toDay - report.fromDay;
  const title = report.length === 'year' ? 'A year later' : report.length === 'month' ? 'A month later' : 'A week later';

  return (
    <Sheet
      label={title}
      onClose={onClose}
      footer={
        <button className="primary sheet-close" onClick={onClose}>
          Continue
        </button>
      }
    >
      <div className="calendar" aria-label={`Age ${ageOn(state, report.toDay)}`}>
        <div className="calendar-top">AGE</div>
        <div className="calendar-age">{ageOn(state, report.toDay)}</div>
        <div className="calendar-date">
          {shortDate(report.fromDay)} → {shortDate(report.toDay)} · {days} {days === 1 ? 'day' : 'days'}
        </div>
      </div>

      <div className="skip-card">
        <div className="skip-card-head">
          <span>YOUR MONEY</span>
          <strong className={net < 0 ? 'neg' : 'pos'}>{money(net)}</strong>
        </div>
        {flows.map((f) => {
          const meta = FLOW_LABELS[f.id] ?? { icon: '•', label: f.id };
          return (
            <div key={f.id} className="flow-row">
              <span aria-hidden>{meta.icon}</span>
              <span className="flow-label">{meta.label}</span>
              <span className="flow-bar">
                <span className={f.amount < 0 ? 'neg' : 'pos'} style={{ width: `${Math.max(4, (Math.abs(f.amount) / biggest) * 100)}%` }} />
              </span>
              <span className={`flow-amount ${f.amount < 0 ? 'neg' : ''}`}>{money(f.amount)}</span>
            </div>
          );
        })}
        <div className="skip-note">
          Now: ${report.moneyTo.toLocaleString()} cash. Week by week: Money app.
        </div>
      </div>

      {(moments.length > 0 || report.reason) && (
        <div className="skip-card">
          <div className="skip-card-head">
            <span>{all ? 'EVERYTHING THAT HAPPENED' : 'WHAT MATTERED MOST'}</span>
          </div>
          <ul className="skip-list">
            {shown.map((m) => (
              <li key={m.text} className={m.warning ? 'warn' : ''}>
                <span>
                  {m.text}
                  {m.count > 1 && <span className="skip-count"> ×{m.count}</span>}
                </span>
                {m.money !== 0 && <strong className={`skip-money ${m.money < 0 ? 'neg' : 'pos'}`}>{money(m.money)}</strong>}
              </li>
            ))}
          </ul>
          {moments.length > SHOWN && (
            <button className="link-btn" onClick={() => setAll(!all)}>
              {all ? '▴ Show less' : `▾ Everything that happened (${moments.length})`}
            </button>
          )}
          {report.reason && <div className="skip-paused">⏸ Stopped early: {report.reason}</div>}
        </div>
      )}
    </Sheet>
  );
}
