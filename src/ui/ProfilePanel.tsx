// The "You" tab: who you were before the streets, your traits and skills.

import { skillLevel } from '../engine/careers';
import { ageOn, birthdayLabel } from '../engine/age';
import { getBackground, getTrait } from '../engine/content';
import type { GameState } from '../engine/types';

export function ProfilePanel({ state }: { state: GameState }) {
  const background = getBackground(state.backgroundId);
  const skills = Object.keys(state.skills).sort((a, b) => state.skills[b] - state.skills[a]);

  return (
    <div className="profile">
      <div className="profile-block profile-id">
        <div>
          <div className="profile-label">Age</div>
          <div className="profile-big">{ageOn(state, state.day)}</div>
        </div>
        <div>
          <div className="profile-label">Birthday</div>
          <div className="profile-big">{birthdayLabel(state)}</div>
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
        {skills.length === 0 ? (
          <p className="profile-text">Nothing yet. Work builds skills.</p>
        ) : (
          <div className="owned">
            {skills.map((skill) => (
              <span key={skill} className="chip">
                {skill} {skillLevel(state, skill)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
