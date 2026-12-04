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
