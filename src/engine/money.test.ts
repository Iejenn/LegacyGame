// Investments and businesses.

import { describe, expect, it } from 'vitest';
import { getAction } from './actions';
import { processBusinessesAtMidnight } from './business';
import { balance, moveMoney, netWorth, processMoneyAtMidnight } from './money';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('money', () => {
  it('savings need an address; moving money is instant and clamped', () => {
    const s = base({ money: 500 });
    expect(moveMoney(s, 'savings', 100)).toBe(s);
    const housed = { ...s, tags: ['has_address'] };
    const saved = moveMoney(housed, 'savings', 1000);
    expect(balance(saved, 'savings')).toBe(500);
    expect(saved.money).toBe(0);
    expect(moveMoney(saved, 'savings', -200).money).toBe(200);
  });

  it('savings grow and never shrink; the index fund grows on average', () => {
    let s = base({ tags: ['has_address', 'has_phone'], counters: { acct_savings: 10000, acct_index: 10000 } });
    for (let day = 2; day <= 365 * 20; day++) s = processMoneyAtMidnight({ ...s, day });
    expect(balance(s, 'savings')).toBeGreaterThan(15000);
    expect(balance(s, 'index')).toBeGreaterThan(15000);
  });

  it('net worth counts cash, accounts and the house, minus debts', () => {
    const s = base({ money: 100, tags: ['owns_house'], counters: { acct_savings: 900, house_value: 50000 } });
    expect(netWorth(s)).toBe(51000);
  });
});

describe('businesses', () => {
  const dogPerson = () => base({ hour: 10, money: 1000, tags: ['has_dog', 'has_phone'] });

  it('starting one needs the right things', () => {
    expect(getAction('biz_buy_food_truck')!.unavailableReason(base({ money: 9000 }))).toMatch(/food handler/);
    const s = tick(dogPerson(), 'biz_buy_dog_walking');
    expect(s.businesses.map((b) => b.id)).toEqual(['dog_walking']);
    expect(s.money).toBe(500);
  });

  it('a cared-for business makes money and gains reputation; neglect costs reputation', () => {
    let s = tick(dogPerson(), 'biz_buy_dog_walking');
    const worked = processBusinessesAtMidnight({ ...s, day: 8, businesses: s.businesses.map((b) => ({ ...b, daysWorked: 3, reputation: 90 })) });
    expect(worked.money).toBeGreaterThan(s.money);
    expect(worked.businesses[0].reputation).toBeGreaterThan(90);
    s = processBusinessesAtMidnight({ ...s, day: 8 });
    expect(s.businesses[0].reputation).toBeLessThan(40);
  });

  it("can't cover a loss and it goes bankrupt", () => {
    const s = base({
      day: 8,
      money: 0,
      businesses: [{ id: 'restaurant', reputation: 0, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 }],
    });
    const after = processBusinessesAtMidnight(s);
    expect(after.businesses).toHaveLength(0);
    expect(after.tags).toContain('bad_credit');
  });

  it('working there and selling it', () => {
    let s = tick(dogPerson(), 'biz_buy_dog_walking');
    s = tick({ ...s, hour: 8 }, 'biz_work_dog_walking');
    expect(s.businesses[0].daysWorked).toBe(1);
    expect(getAction('biz_work_dog_walking')!.unavailableReason({ ...s, hour: 9 })).toMatch(/Already/);
    const sold = tick({ ...s, hour: 10 }, 'biz_sell_dog_walking');
    expect(sold.businesses).toHaveLength(0);
    expect(sold.money).toBeGreaterThan(s.money);
  });
});
