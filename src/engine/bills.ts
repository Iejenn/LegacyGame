// Recurring costs. Runs once at the start of every new day.
// This is what makes money matter: income has to keep up with what your
// life costs, and falling behind has real consequences.

import type { GameState, LogEntry } from './types';

function log(state: GameState, text: string, kind: LogEntry['kind']): GameState {
  return { ...state, log: [...state.log, { day: state.day, hour: state.hour, text, kind }] };
}

export function processBills(state: GameState): GameState {
  let s = state;
  const kept = [];

  for (let bill of s.bills) {
    if (s.day < bill.nextDueDay) {
      kept.push(bill);
      continue;
    }

    // Landlords raise the rent every year.
    let current = bill;
    if (bill.annualIncrease && bill.nextIncreaseDay !== undefined && s.day >= bill.nextIncreaseDay) {
      const amount = Math.round(bill.amount * (1 + bill.annualIncrease));
      current = { ...bill, amount, nextIncreaseDay: bill.nextIncreaseDay + 365 };
      s = log(s, `${bill.label} goes up to $${amount}. "Market rates," says the landlord.`, 'event');
    }

    if (s.money >= current.amount) {
      const paidBill = current;
      s = { ...s, money: s.money - paidBill.amount };
      const left = paidBill.remainingPayments !== undefined ? paidBill.remainingPayments - 1 : undefined;
      if (left === 0) {
        s = log(s, `${paidBill.label}: final payment made. It's paid off!`, 'event');
        continue;
      }
      // Routine payments are 'action' lines: visible when playing by hand,
      // filtered out of skip summaries so the story isn't all receipts.
      s = log(s, `${paidBill.label}: $${paidBill.amount} paid.${left !== undefined ? ` ${left} to go.` : ''}`, 'action');
      kept.push({ ...paidBill, nextDueDay: paidBill.nextDueDay + paidBill.everyDays, missed: 0, remainingPayments: left });
      continue;
    }
    bill = current;

    const missed = bill.missed + 1;
    if (missed > bill.graceDays && bill.keepOnDefault) {
      // Debt collectors: the debt stays, gets a late fee, and hurts your credit.
      // (The missed payment itself is added back too, hence +2 below.)
      s = {
        ...s,
        tags: [...new Set([...s.tags, ...(bill.onDefaultAddTags ?? [])])],
      };
      s = log(s, bill.onDefaultText, 'warning');
      // Late fee: one extra payment on the end (linear, never explosive).
      kept.push({
        ...bill,
        missed: 0,
        remainingPayments: bill.remainingPayments !== undefined ? bill.remainingPayments + 2 : undefined,
        nextDueDay: bill.nextDueDay + bill.everyDays,
      });
      continue;
    }
    if (missed > bill.graceDays) {
      // Default: the bill disappears and its consequence hits.
      s = {
        ...s,
        tags: [...new Set([...s.tags.filter((t) => !bill.onDefaultRemoveTags.includes(t)), ...(bill.onDefaultAddTags ?? [])])],
      };
      s = log(s, bill.onDefaultText, 'warning');
      continue;
    }

    const left = bill.graceDays - missed + 1;
    s = log(
      s,
      `${bill.label} of $${bill.amount} is overdue. You have ${left} ${left === 1 ? 'day' : 'days'} to pay.`,
      'warning',
    );
    kept.push({ ...bill, missed });
  }

  return { ...s, bills: kept };
}
