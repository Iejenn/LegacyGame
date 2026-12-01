// Every action as a button. Unavailable actions stay visible with the
// reason, so players learn the rules (design pillar 3: readable cause and effect).

import { ACTIONS } from '../engine/actions';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onAction: (actionId: string) => void;
}

export function ActionList({ state, onAction }: Props) {
  return (
    <div className="actions">
      {ACTIONS.map((action) => {
        const reason = action.unavailableReason(state);
        return (
          <button
            key={action.id}
            className="action"
            disabled={reason !== null}
            onClick={() => onAction(action.id)}
          >
            <span className="action-label">{action.label}</span>
            <span className="action-hint">{reason ?? action.hint}</span>
          </button>
        );
      })}
    </div>
  );
}
