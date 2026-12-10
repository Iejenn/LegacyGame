// The Money app: net worth, accounts you can move money into and out of,
// your house's value and debts. The Businesses app (BusinessPanel) shows what you own.

import { expectedProfit, isRental, SIZE_NAMES, STAFF_NEEDED } from '../engine/business';
import { BUSINESSES } from '../engine/content';
import { ACCOUNTS, accountBlocker, AUTO_SAVE_OPTIONS, autoSaveLimit, balance, debts, houseValue, netWorth, setAutoSave, type AccountId } from '../engine/money';
import type { GameState } from '../engine/types';
import { financiallyFree, weeklyIncome } from '../engine/income';

interface Props {
  state: GameState;
  onMove: (account: AccountId, amount: number) => void;
  /** Change a setting (auto-save) without passing time. */
  onChange?: (next: (s: GameState) => GameState) => void;
}

const fmt = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString()}`;

export function MoneyPanel({ state, onMove, onChange }: Props) {
  const house = houseValue(state);
  const owed = debts(state);

  return (
    <div className="money">
      <div className="money-top">
        <div>
          <div className="profile-label">Net worth</div>
          <div className="money-big">{fmt(netWorth(state))}</div>
        </div>
        <div className="money-breakdown">
          <span>Cash {fmt(state.money)}</span>
          {house > 0 && <span>House {fmt(house)}</span>}
          {owed > 0 && <span className="neg">Debts {fmt(-owed)}</span>}
        </div>
      </div>

      <IncomeCard state={state} />

      {/* Cash at home can be stolen; savings can't. */}
      <div className="account">
        <div className="account-head">
          <div>
            <div className="account-name">🏦 Auto-save</div>
            <div className="account-hint">
              {accountBlocker(state, 'savings') ??
                (autoSaveLimit(state)
                  ? `Every payday, cash above ${fmt(autoSaveLimit(state))} goes into savings. Keep at most:`
                  : 'Off. Cash at home can be stolen: a break-in takes 30% of it. Keep at most:')}
            </div>
          </div>
        </div>
        <div className="account-btns">
          {AUTO_SAVE_OPTIONS.map((limit) => (
            <button
              key={limit}
              className={`chip-btn ${autoSaveLimit(state) === limit ? 'on' : ''}`}
              disabled={!onChange || accountBlocker(state, 'savings') !== null}
              onClick={() => onChange?.((s) => setAutoSave(s, limit))}
            >
              {limit === 0 ? 'Off' : `$${limit >= 1000 ? `${limit / 1000}k` : limit}`}
            </button>
          ))}
        </div>
      </div>

      {ACCOUNTS.map((a) => {
        const blocked = accountBlocker(state, a.id);
        const bal = balance(state, a.id);
        return (
          <div key={a.id} className="account">
            <div className="account-head">
              <div>
                <div className="account-name">
                  {a.icon} {a.name}
                </div>
                <div className="account-hint">{blocked ?? a.hint}</div>
              </div>
              <strong>{fmt(bal)}</strong>
            </div>
            {!blocked && (
              <div className="account-btns">
                <button className="mini-btn" disabled={state.money < 1} onClick={() => onMove(a.id, 100)}>
                  +$100
                </button>
                <button className="mini-btn" disabled={state.money < 1} onClick={() => onMove(a.id, 1000)}>
                  +$1k
                </button>
                <button className="mini-btn" disabled={state.money < 1} onClick={() => onMove(a.id, state.money)}>
                  All in
                </button>
                <button className="mini-btn" disabled={bal < 1} onClick={() => onMove(a.id, -1000)}>
                  −$1k
                </button>
                <button className="mini-btn" disabled={bal < 1} onClick={() => onMove(a.id, -bal)}>
                  All out
                </button>
              </div>
            )}
          </div>
        );
      })}

    </div>
  );
}

/** The Businesses app: what you own, how it's doing, and what you could start. */
export function BusinessPanel({ state }: { state: GameState }) {
  const w = weeklyIncome(state);
  return (
    <div className="money">
      {state.businesses.length > 0 ? (
        <div className="job-line">
          {state.businesses.length} {state.businesses.length === 1 ? 'business' : 'businesses'} · about {fmt(w.businesses)}/week
        </div>
      ) : (
        <div className="job-line">
          You don't own anything yet. Start small (dog walking, cleaning) and grow: one day your businesses can pay all
          your bills, and you won't need a job.
        </div>
      )}
      {state.businesses.map((b) => {
        const def = BUSINESSES.find((d) => d.id === b.id);
        if (!def) return null;
        const profit = expectedProfit(state, def, b);
        return (
          <div key={b.id} className="account">
            <div className="account-head">
              <div>
                <div className="account-name">
                  {def.icon} {def.name}
                </div>
                <div className="account-hint">
                  {b.manager ? 'Run by a manager' : `You worked ${b.daysWorked}/2 days this week`} · about{' '}
                  {fmt(profit)}/week before tax
                </div>
                {/* Size, staff and choices at a glance (business.ts). */}
                <div className="account-hint">
                  {isRental(def)
                    ? `${b.units ?? 1} ${(b.units ?? 1) === 1 ? 'property' : 'properties'}`
                    : [
                        SIZE_NAMES[b.size ?? 1],
                        `${b.staff ?? 0} staff${(b.staff ?? 0) < STAFF_NEEDED[b.size ?? 1] ? ` (needs ${STAFF_NEEDED[b.size ?? 1]})` : ''}`,
                        `${b.price ?? 'normal'} prices`,
                        ['no ads', 'local ads', 'big campaign'][b.marketing ?? 0],
                      ].join(' · ')}
                </div>
              </div>
              <strong>{b.reputation}</strong>
            </div>
            <div className="bar">
              <div className={`bar-fill ${b.reputation < 30 ? 'danger' : ''}`} style={{ width: `${b.reputation}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** What comes in and goes out each week, and whether you could live without a job. */
function IncomeCard({ state }: { state: GameState }) {
  const w = weeklyIncome(state);
  const net = w.job + w.passive - w.costs;
  const free = financiallyFree(state);
  const rows: [string, number][] = [
    ['Job (before tax)', w.job],
    ['Businesses and rentals', w.businesses],
    ['Partner / roommate', w.household],
    ['Bills', -w.bills],
    ['Living costs', -w.living],
  ];
  return (
    <div className="account income-card">
      <div className="account-head">
        <div className="account-name">📊 Per week</div>
        <strong className={net < 0 ? 'neg' : ''}>{fmt(net)}</strong>
      </div>
      <div className="income-rows">
        {rows
          .filter(([, v]) => v !== 0)
          .map(([label, v]) => (
            <div key={label} className="income-row">
              <span>{label}</span>
              <span className={v < 0 ? 'neg' : ''}>{fmt(v)}</span>
            </div>
          ))}
      </div>
      <div className="account-hint">
        {free
          ? state.tags.includes('retired')
            ? '🌴 Retired: your businesses pay for everything.'
            : `🌴 Your businesses cover your costs${state.job ? ': you could quit your job and retire (Jobs app).' : '.'}`
          : w.businesses > 0
            ? `Without a job you'd be ${fmt(w.passive - w.costs - 60)} a week short. Grow your businesses to live off them.`
            : 'Businesses and rentals (Businesses app) can pay your bills one day, so you don\'t need a job.'}
      </div>
    </div>
  );
}
