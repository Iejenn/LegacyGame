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
  other: { icon: '✨', label: 'Everything else' },
};

const money = (n: number) => `${n < 0 ? '−' : '+'}$${Math.abs(n).toLocaleString()}`;
const SHOWN = 4;

export function SkipSummary({ state, report, onClose }: { state: GameState; report: SkipReport; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const net = report.moneyTo - report.moneyFrom;
  const flows = [...report.flows].sort((a, b) => b.amount - a.amount);
  const biggest = Math.max(1, ...flows.map((f) => Math.abs(f.amount)));
  const highlights = all ? report.highlights : report.highlights.slice(-SHOWN);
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

      {(report.highlights.length > 0 || report.reason) && (
        <div className="skip-card">
          <ul className="skip-list">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
          {report.highlights.length > SHOWN && (
            <button className="link-btn" onClick={() => setAll(!all)}>
              {all ? '▴ Show less' : `▾ Everything that happened (${report.highlights.length})`}
            </button>
          )}
          {report.reason && <div className="skip-paused">⏸ Stopped early: {report.reason}</div>}
        </div>
      )}
    </Sheet>
  );
}
