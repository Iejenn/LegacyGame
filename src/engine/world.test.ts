// World events: they happen, they end, and they change the rules.

import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { catchChance } from './crime';
import { CRIMES } from './content';
import { currentWorldEvent, processWorldAtMidnight, WORLD_EVENTS, worldMod } from './world';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });
const during = (id: string, over: Partial<GameState> = {}) =>
  base({ ...over, counters: { world_event: WORLD_EVENTS.findIndex((e) => e.id === id) + 1, world_until: 999 } });

describe('world events', () => {
  it('roughly every four months something happens', () => {
    let s = base();
    let started = 0;
    for (let day = 2; day < 365 * 5; day++) {
      const before = currentWorldEvent(s);
      s = processWorldAtMidnight({ ...s, day });
      if (!before && currentWorldEvent(s)) started++;
    }
    expect(started).toBeGreaterThan(5);
    expect(started).toBeLessThan(25);
  });

  it('events end on time', () => {
    const s = processWorldAtMidnight({ ...during('heatwave'), counters: { world_event: 3, world_until: 10 }, day: 11 });
    expect(currentWorldEvent(s)).toBeNull();
  });

  it('a crackdown makes crime riskier', () => {
    const crime = CRIMES[0];
    expect(catchChance(during('crackdown'), crime)).toBeGreaterThan(catchChance(base(), crime));
  });

  it('modifiers default to neutral', () => {
    expect(worldMod(base(), 'gigPay')).toBe(1);
    expect(worldMod(during('recession'), 'gigPay')).toBe(0.7);
  });
});
