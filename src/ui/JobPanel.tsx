// Shows your job at the top of the Work tab: where you are on the ladder,
// how you're doing, and exactly what stands between you and the next step.

import { currentLevel, promotionBlockers, promotionChance, skillLevel } from '../engine/careers';
import { getCareer } from '../engine/content';
import { payFor } from '../engine/economy';
import type { GameState } from '../engine/types';

export function JobPanel({ state }: { state: GameState }) {
  const job = state.job;
  if (!job) return null;
  const career = getCareer(job.careerId)!;
  const level = currentLevel(job);
  const next = career.levels[job.level + 1];
  const blockers = promotionBlockers(state);
  const skills = Object.keys(state.skills);

  return (
    <div className="job">
      <div className="job-head">
        <div>
          <div className="job-title">{level.title}</div>
          <div className="job-sub">
            {career.employer} · level {job.level + 1}/{career.levels.length}
          </div>
        </div>
        <div className="job-pay">
          ${payFor(level.payPerShift, state.day, state)}
          <span>/shift</span>
        </div>
      </div>

      <div className="job-perf">
        <span>Performance</span>
        <div className="bar">
          <div
            className={`bar-fill ${job.performance < 30 ? 'danger' : ''}`}
            style={{ width: `${job.performance}%` }}
          />
        </div>
        <strong>{job.performance}</strong>
      </div>

      <div className="job-line">
        This week's pay so far: <strong>${job.unpaidWages}</strong> · paid Friday night
      </div>

      {next ? (
        <div className="job-line">
          Next: <strong>{next.title}</strong> (${payFor(next.payPerShift, state.day, state)}/shift) —{' '}
          {blockers && blockers.length > 0
            ? `needs ${blockers.join(', ')}`
            : `you qualify. Chance at Friday's review: ${Math.round(promotionChance(state) * 100)}% (goes up every week you wait). Work Friday's shift to be reviewed.`}
        </div>
      ) : (
        <div className="job-line">You're at the top of this ladder.</div>
      )}

      {skills.length > 0 && (
        <div className="owned">
          {skills.map((skill) => (
            <span key={skill} className="chip">
              {skill} {skillLevel(state, skill)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
