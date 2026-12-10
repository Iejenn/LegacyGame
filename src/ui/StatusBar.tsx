// Top card: who you are, the clock, your cash and every need at a glance.

import { useEffect, useRef } from 'react';
import type { GameState, NeedKey } from '../engine/types';
import { currentWorldEvent } from '../engine/world';
import { formatTime } from './format';
import { Face } from './Face';
import { playerLook } from '../engine/looks';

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

// Compact on purpose: one line for identity + cash, one line for all needs,
// so the screen stays free for the story and actions (and future stats).
export function StatusBar({ state, onMenu, onOpenMenu }: { state: GameState; onMenu: () => void; onOpenMenu: () => void }) {
  const world = currentWorldEvent(state);
  // Publish the header's real height as --hud-h, so the side menu can lock
  // exactly underneath it on every phone (fonts and widths vary).
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => document.documentElement.style.setProperty('--hud-h', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <header className="hud" ref={ref}>
      <div className="hud-top">
        {/* Tapping your avatar goes back to the start screen (saves first). */}
        <button className="avatar avatar-btn" onClick={onMenu} aria-label="Back to the start screen" title="Menu">
          {/* Your face: you look like your family (engine/looks.ts). */}
          <Face look={playerLook(state)} size={34} bg="#3a3350" />
        </button>
        <div className="who">
          <div className="name">{state.name}</div>
          <div className="sub">
            {formatTime(state.day, state.hour)} · {state.tags.includes('has_address') ? 'Housed' : 'Homeless'}
            {state.job ? ' · Employed' : ''}
            {world && (
              <span className="world-chip" title={world.start}>
                {' '}
                · {world.icon} {world.name}
              </span>
            )}
          </div>
        </div>
        <div className="cash-value">${state.money.toLocaleString()}</div>
        {/* ☰ Menu: back to your lives, achievements, hall of fame, settings. */}
        <button className="menu-btn" onClick={onOpenMenu} aria-label="Menu" title="Menu">
          ☰
        </button>
      </div>

      <div className="needs">
        {NEEDS.map(({ key, icon, label }) => {
          const value = state.needs[key];
          return (
            <div key={key} className={`need ${needLevel(value)}`} title={`${label}: ${value}`}>
              <div className="need-row">
                <span className="need-icon" aria-hidden>
                  {icon}
                </span>
                <span className="need-label">{label}</span>
                <span className="need-value">{value}</span>
              </div>
              <div className="bar">
                <div className="bar-fill" style={{ width: `${value}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </header>
  );
}
