// Spending real money: staff, a better home and car, the kids' future.
import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { tick } from './tick';
import { processSchoolAtMidnight, processStaffAtMidnight } from './wealth';
import { continueAsHeir } from './legacy';
import { feeFor } from './education';
import { COURSES } from './content';
import type { GameState, Person } from './types';

const rich = (): GameState => {
  const s = { ...newGame(21), hour: 10, money: 2_000_000 };
  return { ...tick(s, 'buy_house_cash'), pendingChoice: null, hour: 10 };
};

describe('wealth', () => {
  it('staff do their work at midnight', () => {
    let s = { ...tick(rich(), 'hire_chef'), pendingChoice: null };
    s = { ...tick(s, 'hire_cleaner'), pendingChoice: null };
    expect(s.bills.map((b) => b.id)).toEqual(expect.arrayContaining(['staff_chef', 'staff_cleaner']));
    const hungry = { ...s, needs: { ...s.needs, food: 10, hygiene: 10 } };
    const after = processStaffAtMidnight(hungry);
    expect(after.needs.food).toBe(55);
    expect(after.needs.hygiene).toBe(35);
  });

  it('a mansion trades in your house and raises the property tax', () => {
    const s = rich();
    const before = s.money;
    const m = tick(s, 'upgrade_home_mansion');
    expect(m.counters.home_tier).toBe(3);
    expect(before - m.money).toBe(1_500_000 - 55_000);
    expect(m.bills.find((b) => b.id === 'property_tax')!.amount).toBeGreaterThan(5000);
  });

  it('trust fund, college fund and private school carry over to the heir', () => {
    const kid: Person = { id: 99, name: 'Robin', bornDay: -10 * 365, role: 'child', closeness: 80, lastSeenDay: 1, livesWithYou: true, weeklyIncome: 0, metAt: 'birth' };
    let s: GameState = { ...rich(), people: [kid] };
    s = { ...tick(s, 'trust_fund_50000'), pendingChoice: null };
    s = { ...tick(s, 'college_fund'), pendingChoice: null };
    s = { ...tick(s, 'private_school'), pendingChoice: null };
    for (let w = 0; w < 160; w++) s = processSchoolAtMidnight({ ...s, day: 1 + w * 7 + 7 });
    const dead = { ...s, alive: false };
    const heir = continueAsHeir(dead, 99);
    expect(heir.tags).toContain('has_diploma');
    expect(heir.counters.college_fund).toBe(40000);
    expect(heir.log.some((e) => e.text.includes('trust fund pays out: $50,000'))).toBe(true);
    const degree = COURSES.find((c) => c.cost >= 10000)!;
    expect(feeFor(heir, degree)).toBe(Math.max(0, degree.cost - 40000));
  });
});

describe('estate and loans', () => {
  it('inheritance tax: first $100k free, 20% to $1M, 40% above', async () => {
    const { estateTax } = await import('./legacy');
    expect(estateTax(80_000)).toBe(0);
    expect(estateTax(300_000)).toBe(40_000);
    expect(estateTax(2_000_000)).toBe(180_000 + 400_000);
  });

  it('paying off the mortgage removes it and skips the interest', () => {
    const mortgage = { id: 'mortgage', label: 'Mortgage', amount: 300, everyDays: 7, nextDueDay: 8, missed: 0, graceDays: 7, remainingPayments: 200, onDefaultRemoveTags: [], onDefaultText: '' };
    const s: GameState = { ...newGame(22), hour: 10, money: 200_000, bills: [mortgage] };
    const paid = tick(s, 'payoff_mortgage');
    expect(paid.bills.some((b) => b.id === 'mortgage')).toBe(false);
    expect(s.money - paid.money).toBeLessThan(mortgage.amount * mortgage.remainingPayments!);
  });
});

describe('a business counts as income', () => {
  it('landlords accept a business owner without a job', async () => {
    const { getAction } = await import('./actions');
    const s: GameState = { ...newGame(23), hour: 10, money: 10_000, tags: [...newGame(23).tags, 'has_address'], job: null, businesses: [{ id: 'cleaning', reputation: 60, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 }] };
    expect(getAction('rent_apartment')!.unavailableReason(s)).toBeNull();
  });
});

describe('school while skipping', () => {
  // Feedback: going to class by hand 40 days in a row is a chore.
  it('skipping months gets a working student through the diploma', async () => {
    const { skip } = await import('./autopilot');
    let s: GameState = { ...newGame(1), hour: 10, money: 4000 };
    s = { ...tick(s, 'rent_room'), pendingChoice: null };
    s = { ...s, job: { careerId: 'gym', level: 0, performance: 60, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, hiredDay: 1 } as never, tags: [...s.tags, 'job_gym', 'enrolled_ged'] };
    for (let i = 0; i < 4 && !s.tags.includes('has_diploma'); i++) s = { ...skip(s, 'month'), pendingChoice: null };
    expect(s.tags).toContain('has_diploma');
  });
});

describe('splitting the estate', () => {
  it('each child gets an equal share, taxed separately', async () => {
    const { inheritanceSummary } = await import('./legacy');
    const kid = (id: number): Person => ({ id, name: `K${id}`, bornDay: -20 * 365, role: 'child', closeness: 80, lastSeenDay: 1, livesWithYou: false, weeklyIncome: 0, metAt: 'birth' });
    const one = inheritanceSummary({ ...newGame(1), money: 400_000, people: [kid(1)] });
    const two = inheritanceSummary({ ...newGame(1), money: 400_000, people: [kid(1), kid(2)] });
    expect(one.money).toBe(400_000 - 60_000);
    expect(two.money).toBe(200_000 - 20_000);
    expect(two.kids).toBe(2);
  });
});

describe('a surviving spouse inherits first', () => {
  it('the heir gets nothing now, and their share when the other parent dies', async () => {
    const { processEstateAtMidnight } = await import('./estate');
    const kid: Person = { id: 99, name: 'Robin', bornDay: -20 * 365, role: 'child', closeness: 80, lastSeenDay: 1, livesWithYou: false, weeklyIncome: 0, metAt: 'birth' };
    const wife: Person = { id: 50, name: 'Sara Grant', bornDay: -50 * 365, role: 'spouse', closeness: 80, lastSeenDay: 1, livesWithYou: true, weeklyIncome: 0, metAt: 'a bar' };
    const dead: GameState = { ...rich(), money: 500_000, people: [kid, wife], alive: false };
    const heir = continueAsHeir(dead, 99);
    // Mum keeps the estate, but you live at home and get a start.
    expect(heir.money).toBe(50_000);
    expect(heir.tags).toContain('has_address');
    expect(heir.tags).not.toContain('owns_house');
    expect(heir.counters.estate_held_by).toBe(50);
    // Mum passes away.
    const after = processEstateAtMidnight({ ...heir, people: heir.people.filter((p) => p.id !== 50) });
    expect(after.money).toBe(50_000 + 450_000 - 70_000);
    expect(after.tags).toContain('owns_house');
    expect(after.counters.estate_held_by).toBe(0);
  });
});

describe('living off your businesses', () => {
  it('a retired life does hobbies, not begging, while skipping', async () => {
    const { skip } = await import('./autopilot');
    let s: GameState = { ...rich(), money: 300_000, skills: { ...rich().skills, guitar: 200 }, tags: [...rich().tags, 'has_guitar'] };
    s = { ...tick(s, 'retire'), pendingChoice: null };
    expect(s.tags).toContain('retired');
    s = { ...skip(s, 'week'), pendingChoice: null };
    const summary = s.log.filter((e) => e.text.startsWith('Your routine')).map((e) => e.text).join(' ');
    expect(summary).not.toMatch(/begged|day labour/);
  });

  it('financially free when businesses pay the bills', async () => {
    const { financiallyFree } = await import('./income');
    const s: GameState = { ...rich(), businesses: [{ id: 'restaurant', reputation: 90, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 }] };
    expect(financiallyFree(s)).toBe(true);
    expect(financiallyFree({ ...s, businesses: [] })).toBe(false);
  });
});

describe('growing a business', () => {
  it('a chain with staff makes far more than one location', async () => {
    const { businessWeek } = await import('./business');
    const { BUSINESSES } = await import('./content');
    const def = BUSINESSES.find((d) => d.id === 'food_truck')!;
    const base = { id: 'food_truck', reputation: 80, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 };
    const one = businessWeek(rich(), def, base).profit;
    const chain = businessWeek(rich(), def, { ...base, size: 3, staff: 5, marketing: 1 }).profit;
    const understaffed = businessWeek(rich(), def, { ...base, size: 3, staff: 0 }).profit;
    expect(chain).toBeGreaterThan(one * 5);
    expect(understaffed).toBeLessThan(chain);
  });

  it('grow, hire and set prices from the business picker', () => {
    let s: GameState = { ...rich(), businesses: [{ id: 'cleaning', reputation: 70, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 }] };
    s = { ...tick(s, 'biz_grow_cleaning'), pendingChoice: null, hour: 10 };
    s = { ...tick(s, 'biz_hire_cleaning'), pendingChoice: null, hour: 10 };
    s = { ...tick(s, 'biz_price_premium_cleaning'), pendingChoice: null, hour: 10 };
    expect(s.businesses[0]).toMatchObject({ size: 2, staff: 1, price: 'premium' });
  });
});

describe('new content', () => {
  it('new hobbies, careers and businesses are playable', async () => {
    const { getAction } = await import('./actions');
    const s: GameState = { ...rich(), hour: 14, tags: [...rich().tags, 'has_console', 'has_chess_set'] };
    for (const id of ['practice_gaming', 'practice_chess', 'practice_dance', 'practice_cooking']) expect(getAction(id), id).toBeDefined();
    expect(tick(s, 'practice_gaming').skills.gaming ?? 0).toBeGreaterThan(0);
    for (const id of ['apply_kitchen', 'apply_hospital', 'apply_software', 'apply_band', 'biz_buy_coffee_bar', 'biz_buy_construction']) expect(getAction(id), id).toBeDefined();
  });
});

describe('the very rich', () => {
  it('giving makes the family respected and lifts the dynasty score', async () => {
    const { recordLife, dynastyScore } = await import('./dynasty');
    const s: GameState = { ...rich(), money: 3_000_000 };
    const before = dynastyScore(s);
    const gave = { ...tick(s, 'donate_1m'), pendingChoice: null };
    expect(gave.counters.donated).toBe(1_000_000);
    expect(recordLife(gave).respected).toBe(true);
    expect(dynastyScore(gave)).toBeGreaterThan(before);
  });

  it('an island lifts your mood every night; a jet means a holiday every month', async () => {
    const { processLuxuryAtMidnight } = await import('./wealth');
    const { getAction } = await import('./actions');
    const s: GameState = { ...rich(), money: 50_000_000, needs: { ...rich().needs, mood: 50 } };
    const island = { ...tick(s, 'buy_private_island'), pendingChoice: null };
    expect(processLuxuryAtMidnight(island).needs.mood).toBeGreaterThan(island.needs.mood);
    const jet = { ...tick({ ...island, hour: 10 }, 'buy_private_jet'), pendingChoice: null, counters: { ...island.counters, vacation_day: s.day - 40 } };
    expect(getAction('trip_beach')!.unavailableReason({ ...jet, money: 10_000 })).toBeNull();
  });
});

describe('heirs from v0.14 who started on the street', () => {
  it('the surviving parent calls them home once', async () => {
    const { processEstateAtMidnight } = await import('./estate');
    const mum: Person = { id: 50, name: 'Sara Grant', bornDay: -50 * 365, role: 'parent', closeness: 60, lastSeenDay: 1, livesWithYou: false, weeklyIncome: 0, metAt: 'home' };
    const s: GameState = { ...newGame(30), money: 15, people: [mum], counters: { ...newGame(30).counters, estate_held_by: 50, estate_money: 1_000_000, estate_house_value: 300_000 } };
    const once = processEstateAtMidnight(s);
    expect(once.money).toBe(15 + 100_000);
    expect(once.tags).toContain('has_address');
    expect(processEstateAtMidnight(once).money).toBe(once.money);
  });
});

describe('skills and heirs', () => {
  it('only the parent\'s strongest skill carries over', () => {
    const kid: Person = { id: 99, name: 'Robin', bornDay: -20 * 365, role: 'child', closeness: 80, lastSeenDay: 1, livesWithYou: false, weeklyIncome: 0, metAt: 'birth' };
    const dead: GameState = { ...rich(), skills: { guitar: 5000, tech: 3000, cooking: 2000 }, people: [kid], alive: false };
    const heir = continueAsHeir(dead, 99);
    expect(heir.skills.guitar).toBe(500);
    expect(heir.skills.tech ?? 0).toBe(0);
    expect(heir.skills.cooking ?? 0).toBe(0);
  });
});

describe('skip summary', () => {
  it('a month skip reports money by kind that adds up', async () => {
    const { skip } = await import('./autopilot');
    let s: GameState = { ...newGame(1), hour: 10, money: 4000 };
    s = { ...tick(s, 'rent_room'), pendingChoice: null };
    s = { ...s, job: { careerId: 'gym', level: 0, performance: 60, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, hiredDay: 1 } as never, tags: [...s.tags, 'job_gym'] };
    const after = skip(s, 'month');
    const r = after.lastSkip!;
    expect(r.flows.reduce((n, f) => n + f.amount, 0)).toBe(r.moneyTo - r.moneyFrom);
    expect(r.flows.find((f) => f.id === 'pay')!.amount).toBeGreaterThan(0);
    expect(after.ledger).toBeUndefined();
  });
});
