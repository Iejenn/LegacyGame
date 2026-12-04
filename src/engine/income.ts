// Weekly income at a glance: what comes in (job, businesses, rentals, a
// partner) and what goes out (bills, living costs). When the money that comes
// in without a job covers your costs, you're financially free and can retire.

import { expectedProfit } from './business';
import { BUSINESSES, getCareer } from './content';
import { weeklyLivingCosts } from './economy';
import type { ActionDef } from './actions';
import type { GameState } from './types';

export interface WeeklyIncome {
  job: number;
  businesses: number;
  household: number;
  bills: number;
  living: number;
  /** Money that comes in without you working a job. */
  passive: number;
  costs: number;
}

export function weeklyIncome(s: GameState): WeeklyIncome {
  const career = s.job ? getCareer(s.job.careerId) : undefined;
  const job = career ? (career.levels[s.job!.level]?.payPerShift ?? 0) * 5 : 0;
  const businesses = s.businesses.reduce((sum, b) => {
    const def = BUSINESSES.find((d) => d.id === b.id);
    return sum + (def ? expectedProfit(s, def, b) : 0);
  }, 0);
  const household = s.people.filter((p) => p.livesWithYou).reduce((sum, p) => sum + (p.weeklyIncome ?? 0), 0);
  // Every bill as a weekly amount (rent, mortgage, tax, insurance, staff...).
  const bills = Math.round(s.bills.reduce((sum, b) => sum + (b.amount * 7) / (b.everyDays || 7), 0));
  const living = weeklyLivingCosts(s).reduce((sum, c) => sum + c.amount, 0);
  return { job, businesses, household, bills, living, passive: businesses + household, costs: bills + living };
}

/** Passive income covers your costs (with a small margin for groceries). */
export const financiallyFree = (s: GameState) => {
  const w = weeklyIncome(s);
  return w.businesses > 0 && w.passive >= w.costs + 60;
};

/** Monday midnight: count the weeks in a row you've been financially free. */
export function processFreedomAtMidnight(s: GameState): GameState {
  if ((s.day - 1) % 7 !== 0) return s;
  const weeks = financiallyFree(s) ? (s.counters.free_weeks ?? 0) + 1 : 0;
  let st: GameState = { ...s, counters: { ...s.counters, free_weeks: weeks } };
  if (weeks === 4 && s.job && !s.tags.includes('retired')) {
    st = {
      ...st,
      log: [...st.log, { day: st.day, hour: st.hour, kind: 'event', text: '🌴 For a month now, your businesses have paid all your bills. You could quit your job and retire (Work tab).' }],
    };
  }
  return st;
}

export const RETIRE_ACTIONS: ActionDef[] = [
  {
    id: 'retire',
    category: 'work',
    icon: '🌴',
    label: 'Retire',
    hint: 'Stop working: skipping time goes to hobbies, friends and family instead of shifts',
    // Only once it's a realistic option: a business, or real savings.
    hidden: (s) => s.tags.includes('retired') || (s.businesses.length === 0 && s.money < 100_000),
    unavailableReason: (s) => {
      if (financiallyFree(s) || s.money >= 250_000) return null;
      return 'Not yet: your businesses need to cover your bills, or have $250,000 saved.';
    },
    confirm: (s) => [
      ...(s.job ? [`You leave ${getCareer(s.job.careerId)?.employer ?? 'your job'} for good.`] : []),
      'You can always take a job again later.',
    ],
    resolve: (s) => ({
      hours: 2,
      mode: 'awake',
      effects: {
        ...(s.job ? { setJob: null, money: s.job.unpaidWages, removeTags: [getCareer(s.job.careerId)!.jobTag] } : {}),
        addTags: ['retired'],
        needs: { mood: 30 },
      },
      text: 'You hand in your badge, clear your desk and walk out into the sunshine. Your time is yours now.',
    }),
  },
];
