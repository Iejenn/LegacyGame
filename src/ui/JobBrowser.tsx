// The Jobs app: every career grouped by sector (like the job apps on a real
// phone). You see straight away where you'd be hired, what's missing, and what
// it pays per year, and you apply right from the list.

import { useState } from 'react';
import {
  APPLICATIONS_PER_WEEK,
  applicationsLeft,
  applyBlocker,
  hireBlocker,
  hireChecklist,
  interviewChance,
  yearlyPay,
} from '../engine/careers';
import { CAREERS } from '../engine/content';
import type { ActionCategory } from '../engine/actions';
import type { CareerDef, GameState } from '../engine/types';

interface Sector {
  id: string;
  icon: string;
  name: string;
  /** Tile colour for the sector icon. */
  color: string;
  careers: string[];
}

/** Which careers sit in which sector. A career not listed lands in "Other". */
export const SECTORS: Sector[] = [
  { id: 'service', icon: '🛎️', name: 'Service & shops', color: '#2f8fd6', careers: ['retail', 'hotel', 'gym', 'salon'] },
  { id: 'food', icon: '🍽️', name: 'Food & hospitality', color: '#e0763a', careers: ['diner', 'kitchen'] },
  { id: 'trades', icon: '🔨', name: 'Trades & building', color: '#c99a2e', careers: ['trades', 'mechanic', 'warehouse'] },
  { id: 'driving', icon: '🚚', name: 'Driving & logistics', color: '#5b6bd6', careers: ['courier', 'trucking'] },
  { id: 'care', icon: '❤️', name: 'Care & health', color: '#d6457a', careers: ['care', 'hospital'] },
  { id: 'safety', icon: '🛡️', name: 'Safety & law', color: '#3d8f6a', careers: ['security', 'police', 'fire', 'law'] },
  { id: 'office', icon: '💼', name: 'Office & money', color: '#7a5bd6', careers: ['office', 'bank', 'realestate'] },
  { id: 'tech', icon: '💻', name: 'Tech', color: '#1aa3a3', careers: ['it', 'software'] },
  { id: 'learning', icon: '📚', name: 'Teaching & media', color: '#b0603a', careers: ['teaching', 'news'] },
  { id: 'dream', icon: '🌟', name: 'Dream careers', color: '#c9a227', careers: ['sports', 'band', 'politics'] },
];

const careersIn = (sector: Sector) => sector.careers.map((id) => CAREERS.find((c) => c.id === id)).filter((c): c is CareerDef => !!c);
const money = (n: number) => `$${n.toLocaleString()}`;

export function JobBrowser({ state, onApply, onGo }: { state: GameState; onApply: (id: string) => void; onGo: (tab: ActionCategory) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [onlyPossible, setOnlyPossible] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const qualifies = (c: CareerDef) => !hireBlocker(state, c);
  const possible = CAREERS.filter(qualifies).length;
  const left = applicationsLeft(state);
  const sector = SECTORS.find((s) => s.id === open);

  return (
    <div className="jobs-app">
      <div className="jobs-head">
        <span className="jobs-kicker">{sector ? sector.name : 'All sectors'}</span>
        <span className="jobs-count">
          ✉️ {left} of {APPLICATIONS_PER_WEEK} applications left this week
        </span>
      </div>
      <div className="jobs-chips">
        <button className={`chip-btn ${!onlyPossible ? 'on' : ''}`} onClick={() => setOnlyPossible(false)}>
          All ({CAREERS.length})
        </button>
        <button className={`chip-btn ${onlyPossible ? 'on' : ''}`} onClick={() => setOnlyPossible(true)}>
          Possible now ({possible})
        </button>
      </div>

      {!sector ? (
        <div className="sector-grid">
          {SECTORS.map((s) => {
            const list = careersIn(s);
            const ok = list.filter(qualifies).length;
            if (onlyPossible && ok === 0) return null;
            const top = Math.max(...list.map((c) => yearlyPay(c.levels[c.levels.length - 1].payPerShift)));
            const mine = list.some((c) => c.id === state.job?.careerId);
            return (
              <button key={s.id} className="sector-card" onClick={() => setOpen(s.id)}>
                <span className="app-tile small" style={{ background: s.color }} aria-hidden>
                  {s.icon}
                </span>
                {mine && <span className="sector-mine" title="Your job is here">💼</span>}
                <strong>{s.name}</strong>
                <span className={ok > 0 ? 'ok' : 'muted'}>
                  {ok} of {list.length} possible
                </span>
                <span className="muted">up to {money(top)} a year</span>
              </button>
            );
          })}
          <button className="sector-card under" onClick={() => onGo('street')}>
            <span className="app-tile small" style={{ background: '#444' }} aria-hidden>
              🤫
            </span>
            <strong>Under the table</strong>
            <span className="muted">Day labour on the Street, or the Crime app</span>
          </button>
        </div>
      ) : (
        <>
          <button className="link-btn jobs-back" onClick={() => setOpen(null)}>
            ‹ All sectors
          </button>
          <div className="sector-chips">
            {SECTORS.map((s) => {
              const list = careersIn(s);
              return (
                <button key={s.id} className={`chip-btn ${s.id === open ? 'on' : ''}`} onClick={() => setOpen(s.id)}>
                  {s.icon} {s.name.split(' ')[0]} {list.filter(qualifies).length}/{list.length}
                </button>
              );
            })}
          </div>
          <div className="job-list">
            {careersIn(sector)
              .filter((c) => !onlyPossible || qualifies(c))
              .map((c) => {
                const blocker = hireBlocker(state, c);
                const mine = state.job?.careerId === c.id;
                const isOpen = expanded === c.id;
                const why = applyBlocker(state, c);
                const top = c.levels[c.levels.length - 1];
                return (
                  <div key={c.id} className={`job-row ${isOpen ? 'open' : ''}`}>
                    <button className="job-row-head" onClick={() => setExpanded(isOpen ? null : c.id)} aria-expanded={isOpen}>
                      <span className="job-icon" aria-hidden>
                        {c.icon}
                      </span>
                      <span className="job-main">
                        <strong>
                          {c.levels[0].title} · {c.employer}
                        </strong>
                        <span className={mine ? 'ok' : blocker ? 'muted' : 'ok'}>
                          {mine ? '💼 Your job' : blocker ? `Needs: ${blocker.replace(/^they (need|want) /, '')}` : 'You qualify'}
                        </span>
                      </span>
                      <span className="job-pay">
                        <strong>{money(yearlyPay(c.levels[0].payPerShift))}</strong>
                        <small>a year</small>
                      </span>
                      <span className="job-chev" aria-hidden>
                        {isOpen ? '▴' : '▾'}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="job-detail">
                        <div className="job-checks">
                          {hireChecklist(state, c).map((item) => (
                            <span key={item.label} className={`chip ${item.ok ? 'chip-ok' : 'chip-miss'}`}>
                              {item.ok ? '✓' : '✗'} {item.label}
                            </span>
                          ))}
                        </div>
                        <p className="muted">
                          Shifts {c.shift.onTimeBy}:00, Monday to Friday · {money(c.levels[0].payPerShift)} a shift. At the top: {top.title},{' '}
                          {money(yearlyPay(top.payPerShift))} a year.
                        </p>
                        {!mine && (
                          <button className="primary" disabled={!!why} onClick={() => onApply(`apply_${c.id}`)}>
                            {why ?? `Apply · ${Math.round(interviewChance(state, c.id) * 100)}% chance · 2 hours`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
}
