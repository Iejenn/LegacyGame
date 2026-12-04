// Extra You-tab blocks: health & habits, the family line, the life chart.

import { CONDITIONS, HABITS, habit, maxHealthFor, type Habit } from '../engine/health';
import { dynastyScore } from '../engine/dynasty';
import { eraOf } from '../engine/era';
import { yearOf } from '../engine/calendar';
import type { GameState } from '../engine/types';

export function HealthPanel({ state }: { state: GameState }) {
  const conditions = Object.entries(CONDITIONS).filter(([tag]) => state.tags.includes(tag));
  const habits = (Object.keys(HABITS) as Habit[]).filter((h) => habit(state, h) > 0 || h === 'fit');
  return (
    <div className="profile-block">
      <div className="profile-label">Health · max {maxHealthFor(state)}</div>
      <div className="habits">
        {habits.map((h) => {
          const v = habit(state, h);
          const info = HABITS[h];
          return (
            <div key={h} className="habit">
              <span>
                {info.icon} {info.name}
              </span>
              <span className="bar">
                <span className={`bar-fill ${info.good ? '' : v >= 40 ? 'bad' : ''}`} style={{ width: `${v}%` }} />
              </span>
            </div>
          );
        })}
      </div>
      {conditions.length > 0 ? (
        <ul className="help-list">
          {conditions.map(([tag, c]) => (
            <li key={tag}>
              <strong>
                {c.name}
                {c.maxHealth ? ` (${c.maxHealth > 0 ? '+' : ''}${c.maxHealth} max health)` : ''}
              </strong>{' '}
              — {c.tip}
            </li>
          ))}
        </ul>
      ) : (
        <p className="profile-text">
          Habits build up over years: smoking, drinking and fast food lower your max health, exercise (Activities tab) raises it.
        </p>
      )}
    </div>
  );
}

export function FamilyLine({ state }: { state: GameState }) {
  const lineage = state.lineage ?? [];
  const era = eraOf(state);
  return (
    <div className="profile-block">
      <div className="profile-label">
        Family line · dynasty score {dynastyScore(state).toLocaleString()}
      </div>
      <p className="profile-text">
        {yearOf(state.day)} · {era.name}: {era.blurb}
      </p>
      <ol className="lineage">
        {lineage.map((l) => (
          <li key={l.generation + l.name}>
            <strong>
              Gen {l.generation} · {l.name}
            </strong>{' '}
            ({l.age}){l.title ? ` · “${l.title}”` : ''} · {l.job ?? 'no steady job'} · left ${l.netWorth.toLocaleString()}
            {l.infamous ? ' · infamous' : l.respected ? ' · respected' : ''}
            {l.milestones.length ? ` · ${l.milestones.length} milestones` : ''}
          </li>
        ))}
        <li className="lineage-now">
          <strong>
            Gen {state.generation} · {state.name}
          </strong>{' '}
          · you, now
        </li>
      </ol>
    </div>
  );
}

/** Net worth (gold) and mood (grey) over this life, as a small line chart. */
export function LifeChart({ state, title = 'Your life so far' }: { state: GameState; title?: string }) {
  const h = state.history ?? [];
  if (h.length < 3) return null;
  const W = 300;
  const H = 70;
  const maxMoney = Math.max(1, ...h.map((p) => p.money));
  const minMoney = Math.min(0, ...h.map((p) => p.money));
  const x = (i: number) => (i / (h.length - 1)) * W;
  const yMoney = (v: number) => H - ((v - minMoney) / (maxMoney - minMoney || 1)) * H;
  const yMood = (v: number) => H - (v / 100) * H;
  const line = (f: (p: (typeof h)[number]) => number) => h.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${f(p).toFixed(1)}`).join(' ');
  return (
    <div className="profile-block">
      <div className="profile-label">{title}</div>
      <svg className="life-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Net worth and mood over time">
        <path d={line((p) => yMood(p.mood))} className="chart-mood" />
        <path d={line((p) => yMoney(p.money))} className="chart-money" />
      </svg>
      <div className="chart-legend">
        <span className="chart-key money">Net worth (peak ${maxMoney.toLocaleString()})</span>
        <span className="chart-key mood">Mood</span>
      </div>
    </div>
  );
}
