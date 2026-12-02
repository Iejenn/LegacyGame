// Housing + rent: the first real money sink, so worth pinning down.

import { describe, expect, it } from 'vitest';
import { processBills } from './bills';
import { newGame } from './newGame';
import { tick } from './tick';

const richAt = (hour: number, money: number) => ({ ...newGame(1), hour, money });

describe('housing', () => {
  it('renting a room costs rent + deposit and gives an address', () => {
    const s = tick(richAt(10, 400), 'rent_room');
    expect(s.money).toBe(400 - 110 - 110); // first week + deposit
    expect(s.tags).toContain('has_address');
    expect(s.bills.map((b) => b.id)).toEqual(['rent']);
    expect(s.bills[0].nextDueDay).toBe(8);
  });

  it('landlords refuse you when you look rough', () => {
    const start = { ...richAt(10, 400), needs: { ...newGame(1).needs, hygiene: 20 } };
    expect(tick(start, 'rent_room')).toBe(start);
  });

  it('rent is charged automatically on the due day', () => {
    let s = tick(richAt(10, 400), 'rent_room');
    s = { ...s, day: 8, money: 200 };
    s = processBills(s);
    expect(s.money).toBe(90);
    expect(s.bills[0].nextDueDay).toBe(15);
  });

  it('you get evicted after the grace days run out', () => {
    let s = tick(richAt(10, 400), 'rent_room');
    s = { ...s, money: 0 };
    for (const day of [8, 9, 10]) s = processBills({ ...s, day });
    expect(s.tags).not.toContain('has_address');
    expect(s.bills).toEqual([]);
  });

  it('paying late resets the missed counter', () => {
    let s = tick(richAt(10, 400), 'rent_room');
    s = processBills({ ...s, day: 8, money: 0 });
    expect(s.bills[0].missed).toBe(1);
    s = processBills({ ...s, day: 9, money: 150 });
    expect(s.bills[0].missed).toBe(0);
    expect(s.tags).toContain('has_address');
  });

  it('the motel needs $40', () => {
    const broke = { ...richAt(22, 30), needs: { ...newGame(1).needs, energy: 30 } };
    expect(tick(broke, 'sleep_motel')).toBe(broke);
    const s = tick({ ...broke, money: 50 }, 'sleep_motel');
    expect(s.money).toBe(10);
  });

  it('shelter only checks in during the evening', () => {
    const noon = { ...richAt(12, 0), needs: { ...newGame(1).needs, energy: 30 } };
    expect(tick(noon, 'sleep_shelter')).toBe(noon);
  });
});
