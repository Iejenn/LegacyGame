// Top of the Talent tab: your creative skills and how well known you are.

import { skillLevel } from '../engine/careers';
import { TALENTS } from '../engine/content';
import { fame, talentStarted } from '../engine/talents';
import type { GameState } from '../engine/types';

export function TalentPanel({ state }: { state: GameState }) {
  const started = TALENTS.filter((t) => talentStarted(state, t));
  return (
    <div className="job">
      {started.length === 0 ? (
        <div className="job-line">
          Anyone can get good at something. Your voice is free; a $3 notebook, drumsticks, paints or a guitar from
          the Shop open other talents. Practise to get better, perform to get known.
        </div>
      ) : (
        started.map((t) => (
          <div key={t.id} className="job-perf">
            <span>
              {t.icon} {t.name} {skillLevel(state, t.skill)}
            </span>
            <div className="bar">
              <div className="bar-fill" style={{ width: `${Math.min(100, fame(state, t))}%` }} />
            </div>
            <strong>{fame(state, t)}</strong>
          </div>
        ))
      )}
      {started.length > 0 && <div className="job-line">Bars show fame. Better skill and more fame mean better pay.</div>}
    </div>
  );
}
