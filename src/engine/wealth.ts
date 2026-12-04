// Things to do with real money: staff at home, a better home, a better car,
// and setting your children up (private school, a college fund, a trust fund).
// Each one either makes daily life easier or makes the next generation stronger.

import type { ActionDef } from './actions';
import { houseValue } from './money';
import type { Bill, GameState, Person } from './types';

const hasKids = (s: GameState) => s.people.some((p) => p.role === 'child');
const kidAge = (s: GameState, p: Person) => Math.floor((s.day - p.bornDay) / 365);
const weeklyBill = (s: GameState, id: string, label: string, amount: number, tag: string): Bill => ({
  id,
  label,
  amount,
  everyDays: 7,
  nextDueDay: s.day + 7,
  missed: 0,
  graceDays: 3,
  onDefaultRemoveTags: [tag],
  onDefaultText: `You couldn't pay: ${label.toLowerCase()} stops.`,
});

// ---------- 1. Staff ----------

interface StaffDef {
  id: string;
  icon: string;
  label: string;
  weekly: number;
  hint: string;
  text: string;
}

export const STAFF: StaffDef[] = [
  { id: 'cleaner', icon: '🧹', label: 'a cleaner', weekly: 120, hint: 'The house stays spotless: hygiene and mood up every day', text: 'Marta starts on Monday. The house has never been this clean.' },
  { id: 'chef', icon: '👨‍🍳', label: 'a private chef', weekly: 350, hint: 'Healthy meals ready every day: food and health up, no cooking', text: 'Your new chef takes one look at your fridge and sighs. Dinner is incredible.' },
  { id: 'trainer', icon: '🏋️', label: 'a personal trainer', weekly: 200, hint: 'Workouts at home: fitness and health up every weekday', text: 'Your trainer shows up at 6:30 sharp. You already regret it. You also feel great.' },
];

const staffActions = (d: StaffDef): ActionDef[] => [
  {
    id: `hire_${d.id}`,
    category: 'home',
    icon: d.icon,
    label: `Hire ${d.label} ($${d.weekly}/week)`,
    hint: d.hint,
    hidden: (s) => s.tags.includes(`staff_${d.id}`) || !s.tags.includes('has_address'),
    unavailableReason: (s) => (s.money < d.weekly * 4 ? `Have a month's pay ready: $${(d.weekly * 4).toLocaleString()}.` : null),
    resolve: (s) => ({
      hours: 1,
      mode: 'awake',
      effects: { addTags: [`staff_${d.id}`], addBills: [weeklyBill(s, `staff_${d.id}`, `Staff: ${d.label.replace(/^an? /, '')}`, d.weekly, `staff_${d.id}`)] },
      text: d.text,
    }),
  },
  {
    id: `dismiss_${d.id}`,
    category: 'home',
    icon: '👋',
    label: `Let ${d.label.replace(/^an? /, 'your ')} go`,
    hint: `Save $${d.weekly}/week`,
    hidden: (s) => !s.tags.includes(`staff_${d.id}`),
    unavailableReason: () => null,
    resolve: () => ({ hours: 1, mode: 'awake', effects: { removeTags: [`staff_${d.id}`], removeBills: [`staff_${d.id}`] }, text: 'You thank them for everything and let them go.' }),
  },
];

/** Midnight: the staff do their work. */
export function processStaffAtMidnight(s: GameState): GameState {
  if (!s.tags.some((t) => t.startsWith('staff_'))) return s;
  const needs = { ...s.needs };
  const skills = { ...s.skills };
  const up = (k: keyof typeof needs, v: number) => (needs[k] = Math.min(100, needs[k] + v));
  if (s.tags.includes('staff_cleaner')) {
    up('hygiene', 25);
    up('mood', 2);
  }
  if (s.tags.includes('staff_chef')) {
    up('food', 45);
    up('health', 2);
  }
  const weekday = (s.day - 1) % 7 < 5;
  if (s.tags.includes('staff_trainer') && weekday) {
    skills.fitness = (skills.fitness ?? 0) + 20;
    up('health', 2);
  }
  return { ...s, needs, skills };
}

// ---------- 2. A better home ----------

interface HomeTier {
  tier: number;
  id: string;
  icon: string;
  name: string;
  price: number;
  text: string;
}

/** Tier 0 is the small house (purchases.ts). */
export const HOME_TIERS: HomeTier[] = [
  { tier: 1, id: 'villa', icon: '🏡', name: 'a villa', price: 280000, text: 'A villa with a pool you will mostly look at. The garden alone is bigger than your first room.' },
  { tier: 2, id: 'penthouse', icon: '🌇', name: 'a penthouse', price: 650000, text: 'The whole top floor. At night the city spreads out below you like a carpet of lights.' },
  { tier: 3, id: 'mansion', icon: '🏰', name: 'a mansion', price: 1500000, text: 'Twelve bedrooms, a gate, a fountain. You get lost twice on the first day.' },
];

export const homeTier = (s: GameState) => (s.tags.includes('owns_house') ? (s.counters.home_tier ?? 0) : 0);
/** Property tax per month: about 0.45% of the value (the small house pays $250). */
const propertyTax = (value: number) => Math.round((value * 0.0045) / 10) * 10;

const upgradeHome = (h: HomeTier): ActionDef => ({
  id: `upgrade_home_${h.id}`,
  category: 'home',
  icon: h.icon,
  label: `Move up to ${h.name} ($${h.price.toLocaleString()})`,
  hint: `Your house is traded in · sleep better, mood up · property tax $${propertyTax(h.price).toLocaleString()}/month · passes to your heir`,
  hidden: (s) => !s.tags.includes('owns_house') || homeTier(s) >= h.tier,
  unavailableReason: (s) => {
    if (s.bills.some((b) => b.id === 'mortgage')) return 'Pay off your mortgage first.';
    const cost = h.price - houseValue(s);
    if (s.money < cost) return `You need $${cost.toLocaleString()} on top of your house.`;
    if (s.hour < 9 || s.hour >= 19) return 'Estate agents work 9:00–19:00.';
    return null;
  },
  confirm: (s) => [`Your current home (worth $${houseValue(s).toLocaleString()}) is traded in.`, `You pay $${(h.price - houseValue(s)).toLocaleString()} on top.`, `Property tax becomes $${propertyTax(h.price).toLocaleString()} a month.`],
  resolve: (s) => {
    const tax = s.bills.find((b) => b.id === 'property_tax');
    return {
      hours: 6,
      mode: 'awake',
      effects: {
        money: -(h.price - houseValue(s)),
        counters: { house_value: h.price - (s.counters.house_value ?? 0), home_tier: h.tier - (s.counters.home_tier ?? 0) },
        removeBills: tax ? ['property_tax'] : [],
        addBills: tax ? [{ ...tax, amount: propertyTax(h.price) }] : [],
        addTags: ['hood_nice'],
        needs: { mood: 40 },
      },
      text: h.text,
    };
  },
});

/** Extra mood from a night in a better home (housing.ts sleep_room). */
export const homeMoodBonus = (s: GameState) => homeTier(s) * 4;

// ---------- 3. A better car ----------

interface CarTier {
  tier: number;
  id: string;
  icon: string;
  name: string;
  price: number;
  insurance: number;
  text: string;
}

export const CAR_TIERS: CarTier[] = [
  { tier: 1, id: 'new', icon: '🚙', name: 'a brand-new car', price: 28000, insurance: 60, text: 'That new-car smell. Nothing rattles. Nothing smokes.' },
  { tier: 2, id: 'sports', icon: '🏎️', name: 'a sports car', price: 95000, insurance: 150, text: 'It does 0–100 faster than you can say "speeding ticket". Heads turn.' },
  { tier: 3, id: 'luxury', icon: '🚘', name: 'a luxury car', price: 220000, insurance: 300, text: 'Leather, silence, a little statue on the bonnet. Valets fight over who parks it.' },
];

export const carTier = (s: GameState) => (s.tags.includes('has_car') ? (s.counters.car_tier ?? 0) : 0);
/** A nice car helps on dates (people.ts looksBonus). */
export const carBonus = (s: GameState) => carTier(s) * 0.04;

const upgradeCar = (c: CarTier): ActionDef => ({
  id: `upgrade_car_${c.id}`,
  category: 'shop',
  icon: c.icon,
  label: `Buy ${c.name} ($${c.price.toLocaleString()})`,
  hint: `Replaces your car · turns heads (better dates) · insurance $${c.insurance}/week · passes to your heir`,
  hidden: (s) => !s.tags.includes('has_car') || carTier(s) >= c.tier,
  unavailableReason: (s) => (s.money < c.price ? `You need $${c.price.toLocaleString()}.` : null),
  resolve: (s) => {
    const ins = s.bills.find((b) => b.id === 'car_insurance');
    return {
      hours: 3,
      mode: 'awake',
      effects: {
        money: -c.price,
        counters: { car_tier: c.tier - (s.counters.car_tier ?? 0) },
        removeBills: ins ? ['car_insurance'] : [],
        addBills: ins ? [{ ...ins, amount: c.insurance }] : [],
        needs: { mood: 25 },
      },
      text: c.text,
    };
  },
});

// ---------- 4. The kids' future ----------

const SCHOOL_WEEKLY = 300;
export const COLLEGE_FUND = 40000;

const kidActions: ActionDef[] = [
  {
    id: 'private_school',
    category: 'people',
    icon: '🏫',
    label: `Private school for your kids ($${SCHOOL_WEEKLY}/week)`,
    hint: 'Ages 4–17 · they learn more every week · 3+ years and your heir starts with a diploma',
    hidden: (s) => !hasKids(s) || s.tags.includes('private_school'),
    unavailableReason: (s) => {
      if (!s.people.some((p) => p.role === 'child' && kidAge(s, p) >= 4 && kidAge(s, p) <= 17)) return 'For children aged 4 to 17.';
      return s.money < SCHOOL_WEEKLY * 4 ? `Have a month's fees ready: $${(SCHOOL_WEEKLY * 4).toLocaleString()}.` : null;
    },
    resolve: (s) => ({
      hours: 2,
      mode: 'awake',
      effects: { addTags: ['private_school'], addBills: [weeklyBill(s, 'private_school', 'Private school', SCHOOL_WEEKLY, 'private_school')] },
      text: 'Blazers, Latin and a waiting list. Your kids start on Monday.',
    }),
  },
  {
    id: 'stop_private_school',
    category: 'people',
    icon: '🏫',
    label: 'Back to the local school',
    hint: `Save $${SCHOOL_WEEKLY}/week`,
    hidden: (s) => !s.tags.includes('private_school'),
    unavailableReason: () => null,
    resolve: () => ({ hours: 1, mode: 'awake', effects: { removeTags: ['private_school'], removeBills: ['private_school'] }, text: 'Your kids go back to the local school. They are secretly relieved.' }),
  },
  {
    id: 'college_fund',
    category: 'people',
    icon: '🎓',
    label: `Put $${COLLEGE_FUND.toLocaleString()} in a college fund`,
    hint: 'Your heir\'s courses and degree get paid from it',
    hidden: (s) => !hasKids(s) || (s.counters.college_fund ?? 0) >= COLLEGE_FUND,
    unavailableReason: (s) => (s.money < COLLEGE_FUND ? `You need $${COLLEGE_FUND.toLocaleString()}.` : null),
    resolve: (s) => ({
      hours: 1,
      mode: 'awake',
      effects: { money: -COLLEGE_FUND, counters: { college_fund: COLLEGE_FUND - (s.counters.college_fund ?? 0) } },
      text: 'You open the fund. Whatever happens, your heir can go to college.',
    }),
  },
  ...[10000, 50000, 250000].map(
    (amount): ActionDef => ({
      id: `trust_fund_${amount}`,
      category: 'people',
      icon: '💼',
      label: `Put $${amount.toLocaleString()} in a trust fund`,
      hint: 'Split between your kids with no inheritance tax (20–40% above $100k each)',
      hidden: (s) => !hasKids(s),
      unavailableReason: (s) => (s.money < amount ? `You need $${amount.toLocaleString()}.` : null),
      resolve: (s) => ({
        hours: 1,
        mode: 'awake',
        effects: { money: -amount, counters: { trust_fund: amount } },
        text: `$${amount.toLocaleString()} goes into the trust. It's at $${((s.counters.trust_fund ?? 0) + amount).toLocaleString()} now, waiting for your heir.`,
      }),
    }),
  ),
];

/** Monday midnight: a week of private school for every school-age child. */
export function processSchoolAtMidnight(s: GameState): GameState {
  if (!s.tags.includes('private_school') || (s.day - 1) % 7 !== 0) return s;
  return {
    ...s,
    people: s.people.map((p) =>
      p.role === 'child' && kidAge(s, p) >= 4 && kidAge(s, p) <= 17
        ? { ...p, upbringing: { ...(p.upbringing ?? {}), school: (p.upbringing?.school ?? 0) + 1, reading: (p.upbringing?.reading ?? 0) + 0.5 } }
        : p,
    ),
  };
}

// ---------- 5. The very rich ----------

interface Gift {
  amount: number;
  id: string;
  icon: string;
  label: string;
  text: string;
}

const GIFTS: Gift[] = [
  { amount: 100_000, id: 'donate_100k', icon: '🥫', label: 'Fund the food bank for a year', text: 'The food bank stays open every day this year. A volunteer hugs you in the car park.' },
  { amount: 1_000_000, id: 'donate_1m', icon: '🏥', label: 'Pay for a hospital wing', text: 'The new children\'s wing opens with your family name over the door.' },
  { amount: 10_000_000, id: 'donate_10m', icon: '🏛️', label: 'Start a family foundation', text: 'The foundation will fund scholarships for decades. Your family name means something now.' },
];

const giftActions: ActionDef[] = GIFTS.map((g) => ({
  id: g.id,
  category: 'money',
  icon: g.icon,
  label: `${g.label} ($${g.amount.toLocaleString()})`,
  hint: 'Mood up · your family name is respected (heirs get better chances) · counts double for your dynasty score',
  unavailableReason: (s) => (s.money < g.amount ? `You need $${g.amount.toLocaleString()}.` : null),
  resolve: () => ({
    hours: 3,
    mode: 'awake',
    effects: { money: -g.amount, counters: { donated: g.amount }, addTags: g.amount >= 1_000_000 ? ['philanthropist'] : [], needs: { mood: 30 } },
    text: g.text,
  }),
}));

const spaceTrip: ActionDef = {
  id: 'space_trip',
  category: 'activities',
  icon: '🚀',
  label: 'A trip to space ($500,000)',
  hint: 'Ten minutes of weightlessness and the whole Earth in the window · once in a lifetime',
  hidden: (s) => (s.counters.space_trip ?? 0) > 0,
  unavailableReason: (s) => (s.money < 500_000 ? 'You need $500,000.' : s.needs.health < 60 ? 'The doctors want you healthier first (health 60+).' : null),
  resolve: () => ({
    hours: 24,
    mode: 'awake',
    effects: { money: -500_000, counters: { space_trip: 1 }, needs: { mood: 60 } },
    text: 'The engines roar, the sky goes black, and there it is: the whole planet, thin and blue and small. You cry a little. Everyone does.',
  }),
};

/** Midnight: living like this does something for your mood. */
export function processLuxuryAtMidnight(s: GameState): GameState {
  const bonus = (s.tags.includes('has_island') ? 3 : 0) + (s.tags.includes('has_superyacht') ? 2 : 0) + (s.tags.includes('has_masterpiece') ? 1 : 0);
  return bonus ? { ...s, needs: { ...s.needs, mood: Math.min(100, s.needs.mood + bonus) } } : s;
}

export const WEALTH_ACTIONS: ActionDef[] = [
  ...giftActions,
  spaceTrip,
  ...STAFF.flatMap(staffActions),
  ...HOME_TIERS.map(upgradeHome),
  ...CAR_TIERS.map(upgradeCar),
  ...kidActions,
];
