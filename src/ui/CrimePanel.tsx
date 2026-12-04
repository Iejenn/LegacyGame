// Top of the Crime tab: how hot you are, your street rep and record.

import { shortDate } from '../engine/calendar';
import { isJailed } from '../engine/crime';
import type { GameState } from '../engine/types';

export function CrimePanel({ state }: { state: GameState }) {
  const heat = Math.min(100, state.counters.heat ?? 0);
  const reps = [
    ['Petty', state.counters.rep_petty ?? 0],
    ['Drugs', state.counters.rep_drugs ?? 0],
    ['Cyber', state.counters.rep_cyber ?? 0],
    ['Cars', state.counters.rep_cars ?? 0],
  ].filter(([name, value]) => name === 'Petty' || (value as number) > 0);
  const jailed = isJailed(state);

  return (
    <div className="job">
      {jailed ? (
        <>
          <div className="job-title">County jail</div>
          <div className="job-line">
            Release on <strong>{shortDate(state.counters.jail_until)}</strong>. Rent keeps running while you're inside.
          </div>
        </>
      ) : (
        <div className="job-line">
          Crime pays fast and costs slowly. Getting caught means a fine or jail, losing your job, and a record that
          closes doors.
        </div>
      )}
      <div className="job-perf">
        <span>Police heat</span>
        <div className="bar">
          <div className={`bar-fill ${heat >= 40 ? 'danger' : ''}`} style={{ width: `${heat}%` }} />
        </div>
        <strong>{heat}</strong>
      </div>
      <div className="job-line">
        Rep: {reps.map(([name, value]) => `${name} ${value}`).join(' · ')} · Record:{' '}
        <strong>{state.tags.includes('has_record') ? `yes (${state.counters.priors ?? 0} priors)` : 'clean'}</strong>
      </div>
    </div>
  );
}
