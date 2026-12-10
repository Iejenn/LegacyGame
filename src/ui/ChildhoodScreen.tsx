// The years before 18: pick how to spend each year, answer one moment, grow up.

import { answerMoment, canMoveOut, childhoodEnd, finishChildhood, focusesFor, liveYear, moveOut, MOMENTS, nextYear } from '../engine/childhood';
import type { GameState } from '../engine/types';

export function ChildhoodScreen({ state, onChange }: { state: GameState; onChange: (s: GameState) => void }) {
  const c = state.childhood!;
  const moment = c.moment ? MOMENTS.find((m) => m.id === c.moment) : undefined;
  const livedThisYear = c.story.some((l) => l.includes(`Age ${c.age}:`));
  const first = state.name.split(' ')[0];
  // New lives fill the bar by 18; after that every year at home is a choice.
  const barEnd = c.fresh ? 18 : state.startAge;

  return (
    <section className="childhood">
      <div className="death-kicker">Growing up</div>
      <h2>
        {first}, age {c.age}
      </h2>
      {c.story.length === 0 && (
        <p className="profile-text">
          Every year: choose how you spend it, and answer one moment. Your childhood decides your skills, your family
          ties and what you start your adult life with.
        </p>
      )}
      <div className="child-age-bar" aria-hidden>
        <span style={{ width: `${Math.min(100, (c.age / barEnd) * 100)}%` }} />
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
      ) : livedThisYear && canMoveOut(state) ? (
        // 18: adult life starts, still at home with your parents (moving out comes later, in the Home app).
        <div className="choice-options">
          <p className="profile-text">You're {c.age}. You get your phone and all its apps: your adult life starts now.</p>
          <button className="primary" onClick={() => onChange(moveOut(state))}>
            Start your adult life →
          </button>
        </div>
      ) : livedThisYear ? (
        <button className="primary" onClick={() => onChange(nextYear(state))}>
          {c.age + 1 >= childhoodEnd(state) ? `Turn ${childhoodEnd(state)} →` : `Next birthday (${c.age + 1}) →`}
        </button>
      ) : (
        <>
          <p className="profile-text">How do you spend this year?</p>
          <div className="focus-grid">
            {focusesFor(c.age).map((f) => (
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

      {/* At 18+ the move-out button already does what skip would. */}
      {!canMoveOut(state) && (
        <button className="link-btn" onClick={() => onChange(finishChildhood(state, true))}>
          {c.fresh ? 'Skip to 18' : `Skip to ${state.startAge}`}
        </button>
      )}
    </section>
  );
}
