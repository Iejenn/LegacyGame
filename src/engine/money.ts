// Making money work: savings, investing, and what your house is worth.
//
//   savings  ~3%/year, never goes down          needs an address (a bank wants one)
//   index    ~7%/year on average, swings monthly needs a phone or laptop (an app)
//   crypto   wild: big swings, sometimes crashes needs a phone or laptop
//   house    ~3%/year plus noise; booms and recessions move it
//
// Moving money is free and instant (a setting, like lifestyle). Returns land
// every 30 days. All randomness uses dayRoll, so replays stay identical.

import { HOUSE_TAGS } from './purchases';
import { dayRoll } from './rng';
import { weekday } from './calendar';
import type { ActionDef } from './actions';
import type { Bill, GameState, LogEntry } from './types';

export type AccountId = 'savings' | 'index' | 'crypto';

export const ACCOUNTS: { id: AccountId; name: string; icon: string; hint: string; needs: string[] }[] = [
  { id: 'savings', name: 'Savings account', icon: '🏦', hint: '~3% a year · never goes down', needs: ['has_address'] },
  { id: 'index', name: 'Index fund', icon: '📊', hint: '~7% a year on average · goes up and down', needs: ['has_phone|has_laptop'] },
  { id: 'crypto', name: 'Crypto', icon: '🪙', hint: 'Wild swings · can crash', needs: ['has_phone|has_laptop'] },
];

const key = (id: AccountId) => `acct_${id}`;
export const balance = (s: GameState, id: AccountId) => s.counters[key(id)] ?? 0;
export const houseValue = (s: GameState) => (s.tags.includes('owns_house') ? (s.counters.house_value ?? 0) : 0);

/** Remaining loan principal (interest excluded) across all loans. */
export function debts(s: GameState): number {
  return Math.round(
    s.bills.reduce((sum, b) => sum + (b.remainingPayments ? (b.remainingPayments * b.amount) / (b.id === 'mortgage' ? 1.6 : 1.2) : 0), 0),
  );
}

export function netWorth(s: GameState): number {
  return s.money + ACCOUNTS.reduce((sum, a) => sum + balance(s, a.id), 0) + houseValue(s) - debts(s);
}

export function accountBlocker(s: GameState, id: AccountId): string | null {
  const acct = ACCOUNTS.find((a) => a.id === id)!;
  for (const need of acct.needs) {
    if (!need.split('|').some((t) => s.tags.includes(t))) {
      return need === 'has_address' ? 'Banks need a home address.' : 'You need a phone or laptop for the app.';
    }
  }
  return null;
}

const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'action'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

/** Positive amount = deposit, negative = withdraw. Clamped to what's there. */
export function moveMoney(s: GameState, id: AccountId, amount: number): GameState {
  if (!s.alive || accountBlocker(s, id) !== null) return s;
  const current = balance(s, id);
  const delta = amount > 0 ? Math.min(amount, s.money) : -Math.min(-amount, current);
  if (delta === 0) return s;
  const name = ACCOUNTS.find((a) => a.id === id)!.name.toLowerCase();
  return log(
    { ...s, money: s.money - delta, counters: { ...s.counters, [key(id)]: current + delta } },
    delta > 0 ? `You put $${delta.toLocaleString()} into your ${name}.` : `You take $${(-delta).toLocaleString()} out of your ${name}.`,
  );
}

// ---------- Auto-save ----------
// Cash at home can be stolen (a break-in takes 30% of it). Auto-save moves
// everything above your limit into savings every payday (Saturday midnight).

/** Limits you can pick in the Money app (0 = off). */
export const AUTO_SAVE_OPTIONS = [0, 1000, 2500, 5000, 10000];
export const autoSaveLimit = (s: GameState) => s.counters.autosave ?? 0;
export const setAutoSave = (s: GameState, limit: number): GameState => ({ ...s, counters: { ...s.counters, autosave: limit } });

export function processAutoSaveAtMidnight(s: GameState): GameState {
  const limit = autoSaveLimit(s);
  if (!limit || weekday(s.day) !== 5 || s.money <= limit || accountBlocker(s, 'savings') !== null) return s;
  return moveMoney(s, 'savings', s.money - limit);
}

/** Every 30 days: interest, market moves, house prices. */
export function processMoneyAtMidnight(s: GameState): GameState {
  if ((s.day - 1) % 30 !== 0) return s;
  const c = { ...s.counters };
  const r = (salt: number) => dayRoll(s.day, salt) * 2 - 1; // −1..1
  let note = '';

  if (c.acct_savings) c.acct_savings = Math.round(c.acct_savings * 1.0025);
  if (c.acct_index) {
    const change = 0.006 + r(301) * 0.078;
    c.acct_index = Math.max(0, Math.round(c.acct_index * (1 + change)));
    if (Math.abs(change) > 0.06) note = change > 0 ? 'Markets rallied this month.' : 'Markets had a rough month.';
  }
  if (c.acct_crypto) {
    const crash = dayRoll(s.day, 303) < 0.012;
    const change = crash ? -0.6 : 0.015 + r(302) * 0.35;
    c.acct_crypto = Math.max(0, Math.round(c.acct_crypto * (1 + change)));
    if (crash) note = '🪙 Crypto crashed overnight. Your coins lost 60% of their value.';
  }
  if (s.tags.includes('owns_house') && c.house_value) {
    c.house_value = Math.round(c.house_value * (1.0025 + r(304) * 0.015));
  }
  const st = { ...s, counters: c };
  return note ? log(st, note, note.startsWith('🪙') ? 'warning' : 'action') : st;
}

/** Sell the house: value minus what's left on the mortgage and 5% fees. */
const sellHouse: ActionDef = {
  id: 'sell_house',
  category: 'home',
  icon: '🪧',
  label: 'Sell your house',
  hint: 'Get its current value, minus the mortgage and 5% fees',
  hidden: (s) => !s.tags.includes('owns_house'),
  confirm: () => ['You move out today and need a new place to live.', 'The estate agent takes 5%.'],
  unavailableReason: (s) => (s.hour < 9 || s.hour >= 19 ? 'Estate agents work 9:00–19:00.' : null),
  resolve: (s) => {
    const value = houseValue(s);
    const mortgage = s.bills.find((b) => b.id === 'mortgage');
    const payoff = mortgage ? Math.round(((mortgage.remainingPayments ?? 0) * mortgage.amount) / 1.6) : 0;
    const fees = Math.round(value * 0.05);
    const proceeds = value - payoff - fees;
    return {
      hours: 4,
      mode: 'awake',
      effects: {
        money: proceeds,
        removeTags: HOUSE_TAGS,
        removeBills: ['mortgage', 'property_tax'],
        counters: { house_value: -(s.counters.house_value ?? 0) },
        needs: { mood: -5 },
      },
      text: `You sell the house for $${value.toLocaleString()}.${payoff ? ` The bank takes $${payoff.toLocaleString()} for the mortgage;` : ''} fees are $${fees.toLocaleString()}. You walk away with $${proceeds.toLocaleString()}, and nowhere to live.`,
    };
  },
};

/** Proof of income for landlords, banks and dates: a job, or a business /
 *  rental property of your own. */
export const hasIncome = (s: GameState) => !!s.job || s.businesses.length > 0;

// ---------- Paying loans off early ----------
// You pay the principal that's left; the interest you'd still owe is waived.

/** What it costs to clear this loan today. Sal the loan shark wants every cent. */
export function payoffAmount(b: Bill): number {
  const left = (b.remainingPayments ?? 0) * b.amount;
  if (b.id === 'shark') return left;
  return Math.round(left / (b.id === 'mortgage' ? 1.6 : 1.2));
}

const isDebt = (b: Bill) => b.remainingPayments !== undefined && (b.id === 'mortgage' || b.id === 'shark' || b.id.startsWith('loan_') || b.id.startsWith('medical_'));

const payOff = (id: string, label: string, match: (b: Bill) => boolean, text: string): ActionDef => ({
  id,
  category: 'money',
  icon: '🧾',
  label,
  hint: 'Pay what\'s left of the loan now and skip the interest',
  hidden: (s) => !s.bills.some((b) => isDebt(b) && match(b)),
  unavailableReason: (s) => {
    const total = s.bills.filter((b) => isDebt(b) && match(b)).reduce((sum, b) => sum + payoffAmount(b), 0);
    return s.money < total ? `You need $${total.toLocaleString()}.` : null;
  },
  resolve: (s) => {
    const loans = s.bills.filter((b) => isDebt(b) && match(b));
    const total = loans.reduce((sum, b) => sum + payoffAmount(b), 0);
    return {
      hours: 1,
      mode: 'awake',
      effects: { money: -total, removeBills: loans.map((b) => b.id), needs: { mood: 15 } },
      text: text.replace('$X', `$${total.toLocaleString()}`),
    };
  },
});

export const PAYOFF_ACTIONS: ActionDef[] = [
  payOff('payoff_mortgage', 'Pay off your mortgage', (b) => b.id === 'mortgage', 'You pay the bank $X. The house is yours, all of it. Your heir will get it free and clear.'),
  payOff('payoff_debts', 'Pay off your other loans', (b) => b.id !== 'mortgage', 'You pay off $X of loans in one go. No more weekly payments.'),
];

export const MONEY_ACTIONS: ActionDef[] = [sellHouse, ...PAYOFF_ACTIONS];
