// Next day / week / month. The routine plays for you and pauses when
// something needs your attention (see engine/autopilot.ts).

import type { SkipLength } from '../engine/autopilot';

const OPTIONS: { length: SkipLength; label: string }[] = [
  { length: 'day', label: 'Day' },
  { length: 'week', label: 'Week' },
  { length: 'month', label: 'Month' },
];

export function SkipBar({ onSkip }: { onSkip: (length: SkipLength) => void }) {
  return (
    <div className="skip">
      <div className="skip-buttons">
        {OPTIONS.map((o) => (
          <button key={o.length} className="skip-btn" onClick={() => onSkip(o.length)} aria-label={`Skip a ${o.length}`}>
            {o.label} <span aria-hidden>→</span>
          </button>
        ))}
      </div>
      <p className="skip-hint">
        Skip ahead. Your routine works, eats and sleeps, but won't look for jobs, shop or take chances.
      </p>
    </div>
  );
}
