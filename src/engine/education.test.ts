// Education: enrol, attend classes, graduate; student loans.

import { describe, expect, it } from 'vitest';
import { processBills } from './bills';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('education', () => {
  it('enrolling costs money and opens classes', () => {
    const s = tick(base({ day: 1, hour: 10, money: 400 }), 'enrol_ged');
    expect(s.money).toBe(100);
    expect(s.tags).toContain('enrolled_ged');
  });

  it('a degree needs a diploma first', () => {
    const s = base({ day: 1, hour: 10, money: 20000 });
    expect(tick(s, 'enrol_degree')).toBe(s);
  });

  it('finishing all classes gives the diploma', () => {
    let s = base({ hour: 17, tags: ['enrolled_ged'], counters: { edu_ged: 39 } });
    s = tick(s, 'class_ged');
    expect(s.tags).toContain('has_diploma');
    expect(s.tags).not.toContain('enrolled_ged');
  });

  it('one class per day', () => {
    const s = tick(base({ hour: 17, tags: ['enrolled_ged'] }), 'class_ged');
    expect(tick({ ...s, hour: 18 }, 'class_ged').counters.edu_ged).toBe(1);
  });

  it('a student loan needs an address and becomes a weekly bill that ends', () => {
    const s = base({ day: 1, hour: 10, money: 0 });
    expect(tick(s, 'loan_ged')).toBe(s);
    let loaned = tick({ ...s, tags: ['has_address'] }, 'loan_ged');
    const bill = loaned.bills.find((b) => b.id === 'loan_ged')!;
    expect(bill.amount).toBe(25);
    loaned = { ...loaned, money: 10000, bills: [{ ...bill, remainingPayments: 1, nextDueDay: 2 }] };
    loaned = processBills({ ...loaned, day: 2 });
    expect(loaned.bills).toHaveLength(0);
  });

  it('defaulting on a loan ruins your credit but the debt stays', () => {
    let s = tick(base({ day: 1, hour: 10, money: 0, tags: ['has_address'] }), 'loan_ged');
    for (const day of [8, 9, 10, 11]) s = processBills({ ...s, day, money: 0 });
    expect(s.tags).toContain('bad_credit');
    const loan = s.bills.find((b) => b.id === 'loan_ged')!;
    expect(loan.amount).toBe(25); // no compounding
    expect(loan.remainingPayments).toBeGreaterThan(15); // missed + late fee added to the end
  });
});
