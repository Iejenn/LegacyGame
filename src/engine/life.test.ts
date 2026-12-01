// Age, birthdays, dates and food.

import { describe, expect, it } from 'vitest';
import { ageOn } from './age';
import { shortDate } from './calendar';
import { passHours } from './needs';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('age and dates', () => {
  it('day 1 is Monday 1 March', () => {
    expect(shortDate(1)).toBe('Mon 1 Mar');
    expect(shortDate(31)).toBe('Wed 31 Mar');
    expect(shortDate(32)).toBe('Thu 1 Apr');
  });

  it('every life starts aged 18–26', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newGame(seed);
      expect(s.startAge).toBeGreaterThanOrEqual(18);
      expect(s.startAge).toBeLessThanOrEqual(26);
    }
  });

  it('you age one year on your birthday', () => {
    const s = base({ startAge: 20, birthdayDoy: 61 }); // 3 March = day 3
    expect(ageOn(s, 2)).toBe(20);
    expect(ageOn(s, 3)).toBe(21);
    expect(ageOn(s, 3 + 364)).toBe(21);
    expect(ageOn(s, 3 + 365)).toBe(22);
  });

  it('a birthday shows up in the log at midnight', () => {
    const s = passHours(base({ day: 2, hour: 20, startAge: 20, birthdayDoy: 61 }), 5, 'awake');
    expect(s.log.some((e) => e.text.startsWith('🎂 Today you turn 21'))).toBe(true);
  });
});

describe('food', () => {
  it('cooking needs a kitchen and groceries', () => {
    const s = base({ hour: 12, needs: { ...newGame(1).needs, food: 30 } });
    expect(tick(s, 'cook_home')).toBe(s);
    const home = { ...s, tags: ['has_kitchen'], money: 100 };
    const stocked = tick(home, 'buy_groceries');
    expect(stocked.counters.groceries).toBe(7);
    const fed = tick(stocked, 'cook_home');
    expect(fed.counters.groceries).toBe(6);
    expect(fed.needs.food).toBeGreaterThan(stocked.needs.food);
  });

  it('soup kitchen only at meal times', () => {
    const s = base({ hour: 15, needs: { ...newGame(1).needs, food: 30 } });
    expect(tick(s, 'soup_kitchen')).toBe(s);
    expect(tick({ ...s, hour: 12 }, 'soup_kitchen').needs.food).toBeGreaterThan(30);
  });

  it('restaurants turn you away when you look rough', () => {
    const s = base({ hour: 19, money: 100, needs: { ...newGame(1).needs, hygiene: 20, food: 30 } });
    expect(tick(s, 'restaurant')).toBe(s);
  });
});
