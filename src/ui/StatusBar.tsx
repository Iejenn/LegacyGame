// Shows the clock, money and all needs at a glance.

import type { GameState, NeedKey } from '../engine/types';
import { formatTime } from './format';

const NEED_LABELS: Record<NeedKey, string> = {
  food: 'Food',
  energy: 'Energy',
  hygiene: 'Hygiene',
  health: 'Health',
  mood: 'Mood',
};

export function StatusBar({ state }: { state: GameState }) {
  return (
    <div className="status">
      <div className="status-top">
        <span>{formatTime(state.day, state.hour)}</span>
        <span className="money">${state.money}</span>
      </div>
      <div className="needs">
        {(Object.keys(NEED_LABELS) as NeedKey[]).map((key) => {
          const value = state.needs[key];
          const level = value < 20 ? 'critical' : value < 50 ? 'low' : 'ok';
          return (
            <div key={key} className="need">
              <span className="need-label">{NEED_LABELS[key]}</span>
              <div className="bar">
                <div className={`bar-fill ${level}`} style={{ width: `${value}%` }} />
              </div>
              <span className="need-value">{value}</span>
            </div>
          );
        })}
      </div>
      {state.inventory.length > 0 && (
        <div className="inventory">Carrying: {state.inventory.join(', ').replaceAll('_', ' ')}</div>
      )}
    </div>
  );
}
