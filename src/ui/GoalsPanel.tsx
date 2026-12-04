// Top of the You tab: what to aim for next, milestones so far, and what your
// heir would get if you died today. Gives the mid-game a direction.

import { suggestedGoals, reachedMilestones, MILESTONES } from '../engine/goals';
import { heirs, inheritanceSummary } from '../engine/legacy';
import type { ActionCategory } from '../engine/actions';
import type { GameState } from '../engine/types';

export function GoalsPanel({ state, onGo }: { state: GameState; onGo: (tab: ActionCategory) => void }) {
  const goals = suggestedGoals(state);
  const reached = reachedMilestones(state);
  const children = heirs(state);
  const inherit = inheritanceSummary(state);
  const total = inherit.money + inherit.investments + inherit.trust;

  return (
    <>
      {goals.length > 0 && (
        <div className="profile-block">
          <div className="profile-label">Next goals</div>
          <div className="goals">
            {goals.map((g) => (
              <button key={g.id} className="goal" onClick={() => onGo(g.tab)}>
                <span className="goal-icon" aria-hidden>
                  {g.icon}
                </span>
                <span className="goal-body">
                  <strong>{g.title}</strong>
                  <small>{g.reward}</small>
                  {g.progress !== undefined && (
                    <span className="bar">
                      <span className="bar-fill" style={{ width: `${Math.round(g.progress * 100)}%` }} />
                    </span>
                  )}
                </span>
                <span className="goal-go" aria-hidden>
                  →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="profile-block">
        <div className="profile-label">
          Milestones {reached.length}/{MILESTONES.length}
        </div>
        {reached.length === 0 ? (
          <p className="profile-text">None yet. Your first room and first job are a good start.</p>
        ) : (
          <div className="owned">
            {reached.map(({ milestone }) => (
              <span key={milestone.id} className="chip">
                {milestone.icon} {milestone.title}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="profile-block">
        <div className="profile-label">Your legacy</div>
        <p className="profile-text">
          {children.length > 0
            ? `If you died today, ${children.map((c) => c.name).join(' or ')} would carry on with $${total.toLocaleString()}${inherit.house ? ', the house' : ''}${inherit.car ? ', the car' : ''} and a head start in your strongest talent.`
            : `No children yet: if you died today, your line would end here. With a child, they'd carry on with your money after inheritance tax ($${total.toLocaleString()} now)${inherit.house ? ', your house' : ''} and a head start in your strongest talent.`}
        </p>
      </div>
    </>
  );
}
