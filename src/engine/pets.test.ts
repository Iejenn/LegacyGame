// Pets: adoption rules, functions, food bills, old age.

import { describe, expect, it } from 'vitest';
import { getAction } from './actions';
import { processBills } from './bills';
import { processPetsAtMidnight } from './pets';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('pets', () => {
  it('cats need a home, dogs do not', () => {
    const s = base({ hour: 12, money: 100 });
    expect(tick(s, 'adopt_cat')).toBe(s);
    expect(tick(s, 'adopt_dog').tags).toContain('has_dog');
  });

  it('shelters ban dogs', () => {
    const s = base({ hour: 19, tags: ['has_dog'], needs: { ...newGame(1).needs, energy: 30 } });
    expect(getAction('sleep_shelter')!.unavailableReason(s)).toBe('No dogs allowed at the shelter.');
  });

  it('a dog gets you more when begging', () => {
    let without = 0;
    let withDog = 0;
    for (let seed = 1; seed < 200; seed++) {
      const s = base({ hour: 12, rngState: seed });
      without += tick(s, 'beg').money - s.money;
      withDog += tick({ ...s, tags: ['has_dog'] }, 'beg').money - s.money;
    }
    expect(withDog).toBeGreaterThan(without);
  });

  it("can't afford pet food and animal services take your pet", () => {
    let s = tick(base({ hour: 12, money: 60 }), 'adopt_dog');
    for (const day of [8, 9, 10, 11]) s = processBills({ ...s, day, money: 0 });
    expect(s.tags).not.toContain('has_dog');
  });

  it('pets eventually die of old age', () => {
    let s = tick(base({ hour: 12, money: 100, tags: ['has_address'] }), 'adopt_guinea_pig');
    for (let day = 2; day < 365 * 8 && s.tags.includes('has_guinea_pig'); day++) s = processPetsAtMidnight({ ...s, day });
    expect(s.tags).not.toContain('has_guinea_pig');
    expect(s.day).toBeGreaterThan(365 * 2);
  });
});
