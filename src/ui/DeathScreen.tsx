// The end of a life. With children, the story continues: pick an heir.

import { ageOn } from '../engine/age';
import { heirs, inheritanceSummary } from '../engine/legacy';
import { reachedMilestones } from '../engine/goals';
import { personAge } from '../engine/people';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onHeir: (childId: number) => void;
  onNewLife: () => void;
  onMenu: () => void;
}

export function DeathScreen({ state, onHeir, onNewLife, onMenu }: Props) {
  const children = heirs(state);
  const inherit = inheritanceSummary(state);

  return (
    <section className="death">
      <div className="death-kicker">
        The end{state.generation > 1 ? ` · generation ${state.generation}` : ''}
      </div>
      <h2>{state.name}</h2>
      <p>{state.causeOfDeath}</p>
      <p className="death-stats">
        Died at {ageOn(state, state.day)} · left ${state.money.toLocaleString()}
        {state.tags.includes('owns_house') ? ' and a house' : ''}
      </p>
      {/* A life in milestones: the summary of what this life added up to. */}
      {reachedMilestones(state).length > 0 && (
        <div className="owned death-milestones">
          {reachedMilestones(state).map(({ milestone, day }) => (
            <span key={milestone.id} className="chip">
              {milestone.icon} {milestone.title} · day {day - state.startDay + 1}
            </span>
          ))}
        </div>
      )}

      {children.length > 0 ? (
        <>
          <p className="death-legacy">
            Your legacy: ${inherit.money.toLocaleString()}
            {inherit.house ? ', the house' : ''}
            {inherit.car ? ', the car' : ''}
            {inherit.items.length ? `, ${inherit.items.length} belongings` : ''} and a bit of everything you learned.
            Who carries it on?
          </p>
          <div className="heirs">
            {children.map((c) => (
              <button key={c.id} className="primary" onClick={() => onHeir(c.id)}>
                Continue as {c.name} ({personAge(state, c)}) →
              </button>
            ))}
          </div>
          <button className="link-btn" onClick={onNewLife}>
            Or start a brand-new life here
          </button>
          <button className="link-btn" onClick={onMenu}>
            Back to the start screen
          </button>
        </>
      ) : (
        <>
          <p className="death-legacy">No children. The family line ends here.</p>
          <button className="primary" onClick={onNewLife}>
            Start a new life →
          </button>
          <button className="link-btn" onClick={onMenu}>
            Back to the start screen
          </button>
        </>
      )}
    </section>
  );
}
