// Side rail of categories + the action cards for the selected one.
// Locked actions stay visible with the reason, so players learn the rules
// (design pillar 3: readable cause and effect).

import { useState } from 'react';
import { ACTIONS, type ActionCategory } from '../engine/actions';
import type { GameState } from '../engine/types';
import { JobPanel } from './JobPanel';
import { ProfilePanel } from './ProfilePanel';

const CATEGORIES: { id: ActionCategory; icon: string; label: string }[] = [
  { id: 'street', icon: '🏙️', label: 'Street' },
  { id: 'home', icon: '🏠', label: 'Home' },
  { id: 'work', icon: '💼', label: 'Work' },
  { id: 'care', icon: '🍽️', label: 'Care' },
  { id: 'shop', icon: '🛍️', label: 'Shop' },
  { id: 'me', icon: '👤', label: 'You' },
];

interface Props {
  state: GameState;
  onAction: (actionId: string) => void;
}

export function CategoryRail({ active, onSelect, state }: { active: ActionCategory; onSelect: (c: ActionCategory) => void; state: GameState }) {
  return (
    <nav className="rail" aria-label="Action categories">
      {CATEGORIES.map((cat) => {
        // Small dot when something in this tab is doable right now.
        const hasAvailable = ACTIONS.some(
          (a) => a.category === cat.id && !a.hidden?.(state) && a.unavailableReason(state) === null,
        );
        return (
          <button
            key={cat.id}
            className={`rail-tab ${active === cat.id ? 'active' : ''}`}
            onClick={() => onSelect(cat.id)}
            aria-pressed={active === cat.id}
          >
            <span className="rail-icon" aria-hidden>
              {cat.icon}
            </span>
            <span className="rail-label">{cat.label}</span>
            {hasAvailable && <span className="rail-dot" aria-hidden />}
          </button>
        );
      })}
    </nav>
  );
}

export function ActionList({ state, onAction }: Props) {
  const [category, setCategory] = useState<ActionCategory>('street');
  const actions = ACTIONS.filter((a) => a.category === category && !a.hidden?.(state));

  return (
    <div className="play">
      <CategoryRail active={category} onSelect={setCategory} state={state} />
      <div className="cards">
        {category === 'work' && <JobPanel state={state} />}
        {category === 'me' && <ProfilePanel state={state} />}
        {category === 'home' && state.bills.length > 0 && (
          <div className="owned">
            {state.bills.map((bill) => (
              <span key={bill.id} className={`chip bill ${bill.missed > 0 ? 'overdue' : ''}`}>
                {bill.label} ${bill.amount} · due day {bill.nextDueDay}
              </span>
            ))}
          </div>
        )}
        {category === 'shop' && state.inventory.length > 0 && (
          <div className="owned">
            You own:{' '}
            {state.inventory.map((id) => (
              <span key={id} className="chip">
                {id.replaceAll('_', ' ')}
              </span>
            ))}
          </div>
        )}
        {actions.map((action) => {
          const reason = action.unavailableReason(state);
          return (
            <button
              key={action.id}
              className={`card ${reason ? 'locked' : ''}`}
              disabled={reason !== null}
              onClick={() => onAction(action.id)}
            >
              <span className="card-icon" aria-hidden>
                {action.icon}
              </span>
              <span className="card-label">{action.label}</span>
              <span className="card-hint">{reason ? `🔒 ${reason}` : action.hint}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
