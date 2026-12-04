// The end of a life. With children, the story continues: pick an heir.

import { ageOn } from '../engine/age';
import { heirs, inheritanceSummary } from '../engine/legacy';
import { dynastyScore, refusesToInherit, rememberedAs, shareText } from '../engine/dynasty';
import { useState } from 'react';
import { LifeChart } from './LifePanels';
import { reachedMilestones } from '../engine/goals';
import { personAge } from '../engine/people';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onHeir: (childId: number, playChildhood?: boolean) => void;
  onNewLife: () => void;
  onMenu: () => void;
}

export function DeathScreen({ state, onHeir, onNewLife, onMenu }: Props) {
  const children = heirs(state);
  // Share: the phone's share sheet if there is one, otherwise copy the text.
  const [copied, setCopied] = useState(false);
  const share = async (text: string) => {
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // Cancelled by the user: nothing to do.
    }
  };
  // Children who barely knew you refuse to carry on (dynasty.ts).
  const estranged = state.people.filter((p) => p.role === 'child' && refusesToInherit(p));
  const inherit = inheritanceSummary(state);

  return (
    <section className="death">
      <div className="death-kicker">
        The end{state.generation > 1 ? ` · generation ${state.generation}` : ''}
      </div>
      <h2>{state.name}</h2>
      <p className="remembered">Remembered as “{rememberedAs(state)}”</p>
      <p>{state.causeOfDeath}</p>
      <button className="mini-btn share-btn" onClick={() => share(shareText(state))}>
        {copied ? '✓ Copied' : '↗ Share this life'}
      </button>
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
            {inherit.heldBy ? (
              <>
                {inherit.heldBy.name.split(' ')[0]} inherits first: the money{inherit.heldHouse ? ' and the house' : ''}. Your
                children get their share (about ${inherit.heldMoney.toLocaleString()} each before tax) when{' '}
                {inherit.heldBy.name.split(' ')[0]} passes away too.
                {inherit.trust ? ` Right away: $${inherit.trust.toLocaleString()} each from the trust fund.` : ''}
                {inherit.car ? ' The car' : ''}
                {inherit.items.length ? `${inherit.car ? ' and' : ''} ${inherit.items.length} belongings` : ''}
                {inherit.car || inherit.items.length ? ' go to your heir now.' : ''}
              </>
            ) : (
              <>
                Your legacy{inherit.kids > 1 ? `, split between your ${inherit.kids} children` : ''}: ${inherit.money.toLocaleString()}
                {inherit.kids > 1 ? ' each' : ''}
                {inherit.tax ? ` (after $${inherit.tax.toLocaleString()} inheritance tax${inherit.kids > 1 ? ' each' : ''})` : ''}
                {inherit.trust ? ` plus $${inherit.trust.toLocaleString()} from the trust fund` : ''}
                {inherit.house ? ', the house' : ''}
                {inherit.car ? ', the car' : ''}
                {inherit.items.length ? `, ${inherit.items.length} belongings` : ''} and your strongest talent, which runs in the family.
              </>
            )}{' '}
            Who carries it on?
          </p>
          <div className="heirs">
            {children.map((c) =>
              personAge(state, c) < 18 ? (
                <div key={c.id} className="heir-young">
                  <button className="primary" onClick={() => onHeir(c.id, true)}>
                    Play {c.name}'s childhood ({personAge(state, c)}) →
                  </button>
                  <button className="mini-btn" onClick={() => onHeir(c.id)}>
                    Skip to 18
                  </button>
                </div>
              ) : (
                <button key={c.id} className="primary" onClick={() => onHeir(c.id)}>
                  Continue as {c.name} ({personAge(state, c)}) →
                </button>
              ),
            )}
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
