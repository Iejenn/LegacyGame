// Cost of living: tax, weekly costs, rent rises, medical bills, wear and tear.

import { describe, expect, it } from 'vitest';
import { processBills } from './bills';
import { incomeTax, processEconomyAtMidnight, weeklyLivingCosts } from './economy';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('economy', () => {
  it('income tax is progressive', () => {
    expect(incomeTax(100)).toBe(10);
    expect(incomeTax(350)).toBe(20 + 33);
    expect(incomeTax(1150)).toBe(20 + 132 + 112);
  });

  it('living costs depend on how you live', () => {
    const total = (s: GameState) => weeklyLivingCosts(s).reduce((a, c) => a + c.amount, 0);
    expect(total(base())).toBe(0);
    expect(total(base({ tags: ['has_address'] }))).toBe(25);
    expect(total(base({ tags: ['has_address', 'owns_house', 'has_phone', 'has_car'] }))).toBe(180);
  });

  it('living costs are charged on Mondays', () => {
    const s = processEconomyAtMidnight(base({ day: 8, money: 100, tags: ['has_address'] }));
    expect(s.money).toBe(75);
  });

  it('rent goes up after a year', () => {
    let s = tick(base({ hour: 10, money: 400, needs: { ...newGame(1).needs, hygiene: 80 } }), 'rent_room');
    const bill = s.bills[0];
    s = processBills({ ...s, day: bill.nextIncreaseDay!, money: 1000, bills: [{ ...bill, nextDueDay: bill.nextIncreaseDay! }] });
    expect(s.bills[0].amount).toBe(113); // $110 + 3%
  });

  it('things wear out: with the cash a new one is bought for you, without it it is gone', () => {
    const bought = tick(base({ hour: 10, money: 1000 }), 'buy_bike');
    expect(bought.tags).toContain('has_bike');
    const replaced = processEconomyAtMidnight({ ...bought, day: bought.day + 5 * 365 + 1 });
    expect(replaced.tags).toContain('has_bike');
    expect(replaced.log.some((l) => l.text.includes('wore out, so you got a new one (−$60)'))).toBe(true);
    expect(replaced.money).toBeLessThanOrEqual(bought.money - 60);
    expect(replaced.counters.bought_bike).toBe(bought.day + 5 * 365 + 1);
    const broke = processEconomyAtMidnight({ ...bought, money: 10, day: bought.day + 5 * 365 + 1 });
    expect(broke.tags).not.toContain('has_bike');
    expect(broke.inventory).not.toContain('bike');
  });

  it('your phone never wears out: every app lives on it', () => {
    const s = processEconomyAtMidnight({ ...newGame(1), day: 1 + 10 * 365 });
    expect(s.tags).toContain('has_phone');
    expect(s.inventory).toContain('phone');
  });

  it('clothes wear out and new ones fix it', () => {
    // Too broke for automatic new clothes ($60):
    let s = processEconomyAtMidnight(base({ day: 300, money: 10 }));
    expect(s.tags).toContain('worn_clothes');
    s = tick({ ...s, hour: 10, money: 100 }, 'buy_clothes');
    expect(s.tags).not.toContain('worn_clothes');
  });

  it('getting sick happens, and insurance makes it cheaper', () => {
    let uninsured = 0;
    let insured = 0;
    let events = 0;
    for (let day = 2; day < 4000; day++) {
      // Fresh clothes, so only illness costs money here.
      const fresh = { day, money: 10000, startAge: 50 };
      const a = processEconomyAtMidnight({ ...base(fresh), counters: { ...base(fresh).counters, clothes_day: day } });
      const b = processEconomyAtMidnight({ ...base({ ...fresh, tags: ['has_health_insurance'] }), counters: { ...base(fresh).counters, clothes_day: day } });
      if (a.money < 10000) events++;
      uninsured += 10000 - a.money;
      insured += 10000 - b.money;
    }
    expect(events).toBeGreaterThan(5);
    expect(insured).toBeLessThan(uninsured / 5);
  });
});

describe('clothes', () => {
  it('worn clothes are replaced when you have $60, otherwise you look shabby', () => {
    const s = { ...newGame(1), counters: { ...newGame(1).counters, clothes_day: 1 } };
    const rich = processEconomyAtMidnight({ ...s, money: 500, day: 1 + 240 });
    expect(rich.tags).not.toContain('worn_clothes');
    expect(rich.counters.clothes_day).toBe(241);
    const poor = processEconomyAtMidnight({ ...s, money: 10, day: 1 + 240 });
    expect(poor.tags).toContain('worn_clothes');
  });
});
