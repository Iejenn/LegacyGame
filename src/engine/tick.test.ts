// Engine tests. Because tick() is pure and seeded, these are fast and exact.

import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { resolveChoice, tick } from './tick';

describe('tick', () => {
  it('advances the clock by the action length', () => {
    const s = tick(newGame(1), 'beg');
    expect(s.hour).toBe(16);
  });

  it('same seed + same actions = same life', () => {
    const play = () => ['beg', 'beg', 'eat_cheap', 'beg'].reduce(tick, newGame(42));
    expect(play()).toEqual(play());
  });

  it('refuses unavailable actions (engine is the source of truth)', () => {
    const start = newGame(1); // 14:00, day labour only runs 6–9
    expect(tick(start, 'day_labour')).toBe(start);
  });

  it('buying an item grants its tags', () => {
    const start = { ...newGame(1), hour: 10, money: 25 };
    const s = tick(start, 'buy_sleeping_bag');
    expect(s.inventory).toContain('sleeping_bag');
    expect(s.tags).toContain('has_sleeping_bag');
    expect(s.money).toBe(10);
  });

  it('you eventually die if you only ever beg', () => {
    let s = newGame(7);
    for (let i = 0; i < 500 && s.alive; i++) {
      // Choice events pause the game; always pick the last (safe) option.
      s = s.pendingChoice ? resolveChoice(s, 1) : tick(s, 'beg');
    }
    expect(s.alive).toBe(false);
    expect(s.causeOfDeath).toBeTruthy();
  });

  it('does nothing after death', () => {
    const dead = { ...newGame(1), alive: false };
    expect(tick(dead, 'beg')).toBe(dead);
  });
});

describe('choices', () => {
  const withChoice = (id: string) => ({ ...newGame(1), pendingChoice: id });

  it('nothing else can happen while a choice is waiting', () => {
    const s = withChoice('choice_found_wallet');
    expect(tick(s, 'beg')).toBe(s);
  });

  it('picking an option applies it and clears the pause', () => {
    const s = resolveChoice(withChoice('choice_found_wallet'), 0); // keep the cash
    expect(s.pendingChoice).toBeNull();
    expect(s.money).toBe(withChoice('choice_found_wallet').money + 60);
  });

  it('locked options cannot be picked', () => {
    const broke = { ...withChoice('choice_dennis_goods'), money: 0 };
    expect(resolveChoice(broke, 0)).toBe(broke);
  });
});

describe('random starts', () => {
  it('every life gets a background and two different traits', () => {
    for (let seed = 1; seed < 50; seed++) {
      const s = newGame(seed);
      expect(s.backgroundId).toBeTruthy();
      expect(new Set(s.traitIds).size).toBe(2);
      expect(s.traitIds).not.toEqual(expect.arrayContaining(['optimist', 'gloomy']));
    }
  });

  it('different seeds give different starts', () => {
    const starts = new Set(Array.from({ length: 30 }, (_, i) => {
      const s = newGame(i + 1);
      return `${s.backgroundId}/${s.traitIds.join(',')}`;
    }));
    expect(starts.size).toBeGreaterThan(20);
  });
});
