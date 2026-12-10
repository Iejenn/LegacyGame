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
  it('every pet needs your own place; a horse needs a house', () => {
    const s = base({ hour: 12, money: 10000 });
    expect(tick(s, 'adopt_cat')).toBe(s);
    expect(tick(s, 'adopt_dog')).toBe(s);
    const housed = { ...s, tags: ['has_address'] };
    expect(tick(housed, 'adopt_dog').tags).toContain('has_dog');
    expect(tick(housed, 'adopt_horse')).toBe(housed);
    expect(tick({ ...housed, tags: ['has_address', 'owns_house'] }, 'adopt_horse').tags).toContain('has_horse');
  });

  it('new pets: each can be adopted and cared for', () => {
    for (const id of ['rabbit', 'goldfish', 'snake', 'bearded_dragon', 'parrot']) {
      const s = tick(base({ hour: 12, money: 1000, tags: ['has_address'] }), `adopt_${id}`);
      expect(s.tags, id).toContain(`has_${id}`);
      expect(getAction(`pet_${id}`)!.unavailableReason(s), id).toBeNull();
    }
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
    let s = tick(base({ hour: 12, money: 60, tags: ['has_address'] }), 'adopt_dog');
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

describe('pets and your parents', () => {
  it('no pets while you live with your parents', () => {
    const s = { ...newGame(2), hour: 12, money: 500 };
    expect(s.tags).toContain('lives_with_parent');
    expect(tick(s, 'adopt_cat')).toBe(s);
  });
});
