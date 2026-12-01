// The cost of living. Without this, a steady job makes you a millionaire,
// because nothing ever costs money except rent and food.
//
//   1. Income tax on wages (progressive, taken on payday). Cash work, gigs
//      and crime are untaxed — a real temptation.
//   2. Weekly living costs by home: utilities, internet, toiletries.
//   3. Running costs: phone plan, car fuel and maintenance.
//   4. Rent rises ~3% a year (in bills.ts, via annualIncrease).
//   5. Medical bills: illness gets likelier with age and poor health;
//      health insurance covers 90%. Unpaid bills become medical debt.
//   6. Wear and tear: phones, laptops, bikes... break after a few years;
//      clothes wear out and hurt interviews and work.

import { ageOn } from './age';
import { getItem } from './content';
import type { ActionDef } from './actions';
import type { Bill, GameState, LogEntry } from './types';

const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'action'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

/** Deterministic 0–1 roll per day + salt, so replays stay identical. */
function roll(day: number, salt: number): number {
  const h = Math.imul(day ^ (salt * 0x45d9f3b), 0x9e3779b1) ^ Math.imul(salt + 13, 0x85ebca6b);
  return ((h >>> 0) % 1_000_000) / 1_000_000;
}

// ---------- 1. Income tax ----------

/** Weekly wage → tax. 10% up to $200, 22% up to $800, 32% above. */
export function incomeTax(weekly: number): number {
  const band1 = Math.min(weekly, 200) * 0.1;
  const band2 = Math.max(0, Math.min(weekly, 800) - 200) * 0.22;
  const band3 = Math.max(0, weekly - 800) * 0.32;
  return Math.round(band1 + band2 + band3);
}

// ---------- Wages follow prices ----------

/** Pay rises ~2% a year with prices (rent rises ~3%, so it stays tight). */
export function wageIndex(day: number): number {
  return 1.02 ** ((day - 1) / 365);
}

export const payFor = (base: number, day: number) => Math.round(base * wageIndex(day));

// ---------- Lifestyle ----------
// Part of every paycheck goes to *living*: going out, gifts, takeaway,
// small luxuries. You choose how much; it trades savings for mood.

// Shares apply to what's left after essentials (rent, weekly costs, food),
// so a low wage is never eaten by lifestyle.
export const LIFESTYLES = [
  { id: 0, name: 'Frugal', share: 0.15, moodPerDay: -1, icon: '🪙', hint: 'Save almost everything · mood −1 a day' },
  { id: 1, name: 'Normal', share: 0.5, moodPerDay: 0, icon: '🙂', hint: 'Half of what is left after essentials goes to living' },
  { id: 2, name: 'Comfortable', share: 0.75, moodPerDay: 2, icon: '🥂', hint: 'Enjoy it · mood +2 a day' },
];

/** Current lifestyle (default Normal). counters.lifestyle stores id + 1. */
export const lifestyleOf = (s: GameState) => LIFESTYLES[(s.counters.lifestyle ?? 2) - 1] ?? LIFESTYLES[1];

/** Weekly essentials: rent and loans (as a weekly amount), weekly costs, food. */
export function weeklyEssentials(s: GameState): number {
  const bills = s.bills.reduce((sum, b) => sum + (b.amount * 7) / b.everyDays, 0);
  const costs = weeklyLivingCosts(s).reduce((sum, c) => sum + c.amount, 0);
  return Math.round(bills + costs + 50);
}

/** How much of a net paycheck the lifestyle eats (only above essentials). */
export const lifestyleSpend = (s: GameState, net: number) =>
  Math.round(Math.max(0, net - weeklyEssentials(s)) * lifestyleOf(s).share);

// ---------- 2 & 3. Weekly living costs ----------

export function weeklyLivingCosts(s: GameState): { label: string; amount: number }[] {
  const costs: { label: string; amount: number }[] = [];
  if (s.tags.includes('owns_house')) costs.push({ label: 'house utilities and upkeep', amount: 120 });
  else if (s.tags.includes('has_apartment')) costs.push({ label: 'apartment utilities', amount: 80 });
  else if (s.tags.includes('has_address')) costs.push({ label: 'room utilities', amount: 15 });
  if (s.tags.includes('has_address')) costs.push({ label: 'toiletries and household stuff', amount: 10 });
  if (s.tags.includes('has_phone')) costs.push({ label: 'phone plan', amount: 20 });
  if (s.tags.includes('has_car')) costs.push({ label: 'fuel and car upkeep', amount: 30 });
  return costs;
}

function chargeLivingCosts(s: GameState): GameState {
  const costs = weeklyLivingCosts(s);
  const total = costs.reduce((sum, c) => sum + c.amount, 0);
  if (total === 0) return s;
  if (s.money >= total) {
    return log({ ...s, money: s.money - total }, `Weekly costs: $${total} (${costs.map((c) => c.label).join(', ')}).`);
  }
  // Can't cover it: you pay what you can and things get cut off.
  return log(
    { ...s, money: 0, needs: { ...s.needs, mood: Math.max(0, s.needs.mood - 12) } },
    `You couldn't cover this week's bills ($${total}). The internet's gone, the power company sends a final notice.`,
    'warning',
  );
}

// ---------- 5. Medical ----------

export const INSURANCE_WEEKLY = 35;

function medicalEvent(s: GameState): GameState {
  const age = ageOn(s, s.day);
  // Base risk, higher with age and when you're in bad shape.
  const daily = 0.0012 + Math.max(0, age - 40) * 0.00012 + (s.needs.health < 40 ? 0.002 : 0);
  if (roll(s.day, 7) >= daily) return s;

  const severity = roll(s.day, 11);
  const [what, cost, harm] =
    severity < 0.6
      ? ['a nasty infection and a doctor visit', 180, 8]
      : severity < 0.9
        ? ['a trip to the emergency room', 900, 15]
        : ['a hospital stay', 4500, 30];
  const insured = s.tags.includes('has_health_insurance');
  const due = insured ? Math.round(cost * 0.1) : cost;
  let st: GameState = { ...s, needs: { ...s.needs, health: Math.max(1, s.needs.health - harm) } };

  if (st.money >= due) {
    st = { ...st, money: st.money - due };
    return log(st, `🏥 You need ${what}. The bill: $${due}${insured ? ' (insurance covered the rest)' : ''}.`, 'warning');
  }
  // Can't pay: it becomes medical debt you pay off weekly.
  const owed = due - st.money;
  const weekly = Math.max(20, Math.round(owed / 40));
  const debt: Bill = {
    id: `medical_${s.day}`,
    label: 'Medical debt',
    amount: weekly,
    everyDays: 7,
    nextDueDay: s.day + 7,
    missed: 0,
    graceDays: 5,
    remainingPayments: Math.ceil(owed / weekly),
    keepOnDefault: true,
    onDefaultAddTags: ['bad_credit'],
    onDefaultRemoveTags: [],
    onDefaultText: 'Your medical debt goes to collections. Your credit is wrecked.',
  };
  st = { ...st, money: 0, bills: [...st.bills, debt] };
  return log(st, `🏥 You need ${what}. The bill is $${due}; you can't pay, so it becomes $${weekly}/week of medical debt.`, 'warning');
}

// ---------- 6. Wear and tear ----------

const CLOTHES_WEAR_DAYS = 240;

function wearAndTear(s: GameState): GameState {
  let st = s;
  // Things break.
  for (const id of st.inventory) {
    const item = getItem(id);
    const bought = st.counters[`bought_${id}`];
    if (!item?.lifespanYears || bought === undefined) continue;
    if (st.day - bought < item.lifespanYears * 365) continue;
    const granted = item.grants;
    // Keep tags another item still provides (e.g. a car is also a vehicle).
    const stillGranted = new Set(
      st.inventory.filter((other) => other !== id).flatMap((other) => getItem(other)?.grants ?? []),
    );
    if (st.tags.includes('has_car')) stillGranted.add('has_vehicle');
    st = {
      ...st,
      inventory: st.inventory.filter((x) => x !== id),
      tags: st.tags.filter((t) => !granted.includes(t) || stillGranted.has(t)),
    };
    st = log(st, `Your ${item.name.toLowerCase()} finally gives up after years of use. Time for a new one?`, 'warning');
  }
  // Clothes wear out.
  const clothesDay = st.counters.clothes_day ?? 1;
  if (st.day - clothesDay >= CLOTHES_WEAR_DAYS && !st.tags.includes('worn_clothes')) {
    st = log({ ...st, tags: [...st.tags, 'worn_clothes'] }, 'Your clothes are worn thin and faded. People notice.', 'action');
  }
  return st;
}

// ---------- Midnight ----------

export function processEconomyAtMidnight(s: GameState): GameState {
  let st = s;
  const mood = lifestyleOf(st).moodPerDay;
  if (mood) st = { ...st, needs: { ...st.needs, mood: Math.max(0, Math.min(100, st.needs.mood + mood)) } };
  if ((st.day - 1) % 7 === 0) st = chargeLivingCosts(st); // Mondays
  st = medicalEvent(st);
  st = wearAndTear(st);
  return st;
}

// ---------- Actions ----------

const lifestyleActions: ActionDef[] = LIFESTYLES.map((l) => ({
  id: `lifestyle_${l.id}`,
  category: 'home' as const,
  icon: l.icon,
  label: `Lifestyle: ${l.name}`,
  hint: l.hint,
  hidden: (s: GameState) => lifestyleOf(s).id === l.id,
  unavailableReason: () => null,
  resolve: (s: GameState) => ({
    hours: 0,
    mode: 'awake' as const,
    effects: { counters: { lifestyle: l.id + 1 - (s.counters.lifestyle ?? 2) } },
    text: `You switch to a ${l.name.toLowerCase()} lifestyle: ${Math.round(l.share * 100)}% of each paycheck goes to living.`,
  }),
}));

export const ECONOMY_ACTIONS: ActionDef[] = [
  ...lifestyleActions,
  {
    id: 'buy_clothes',
    category: 'shop',
    icon: '👕',
    label: 'Buy new clothes ($60)',
    hint: 'Worn-out clothes hurt interviews and work',
    unavailableReason: (s) => {
      if (s.hour < 9 || s.hour >= 20) return 'Shops are open 9:00–20:00.';
      if (s.money < 60) return 'You need $60.';
      return null;
    },
    resolve: (s) => ({
      hours: 1,
      mode: 'awake',
      effects: {
        money: -60,
        removeTags: ['worn_clothes'],
        counters: { clothes_day: s.day - (s.counters.clothes_day ?? 1) },
        needs: { mood: 5 },
      },
      text: 'Jeans, a few shirts, shoes without holes. You feel like a person.',
    }),
  },
  {
    id: 'health_insurance',
    category: 'care',
    icon: '🩺',
    label: `Get health insurance ($${INSURANCE_WEEKLY}/week)`,
    hint: 'Covers 90% of medical bills · needs an address',
    hidden: (s) => s.tags.includes('has_health_insurance'),
    unavailableReason: (s) => (s.tags.includes('has_address') ? null : 'Insurers need a home address.'),
    resolve: (s) => ({
      hours: 1,
      mode: 'awake',
      effects: {
        addTags: ['has_health_insurance'],
        addBills: [
          {
            id: 'health_insurance',
            label: 'Health insurance',
            amount: INSURANCE_WEEKLY,
            everyDays: 7,
            nextDueDay: s.day + 7,
            missed: 0,
            graceDays: 3,
            onDefaultRemoveTags: ['has_health_insurance'],
            onDefaultText: 'You missed your insurance premium. Your policy is cancelled.',
          },
        ],
      },
      text: 'You sign up for a basic health plan. Boring, until the day it isn’t.',
    }),
  },
  {
    id: 'cancel_insurance',
    category: 'care',
    icon: '✂️',
    label: 'Cancel health insurance',
    hint: `Save $${INSURANCE_WEEKLY}/week · pay full price when you get sick`,
    hidden: (s) => !s.tags.includes('has_health_insurance'),
    unavailableReason: () => null,
    resolve: () => ({
      hours: 0,
      mode: 'awake',
      effects: { removeTags: ['has_health_insurance'], removeBills: ['health_insurance'] },
      text: 'You cancel your health insurance. Fingers crossed.',
    }),
  },
];
