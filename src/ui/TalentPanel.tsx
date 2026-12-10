// Top of the Talent app: your creative skills, how close you are to the next
// level, how well known you are, and which one you focus on while skipping.

import { TALENTS } from '../engine/content';
import { skillProgress } from '../engine/skills';
import { fame, focusTalent, setFocus, talentStarted } from '../engine/talents';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  /** Change the focus without passing time. */
  onChange?: (next: (s: GameState) => GameState) => void;
}

export function TalentPanel({ state, onChange }: Props) {
  const started = TALENTS.filter((t) => talentStarted(state, t));
  const focus = focusTalent(state);
  return (
    <div className="job">
      {started.length === 0 ? (
        <div className="job-line">
          Anyone can get good at something. Your voice is free; a $3 notebook, drumsticks, paints or a guitar from
          the Shop open other talents. Practise to get better, perform to get known.
        </div>
      ) : (
        started.map((t) => {
          const p = skillProgress(state, t.skill);
          const on = focus?.id === t.id;
          return (
            <div key={t.id} className="talent-row">
              <button
                className={`talent-focus ${on ? 'on' : ''}`}
                aria-label={on ? `Stop focusing on ${t.name}` : `Focus on ${t.name}`}
                title={on ? 'Your focus: practised twice a day when you skip' : 'Focus on this while skipping'}
                disabled={!onChange}
                onClick={() => onChange?.((s) => setFocus(s, on ? null : t.id))}
              >
                {on ? '⭐' : '☆'}
              </button>
              <span className="talent-name">
                {t.icon} {t.name} <strong>{p.level}</strong>
              </span>
              {/* The bar is progress to the next level; fame is the number on the right. */}
              <div className="bar" title={`${p.pct}% to level ${p.level + 1}`}>
                <div className="bar-fill" style={{ width: `${p.pct}%` }} />
              </div>
              <small className="talent-fame">⭐ fame {fame(state, t)}</small>
            </div>
          );
        })
      )}
      {started.length > 0 && (
        <div className="job-line">
          Bars: progress to the next level. Tap ☆ to focus on a talent: skipping time practises it twice a day.
          {focus ? ` Focus: ${focus.icon} ${focus.name}.` : ''}
        </div>
      )}
    </div>
  );
}
