// Big purchases: better homes and a car.
//
//   apartment  $1,100/month + deposit · needs a job · space for a family
//   house      $55,000 cash, or a mortgage (20% down) · yours forever,
//              property tax · passed on to your heir
//   car        $3,500 · needs a license · insurance · sleep in it if you must
//
// Moving up ends your old lease (deposit back). Missing mortgage payments
// means foreclosure.

import { ROOM_TAGS, tooAwakeToSleep } from './housing';
import type { ActionDef } from './actions';
import { hasIncome } from './money';
import { getCareer } from './content';
import type { Bill, GameState } from './types';

export const APT_RENT = 1100;
export const HOUSE_PRICE = 55000;
export const CAR_PRICE = 3500;
const DOWN_PAYMENT = 0.2;

const APT_TAGS = [...ROOM_TAGS, 'has_apartment', 'has_space'];
export const HOUSE_TAGS = [...ROOM_TAGS, 'owns_house', 'has_space', 'has_garden'];

/** Leaving a rental: its bill ends and the deposit comes back. */
function endLeases(s: GameState): { removeBills: string[]; refund: number; removeTags: string[] } {
  const removeBills: string[] = [];
  let refund = 0;
  if (s.bills.some((b) => b.id === 'rent')) {
    removeBills.push('rent');
    refund += 150;
  }
  // Living with your parents: moving out ends the board, no deposit to get back.
  if (s.bills.some((b) => b.id === 'board')) removeBills.push('board');
  const apt = s.bills.find((b) => b.id === 'rent_apartment');
  if (apt) {
    removeBills.push('rent_apartment');
    refund += apt.amount; // the deposit was one month's rent
  }
  return { removeBills, refund, removeTags: ['has_apartment', 'hood_nice', 'lives_with_parent'] };
}

const MOVE_COST = 1500;

/** The big decision: move to the big city (30% higher pay, $60/week more to
 *  live) or back. You start over: no home, no job, friends far away. */
const moveCity: ActionDef = {
  id: 'move_city',
  category: 'home',
  icon: '🌆',
  // There are two places: your home town and the big city. The bonus doesn't stack.
  label: 'Move to the big city',
  hint: `$${MOVE_COST} to move · pay +30%, costs +$60/week · you start over without a home or job`,
  hidden: (s) => s.tags.includes('big_city') || (!s.tags.includes('has_address') && s.money < MOVE_COST),
  unavailableReason: (s) => {
    if (s.tags.includes('owns_house')) return 'Sell your house first.';
    // One move a month: a move is a 12-hour day, and moving back and forth starved people.
    const since = s.day - (s.counters.moved_day ?? -999);
    if (since < 30) return `You just moved. Give it ${30 - since} more day${30 - since === 1 ? '' : 's'}.`;
    if (s.needs.food < 30 || s.needs.energy < 35) return 'Eat and rest first: moving takes all day.';
    if (s.money < MOVE_COST) return `You need $${MOVE_COST} for the move.`;
    return null;
  },
  confirm: (s) => {
    const lose: string[] = [];
    if (s.job) lose.push(`You quit your job at ${getCareer(s.job.careerId)?.employer ?? 'work'}.`);
    if (s.tags.includes('has_address')) lose.push('You give up your home (the deposit comes back).');
    lose.push('Friends and family drift a little further away.', `The move costs $${MOVE_COST}.`);
    return lose;
  },
  resolve: (s) => {
    const toCity = !s.tags.includes('big_city');
    const lease = endLeases(s);
    const career = s.job ? s.job.careerId : null;
    return {
      hours: 12,
      mode: 'awake',
      effects: {
        money: -MOVE_COST + lease.refund + (s.job?.unpaidWages ?? 0),
        removeBills: lease.removeBills,
        removeTags: [...lease.removeTags, ...ROOM_TAGS, 'has_space', ...(toCity ? [] : ['big_city']), ...(career ? [`job_${career}`] : [])],
        addTags: toCity ? ['big_city'] : [],
        setJob: null,
        // Friends stay friends, but from far away.
        closeness: { roles: ['friend', 'sibling', 'parent', 'grandparent'], delta: -20 },
        // Burgers at a petrol station on the way: you don't arrive starving.
        needs: { mood: 10, energy: -30, food: 25 },
        markDay: ['moved_day'],
      },
      text: toCity
        ? 'You load everything into a rented van and drive to the big city. Higher wages, higher everything. You need a place to live and a job, again.'
        : 'You move back to the old town. Smaller pay, smaller costs, familiar streets. Time to find a place and a job.',
    };
  },
};

const viewingHours = (s: GameState) => (s.hour < 9 || s.hour >= 19 ? 'Viewings are 9:00–19:00.' : null);

/** Neighbourhoods: where you live shapes what happens around you.
 *  Room → Eastside (rough), apartment → Midtown, Parkside / a house → nice. */
export const NICE_RENT = 1700;
export function neighbourhood(s: GameState): { id: 'rough' | 'normal' | 'nice'; name: string } {
  if (s.tags.includes('owns_house') || s.tags.includes('hood_nice')) return { id: 'nice', name: 'Parkside' };
  if (s.tags.includes('has_apartment')) return { id: 'normal', name: 'Midtown' };
  return { id: 'rough', name: 'Eastside' };
}

const rentApartment = (nice: boolean): ActionDef => {
  const rent = nice ? NICE_RENT : APT_RENT;
  return {
  id: nice ? 'rent_apartment_nice' : 'rent_apartment',
  category: 'home',
  icon: nice ? '🌳' : '🏢',
  label: nice ? `Apartment in Parkside ($${rent.toLocaleString()}/month)` : `Apartment in Midtown ($${rent.toLocaleString()}/month)`,
  hint: nice
    ? `+ $${rent.toLocaleString()} deposit · quiet, safe streets · good schools (kids learn more) · nicer neighbours`
    : `+ $${rent.toLocaleString()} deposit · needs a job or a business · room for a partner and kids`,
  // A later step: only shown once you have a room or a job (landlords want income).
  hidden: (s) =>
    (!s.tags.includes('has_address') && !hasIncome(s)) ||
    s.tags.includes('owns_house') ||
    (nice ? s.tags.includes('hood_nice') : s.tags.includes('has_apartment')),
  unavailableReason: (s) => {
    const v = viewingHours(s);
    if (v) return v;
    if (!hasIncome(s)) return 'Landlords want proof of income: a job or a business of your own.';
    if (s.tags.includes('bad_credit')) return 'Your credit check fails.';
    if (s.money < rent * 2) return `You need $${(rent * 2).toLocaleString()} (first month + deposit).`;
    return null;
  },
  resolve: (s) => {
    const lease = endLeases(s);
    const bill: Bill = {
      id: 'rent_apartment',
      label: nice ? 'Parkside rent' : 'Apartment rent',
      amount: rent,
      everyDays: 30,
      nextDueDay: s.day + 30,
      missed: 0,
      graceDays: 5,
      onDefaultRemoveTags: [...APT_TAGS, 'hood_nice'],
      onDefaultText: 'Eviction notice. Two weeks later a sheriff stands by while you carry your things to the curb.',
      annualIncrease: 0.03,
      nextIncreaseDay: s.day + 365,
    };
    return {
      hours: 3,
      mode: 'awake',
      effects: {
        money: -rent * 2 + lease.refund,
        removeBills: lease.removeBills,
        // Moving down from Parkside to Midtown loses the nice-area tag; and you're out of your parents' place.
        removeTags: nice ? ['lives_with_parent'] : ['hood_nice', 'lives_with_parent'],
        addBills: [bill],
        addTags: nice ? [...APT_TAGS, 'hood_nice'] : APT_TAGS,
        needs: { mood: nice ? 35 : 25 },
      },
      text: nice
        ? `You sign for a bright apartment in Parkside: trees on the street, a bakery on the corner, nobody shouting at night.${lease.refund ? ` Your old deposit comes back: $${lease.refund}.` : ''}`
        : `You sign for a one-bedroom apartment in Midtown with a real kitchen and a window that gets sun.${lease.refund ? ` Your old deposit comes back: $${lease.refund}.` : ''}`,
    };
  },
  };
};

function buyHouse(withMortgage: boolean): ActionDef {
  const down = Math.round(HOUSE_PRICE * DOWN_PAYMENT);
  const weekly = 380;
  const payments = Math.ceil(((HOUSE_PRICE - down) * 1.6) / weekly);
  return {
    id: withMortgage ? 'buy_house_mortgage' : 'buy_house_cash',
    category: 'home',
    icon: withMortgage ? '🏦' : '🏡',
    label: withMortgage
      ? `Buy a house with a mortgage ($${down.toLocaleString()} down)`
      : `Buy a small house ($${HOUSE_PRICE.toLocaleString()})`,
    hint: withMortgage
      ? `$${weekly}/week for ${payments} weeks · miss payments and the bank takes it`
      : 'Yours forever · property tax · passed on to your heirs',
    hidden: (s) =>
      s.tags.includes('owns_house') ||
      (!s.tags.includes('has_apartment') && s.money < down) || // not the next step yet
      (withMortgage ? s.money >= HOUSE_PRICE : s.money < down),
    unavailableReason: (s) => {
      const v = viewingHours(s);
      if (v) return v;
      if (withMortgage) {
        if (!hasIncome(s)) return 'The bank wants steady income: a job or a business.';
        if (s.tags.includes('bad_credit')) return 'The bank says no: bad credit.';
        if (s.money < down) return `You need $${down.toLocaleString()} for the down payment.`;
        return null;
      }
      return s.money < HOUSE_PRICE ? `You need $${HOUSE_PRICE.toLocaleString()}.` : null;
    },
    resolve: (s) => {
      const lease = endLeases(s);
      const bills: Bill[] = [
        {
          id: 'property_tax',
          label: 'Property tax',
          amount: 250,
          annualIncrease: 0.02,
          nextIncreaseDay: s.day + 365,
          everyDays: 30,
          nextDueDay: s.day + 30,
          missed: 0,
          graceDays: 10,
          keepOnDefault: true,
          onDefaultAddTags: ['bad_credit'],
          onDefaultRemoveTags: [],
          onDefaultText: 'Unpaid property tax: the city adds penalties and your credit takes a hit.',
        },
      ];
      if (withMortgage) {
        bills.push({
          id: 'mortgage',
          label: 'Mortgage',
          amount: weekly,
          everyDays: 7,
          nextDueDay: s.day + 7,
          missed: 0,
          graceDays: 7,
          remainingPayments: payments,
          onDefaultRemoveTags: HOUSE_TAGS,
          onDefaultAddTags: ['bad_credit'],
          onDefaultText: 'Foreclosure. The bank takes the house. Everything you paid into it is gone.',
        });
      }
      return {
        hours: 4,
        mode: 'awake',
        effects: {
          money: -(withMortgage ? down : HOUSE_PRICE) + lease.refund,
          removeBills: lease.removeBills,
          addBills: bills,
          removeTags: lease.removeTags,
          addTags: HOUSE_TAGS,
          counters: { house_value: HOUSE_PRICE - (s.counters.house_value ?? 0) },
          needs: { mood: 40 },
        },
        text: `You get the keys to a small house with a crooked fence and a garden. You stand in the empty living room for a long time.${lease.refund ? ` Deposit back: $${lease.refund}.` : ''}`,
      };
    },
  };
}

const buyCar: ActionDef = {
  id: 'buy_car',
  category: 'shop',
  icon: '🚗',
  label: `Buy a used car ($${CAR_PRICE.toLocaleString()})`,
  hint: 'Counts as a vehicle for jobs · insurance $35/week · you can sleep in it',
  hidden: (s) => s.tags.includes('has_car'),
  unavailableReason: (s) => {
    if (!s.tags.includes('has_driving_license')) return 'You need a driving license.';
    if (s.money < CAR_PRICE) return `You need $${CAR_PRICE.toLocaleString()}.`;
    return null;
  },
  resolve: (s) => ({
    hours: 2,
    mode: 'awake',
    effects: {
      money: -CAR_PRICE,
      addTags: ['has_car', 'has_vehicle'],
      addBills: [
        {
          id: 'car_insurance',
          label: 'Car insurance',
          amount: 35,
          everyDays: 7,
          nextDueDay: s.day + 7,
          missed: 0,
          graceDays: 3,
          onDefaultRemoveTags: ['has_car', ...(s.tags.includes('has_bike') ? [] : ['has_vehicle'])],
          onDefaultText: 'Your insurance lapsed. The police stop you, and the car is impounded. You never get it back.',
        },
      ],
      needs: { mood: 20 },
    },
    text: 'A twelve-year-old hatchback with 180,000 miles on it. It starts first time. You drive around the block twice just because.',
  }),
};

const sleepCar: ActionDef = {
  id: 'sleep_car',
  category: 'home',
  icon: '🚙',
  label: 'Sleep in your car',
  hint: '8 hours · free · locked doors, cramped legs',
  // With a bed at home, nobody sleeps in the car.
  hidden: (s) => !s.tags.includes('has_car') || s.tags.includes('has_bed'),
  unavailableReason: tooAwakeToSleep,
  resolve: () => ({
    hours: 8,
    mode: 'sleeping',
    effects: { needs: { health: -1, mood: -3, hygiene: -6 } },
    text: 'You recline the seat as far as it goes and crack a window. Not great. Not the street.',
  }),
};

/** The way back: same move, the other direction. */
const moveBack: ActionDef = {
  ...moveCity,
  id: 'move_back',
  icon: '🏡',
  label: 'Move back to your home town',
  hint: `$${MOVE_COST} to move · normal pay, lower costs · you start over without a home or job`,
  hidden: (s) => !s.tags.includes('big_city'),
};

export const PURCHASE_ACTIONS: ActionDef[] = [rentApartment(false), rentApartment(true), buyHouse(false), buyHouse(true), sleepCar, buyCar, moveCity, moveBack];
