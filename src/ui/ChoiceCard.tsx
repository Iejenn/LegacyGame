// Shown instead of the action menu when a choice event is waiting.
// Locked options stay visible with the reason, like everywhere else.

import { getStorylet } from '../engine/content';
import { choiceBlocker, fillNames } from '../engine/tick';
import type { GameState } from '../engine/types';
import { eventPerson } from '../engine/wazzapp';

interface Props {
  state: GameState;
  onChoose: (index: number) => void;
}

export function ChoiceCard({ state, onChoose }: Props) {
  const storylet = state.pendingChoice ? getStorylet(state.pendingChoice) : undefined;
  if (!storylet?.choices) return null;
  // About someone you know? Then it reads like their Wazzapp message.
  const who = eventPerson(state, storylet.text);

  return (
    <section className={`choice ${who ? 'choice-chat' : ''}`}>
      <div className="choice-kicker">{who ? `💬 Wazzapp · ${who.name}` : 'What do you do?'}</div>
      <p className="choice-text">{fillNames(state, storylet.text)}</p>
      <div className="choice-options">
        {storylet.choices.map((choice, i) => {
          const blocker = choiceBlocker(state, choice);
          return (
            <button key={i} className="choice-option" disabled={blocker !== null} onClick={() => onChoose(i)}>
              <span>{fillNames(state, choice.label)}</span>
              {blocker ? (
                <small>🔒 {blocker}</small>
              ) : (
                choice.chance !== undefined && <small>Risky</small>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
