// Apartment, house, mortgage, car.

import { describe, expect, it } from 'vitest';
import { processBills } from './bills';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Job } from './types';

const job: Job = { careerId: 'warehouse', level: 0, performance: 50, startedLevelDay: 1, lastShiftDay: 1, missedShifts: 0, unpaidWages: 0 };
const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('homes', () => {
  it('an apartment needs a job', () => {
    const s = base({ hour: 10, money: 5000 });
    expect(tick(s, 'rent_apartment')).toBe(s);
    expect(tick({ ...s, job }, 'rent_apartment').tags).toContain('has_apartment');
  });

  it('moving to an apartment ends the room lease and returns the deposit', () => {
    let s = tick(base({ hour: 10, money: 400 }), 'rent_room');
    s = tick({ ...s, hour: 10, money: 3000, job }, 'rent_apartment');
    expect(s.bills.map((b) => b.id)).toEqual(['rent_apartment']);
    expect(s.money).toBe(3000 - 2200 + 150);
  });

  it('buying a house with cash: no rent, just property tax', () => {
    const s = tick(base({ hour: 10, money: 60000 }), 'buy_house_cash');
    expect(s.tags).toContain('owns_house');
    expect(s.bills.map((b) => b.id)).toEqual(['property_tax']);
  });

  it('miss the mortgage and the bank takes the house', () => {
    let s = tick(base({ hour: 10, money: 12000, job }), 'buy_house_mortgage');
    expect(s.tags).toContain('owns_house');
    for (let day = 8; day <= 16; day++) s = processBills({ ...s, day, money: 0 });
    expect(s.tags).not.toContain('owns_house');
    expect(s.tags).toContain('bad_credit');
  });
});

describe('car', () => {
  it('needs a license, counts as a vehicle, and you can sleep in it', () => {
    const s = base({ hour: 10, money: 5000 });
    expect(tick(s, 'buy_car')).toBe(s);
    const owner = tick({ ...s, tags: ['has_driving_license'] }, 'buy_car');
    expect(owner.tags).toEqual(expect.arrayContaining(['has_car', 'has_vehicle']));
    const slept = tick({ ...owner, needs: { ...owner.needs, energy: 30 } }, 'sleep_car');
    expect(slept.needs.energy).toBeGreaterThan(30);
  });
});
