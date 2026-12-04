// The years before 18: pick how to spend each year, answer one moment, grow up.

import { answerMoment, FOCUSES, finishChildhood, liveYear, MOMENTS, nextYear } from '../engine/childhood';
import type { GameState } from '../engine/types';

export function ChildhoodScreen({ state, onChange }: { state: GameState; onChange: (s: GameState) => void }) {
  const c = state.childhood!;
  const moment = c.moment ? MOMENTS.find((m) => m.id === c.moment) : undefined;
  const livedThisYear = c.story.some((l) => l.includes(`Age ${c.age}:`));
  const first = state.name.split(' ')[0];

  return (
    <section className="childhood">
      <div className="death-kicker">Growing up</div>
      <h2>
        {first}, age {c.age}
      </h2>
      {c.story.length === 0 && (
        <p className="profile-text">
          Every year: choose how you spend it, and answer one moment. Your childhood decides your skills, your family
          ties and what you leave home with.
        </p>
      )}
      <div className="child-age-bar" aria-hidden>
        <span style={{ width: `${(c.age / state.startAge) * 100}%` }} />
      </div>

      {moment ? (
        <div className="choice-card">
          <p className="choice-text">{moment.text}</p>
          <div className="choice-options">
            {moment.options.map((o, i) => (
              <button key={o.label} className="choice-option" onClick={() => onChange(answerMoment(state, i))}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ) : livedThisYear ? (
        <button className="primary" onClick={() => onChange(nextYear(state))}>
          {c.age + 1 >= state.startAge ? `Turn ${state.startAge}: on your own →` : `Next birthday (${c.age + 1}) →`}
        </button>
      ) : (
        <>
          <p className="profile-text">How do you spend this year?</p>
          <div className="focus-grid">
            {FOCUSES.filter((f) => c.age >= f.minAge).map((f) => (
              <button key={f.id} className="goal" onClick={() => onChange(liveYear(state, f.id))}>
                <span className="goal-icon" aria-hidden>
                  {f.icon}
                </span>
                <span className="goal-body">
                  <strong>{f.label}</strong>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {c.story.length > 0 && (
        <ul className="lineage child-story">
          {[...c.story].reverse().slice(0, 8).map((line, i) => (
            <li key={i}>{line.split('|')[1]}</li>
          ))}
        </ul>
      )}

      <button className="link-btn" onClick={() => onChange(finishChildhood(state, true))}>
        Skip to {state.startAge}
      </button>
    </section>
  );
}
