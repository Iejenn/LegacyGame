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

  for (const bill of s.bills) {
    if (s.day < bill.nextDueDay) {
      kept.push(bill);
      continue;
    }

    if (s.money >= bill.amount) {
      s = { ...s, money: s.money - bill.amount };
      s = log(s, `${bill.label}: $${bill.amount} paid.`, 'event');
      kept.push({ ...bill, nextDueDay: bill.nextDueDay + bill.everyDays, missed: 0 });
      continue;
    }

    const missed = bill.missed + 1;
    if (missed > bill.graceDays) {
      // Default: the bill disappears and its consequence hits.
      s = { ...s, tags: s.tags.filter((t) => !bill.onDefaultRemoveTags.includes(t)) };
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
