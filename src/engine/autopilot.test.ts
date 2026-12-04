// Skipping time with the routine.

import { describe, expect, it } from 'vitest';
import { skip } from './autopilot';
import { newGame } from './newGame';
import type { GameState } from './types';

/** Housed, employed at the warehouse, some savings. */
const settled = (seed = 1): GameState => {
  const s = newGame(seed);
  return {
    ...s,
    day: 1,
    hour: 6,
    money: 400,
    tags: [...s.tags, 'has_address', 'has_bed', 'has_shower', 'job_warehouse'],
    bills: [
      {
        id: 'rent', label: 'Rent', amount: 150, everyDays: 7, nextDueDay: 8, missed: 0, graceDays: 2,
        onDefaultRemoveTags: ['has_address'], onDefaultText: 'Evicted.',
      },
    ],
    job: { careerId: 'warehouse', level: 0, performance: 50, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0 },
  };
};

describe('skip', () => {
  it('does nothing while a choice is waiting', () => {
    const s = { ...newGame(1), pendingChoice: 'choice_found_wallet' };
    expect(skip(s, 'week')).toBe(s);
  });

  it('a week of routine: you work, get paid and keep your job', () => {
    let s = settled();
    for (let i = 0; i < 30 && s.day < 8; i++) s = s.pendingChoice ? { ...s, pendingChoice: null } : skip(s, 'week');
    expect(s.job).not.toBeNull();
    expect(s.log.some((e) => e.text.startsWith('Payday'))).toBe(true);
    expect(s.alive).toBe(true);
  });

  it('always ends with a summary line', () => {
    const s = skip(newGame(2), 'day');
    expect(s.log[s.log.length - 1].text).toMatch(/^⏩/);
  });

  it('a settled life survives a year of month-skips', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      let s = settled(seed);
      for (let i = 0; i < 200 && s.alive && s.day < 365; i++) {
        s = s.pendingChoice ? { ...s, pendingChoice: null } : skip(s, 'month');
      }
      expect(s.alive).toBe(true);
      expect(s.job).not.toBeNull();
      expect(s.tags).toContain('has_address');
    }
  });

  it('keeps the save small', () => {
    let s = settled();
    for (let i = 0; i < 100 && s.day < 365; i++) s = s.pendingChoice ? { ...s, pendingChoice: null } : skip(s, 'month');
    expect(s.log.length).toBeLessThanOrEqual(300);
  });
});
