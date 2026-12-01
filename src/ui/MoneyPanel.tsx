// The Money tab: net worth, accounts you can move money into and out of,
// your house's value, debts, and the businesses you own.

import { expectedProfit } from '../engine/business';
import { BUSINESSES } from '../engine/content';
import { ACCOUNTS, accountBlocker, balance, debts, houseValue, netWorth, type AccountId } from '../engine/money';
import type { GameState } from '../engine/types';

interface Props {
  state: GameState;
  onMove: (account: AccountId, amount: number) => void;
}

const fmt = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString()}`;

export function MoneyPanel({ state, onMove }: Props) {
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
