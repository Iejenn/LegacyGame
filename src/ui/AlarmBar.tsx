// Alarm clock: wake at a set hour instead of after a full 8 hours of sleep.
// Handy after an evening shift if you still want to catch day labour at 6:00.

import { ALARM_HOURS, alarmOf } from '../engine/housing';
import type { GameState } from '../engine/types';

export function AlarmBar({ state, onChange }: { state: GameState; onChange: (hour: number | null) => void }) {
  const current = alarmOf(state);
  const options: (number | null)[] = [null, ...ALARM_HOURS];
  return (
    <div className="lifestyle">
      <div className="lifestyle-head">
        <span>⏰ Alarm</span>
        <small>{current === null ? 'Off · you sleep 8 hours' : `Wake at ${current}:00 · shorter sleep, less energy`}</small>
      </div>
      <div className="segmented seg4" role="radiogroup" aria-label="Alarm">
        {options.map((h) => (
          <button
            key={String(h)}
            role="radio"
            aria-checked={current === h}
            className={current === h ? 'on' : ''}
            onClick={() => onChange(h)}
          >
            {h === null ? 'Off' : `${h}:00`}
          </button>
        ))}
      </div>
    </div>
  );
}
