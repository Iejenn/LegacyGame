// Engine tests. Because tick() is pure and seeded, these are fast and exact.

import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { tick } from './tick';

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
    const start = { ...newGame(1), hour: 10 };
    const s = tick(start, 'buy_sleeping_bag');
    expect(s.inventory).toContain('sleeping_bag');
    expect(s.tags).toContain('has_sleeping_bag');
    expect(s.money).toBe(10);
  });

  it('you eventually die if you only ever beg', () => {
    let s = newGame(7);
    for (let i = 0; i < 500 && s.alive; i++) s = tick(s, 'beg');
    expect(s.alive).toBe(false);
    expect(s.causeOfDeath).toBeTruthy();
  });

  it('does nothing after death', () => {
    const dead = { ...newGame(1), alive: false };
    expect(tick(dead, 'beg')).toBe(dead);
  });
});
