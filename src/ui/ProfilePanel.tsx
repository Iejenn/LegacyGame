// The "You" tab: who you were before the streets, your traits and skills.

import { ageOn, birthdayLabel } from '../engine/age';
import { useState } from 'react';
import { getBackground, getCareer, getTrait, TALENTS } from '../engine/content';
import { SKILL_INFO, skillProgress } from '../engine/skills';
import type { GameState } from '../engine/types';

/** Does this skill keep growing while you skip time? (autopilot.ts) */
function whileSkipping(state: GameState, skill: string): string {
  const career = state.job ? getCareer(state.job.careerId) : undefined;
  const fromJob = { ...career?.skillsPerShift, ...career?.skillsFromLevel?.skills };
  if (skill in fromJob) return '✅ Grows while skipping: your job trains it every shift.';
  if (TALENTS.some((t) => t.skill === skill)) return '✅ Grows while skipping, if it\'s your strongest talent: the routine practises it once a day in the afternoon or evening.';
  return '⏸ Doesn\'t grow while skipping. Train it yourself.';
}

export function ProfilePanel({ state }: { state: GameState }) {
  const background = getBackground(state.backgroundId);
  // Tap a skill to see how to train it.
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  // Skills you've started, strongest first; the rest are listed with how to learn them.
  const started = Object.keys(state.skills)
    .filter((k) => state.skills[k] > 0)
    .sort((a, b) => state.skills[b] - state.skills[a]);
  const others = Object.keys(SKILL_INFO).filter((k) => !started.includes(k));

  return (
    <div className="profile">
      <div className="profile-block profile-id">
        <div>
          <div className="profile-label">Age{state.gender ? ` · ${state.gender === 'nonbinary' ? 'non-binary' : state.gender}` : ''}</div>
          <div className="profile-big">{ageOn(state, state.day)}</div>
        </div>
        <div>
          <div className="profile-label">Birthday</div>
          <div className="profile-big">{birthdayLabel(state)}</div>
        </div>
        <div>
          <div className="profile-label">Looks</div>
          <div className="profile-big">{state.counters.looks ?? 50}</div>
        </div>
        <div>
          <div className="profile-label">{state.generation > 1 ? 'Generation' : 'On your own'}</div>
          <div className="profile-big">
            {state.generation > 1
              ? state.generation
              : `${state.day} ${state.day === 1 ? 'day' : 'days'}`}
          </div>
        </div>
      </div>
      {background && (
        <div className="profile-block">
          <div className="profile-label">Background</div>
          <div className="profile-title">{background.name}</div>
          <p className="profile-text">{background.intro}</p>
        </div>
      )}

      <div className="profile-block">
        <div className="profile-label">Traits</div>
        {state.traitIds.map((id) => {
          const trait = getTrait(id);
          if (!trait) return null;
          return (
            <div key={id} className="trait">
              <span className="trait-icon" aria-hidden>
                {trait.icon}
              </span>
              <div>
                <div className="trait-name">{trait.name}</div>
                <div className="trait-desc">{trait.description}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="profile-block">
        <div className="profile-label">Skills</div>
        {started.length === 0 && <p className="profile-text">Nothing yet. Work, study and practice build skills. Tap a skill to see how to train it.</p>}
        {started.map((id) => {
          const p = skillProgress(state, id);
          const info = SKILL_INFO[id];
          return (
            <button
              key={id}
              className="skill-row skill-btn"
              aria-expanded={openSkill === id}
              onClick={() => setOpenSkill(openSkill === id ? null : id)}
            >
              <span className="skill-top">
                <span>
                  {info?.icon} {info?.name ?? id} <strong>{p.level}</strong>
                </span>
                <small>
                  {p.pct}% to {p.level + 1} {openSkill === id ? '▴' : '▾'}
                </small>
              </span>
              <span className="bar">
                <span className="bar-fill" style={{ width: `${p.pct}%` }} />
              </span>
              {info && openSkill === id && (
                <span className="skill-how">
                  <strong>How to train:</strong> {info.how}.
                  <br />
                  {whileSkipping(state, id)}
                </span>
              )}
            </button>
          );
        })}
        {others.length > 0 && (
          <details className="skill-more">
            <summary>Other skills you can learn ({others.length})</summary>
            {others.map((id) => (
              <div key={id} className="skill-how">
                {SKILL_INFO[id].icon} <strong>{SKILL_INFO[id].name}:</strong> {SKILL_INFO[id].how}
              </div>
            ))}
          </details>
        )}
      </div>
    </div>
  );
}
