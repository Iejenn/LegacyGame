// Top card: who you are, the clock, your cash and every need at a glance.

import type { GameState, NeedKey } from '../engine/types';
import { formatTime } from './format';

const NEEDS: { key: NeedKey; icon: string; label: string }[] = [
  { key: 'health', icon: '❤️', label: 'Health' },
  { key: 'food', icon: '🍞', label: 'Food' },
  { key: 'energy', icon: '⚡', label: 'Energy' },
  { key: 'hygiene', icon: '🧼', label: 'Hygiene' },
  { key: 'mood', icon: '🙂', label: 'Mood' },
];

// Same thresholds everywhere so colour always means the same thing.
function needLevel(value: number): 'ok' | 'low' | 'critical' {
  return value < 20 ? 'critical' : value < 50 ? 'low' : 'ok';
}

export function StatusBar({ state }: { state: GameState }) {
  return (
    <header className="hud">
      <div className="hud-top">
        <div className="who">
          <div className="avatar" aria-hidden>
            {state.name.charAt(0)}
          </div>
          <div>
            <div className="name">{state.name}</div>
            <div className="sub">
              {formatTime(state.day, state.hour)} · {state.tags.includes('has_address') ? 'Housed' : 'Homeless'}
            </div>
          </div>
        </div>
        <div className="cash">
          <span className="cash-label">Cash</span>
          <span className="cash-value">${state.money.toLocaleString()}</span>
        </div>
      </div>

      <div className="needs">
        {NEEDS.map(({ key, icon, label }) => {
          const value = state.needs[key];
          return (
            <div key={key} className={`need ${needLevel(value)}`}>
              <div className="need-row">
                <span className="need-label">
                  <span aria-hidden>{icon}</span> {label}
                </span>
                <span className="need-value">{value}</span>
              </div>
              <div className="bar">
                <div className="bar-fill" style={{ width: `${value}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {state.inventory.length > 0 && (
        <div className="inventory">
          {state.inventory.map((id) => (
            <span key={id} className="chip">
              {id.replaceAll('_', ' ')}
            </span>
          ))}
        </div>
      )}
    </header>
  );
}
