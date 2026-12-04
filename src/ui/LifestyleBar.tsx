// Slim 3-way switch for how much of your pay goes to enjoying life.

import { LIFESTYLES, lifestyleOf } from '../engine/economy';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onChange: (id: number) => void;
}

export function LifestyleBar({ state, onChange }: Props) {
  const current = lifestyleOf(state);
  return (
    <div className="lifestyle" title={current.hint}>
      <div className="lifestyle-head">
        <span>Lifestyle</span>
      </div>
      <div className="segmented" role="radiogroup" aria-label="Lifestyle">
        {LIFESTYLES.map((l) => (
          <button
            key={l.id}
            role="radio"
            aria-checked={current.id === l.id}
            className={current.id === l.id ? 'on' : ''}
            onClick={() => onChange(l.id)}
          >
            <span className="seg-icon" aria-hidden>
              {l.icon}
            </span>{' '}
            {l.name === 'Comfortable' ? 'Comfy' : l.name}
          </button>
        ))}
      </div>
    </div>
  );
}
