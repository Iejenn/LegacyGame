// The end of a life. With children, the story continues: pick an heir.

import { ageOn } from '../engine/age';
import { heirs, inheritanceSummary } from '../engine/legacy';
import { dynastyScore, refusesToInherit } from '../engine/dynasty';
import { LifeChart } from './LifePanels';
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
  // Children who barely knew you refuse to carry on (dynasty.ts).
  const estranged = state.people.filter((p) => p.role === 'child' && refusesToInherit(p));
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
        <ol className="lineage death-timeline">
          {reachedMilestones(state)
            .sort((a, b) => a.day - b.day)
            .map(({ milestone, day }) => (
              <li key={milestone.id}>
                <strong>Age {ageOn(state, day)}</strong> · {milestone.icon} {milestone.title}
              </li>
            ))}
        </ol>
      )}
      <LifeChart state={state} title="This life" />
      <p className="death-stats">
        Dynasty score {dynastyScore(state).toLocaleString()}
        {state.generation > 1 ? ` over ${state.generation} generations` : ''}
      </p>
      {estranged.length > 0 && (
        <p className="death-legacy">
          {estranged.map((c) => c.name).join(' and ')} {estranged.length > 1 ? "don't" : "doesn't"} come to the
          funeral. You were never really there for them, and they won't carry on your name.
        </p>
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
