// Career rules: hiring, shifts, payday, no-shows, promotion gates.

import { homeless } from './testing';
import { describe, expect, it } from 'vitest';
import { applicationsLeft, processJobAtMidnight, promotionBlockers } from './careers';
import { passHours } from './needs';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Job } from './types';

const job = (over: Partial<Job> = {}): Job => ({
  careerId: 'warehouse',
  level: 0,
  performance: 50,
  startedLevelDay: 1,
  lastShiftDay: 1,
  missedShifts: 0,
  unpaidWages: 0,
  ...over,
});

const employed = (over: Partial<GameState> = {}): GameState => ({
  ...newGame(1),
  money: 25,
  tags: ['has_address', 'job_warehouse'],
  job: job(),
  ...over,
});

describe('careers', () => {
  // v0.15: no more leads; you apply straight from the job list, 3 times a week.
  it('you can apply anywhere you qualify, from the list', () => {
    const s = { ...newGame(1), day: 2, hour: 10, tags: ['has_address'] };
    expect(tick(s, 'apply_warehouse')).not.toBe(s);
  });

  it('ValueMart still needs an address', () => {
    const s = { ...homeless(newGame(1)), day: 2, hour: 10 };
    expect(tick(s, 'apply_retail')).toBe(s);
  });

  it('three applications a week, new ones on Monday', () => {
    // Applying to places that turn you down uses one application each.
    let s = { ...newGame(5), day: 2, hour: 10, tags: ['has_address'], needs: { ...newGame(5).needs, hygiene: 70 } };
    expect(applicationsLeft(s)).toBe(3);
    for (const id of ['apply_warehouse', 'apply_diner', 'apply_trades']) s = { ...tick({ ...s, hour: 10, job: null }, id), pendingChoice: null };
    expect(applicationsLeft(s)).toBe(0);
    const tired = { ...s, hour: 10, job: null };
    expect(tick(tired, 'apply_mechanic')).toBe(tired);
    expect(applicationsLeft({ ...s, day: 8 })).toBe(3); // Monday
  });

  it('you can apply any day between 8:00 and 20:00', () => {
    const sunday = { ...newGame(5), day: 7, hour: 19, tags: ['has_address'] };
    expect(tick(sunday, 'apply_warehouse')).not.toBe(sunday);
    const late = { ...sunday, hour: 21 };
    expect(tick(late, 'apply_warehouse')).toBe(late);
  });

  it('a diner shift ending at midnight is not a no-show', () => {
    let s = employed({ day: 2, hour: 16, tags: ['job_diner'], job: job({ careerId: 'diner', lastShiftDay: 1 }) });
    s = tick(s, 'work_shift'); // 16:00 → 00:00
    expect(s.hour).toBe(0);
    expect(s.job!.missedShifts).toBe(0);
    expect(s.job!.unpaidWages).toBe(62);
  });

  it('a shift adds wages that are paid on Friday night', () => {
    let s = tick(employed({ day: 5, hour: 7 }), 'work_shift'); // Friday
    expect(s.job!.unpaidWages).toBe(80);
    s = passHours(s, 24 - s.hour, 'awake'); // to Saturday 00:00
    expect(s.job!.unpaidWages).toBe(0);
    expect(s.money).toBe(25 + 80 - 8); // $8 tax; nothing above essentials, so no lifestyle spend
  });

  it('weekend has no shifts', () => {
    const s = employed({ day: 6, hour: 7 });
    expect(tick(s, 'work_shift')).toBe(s);
  });

  it('three missed workdays gets you fired, with final pay', () => {
    let s = employed({ job: job({ unpaidWages: 140 }) });
    for (const day of [3, 4, 5]) s = processJobAtMidnight({ ...s, day });
    expect(s.job).toBeNull();
    expect(s.tags).not.toContain('job_warehouse');
    expect(s.money).toBe(25 + 140);
  });

  it('showing up resets the no-show counter', () => {
    let s = processJobAtMidnight(employed({ day: 3 }));
    expect(s.job!.missedShifts).toBe(1);
    s = tick({ ...s, hour: 7 }, 'work_shift');
    expect(s.job!.missedShifts).toBe(0);
  });

  it('forklift driver needs the certificate', () => {
    const s = employed({ day: 40, job: job({ performance: 80 }) });
    expect(promotionBlockers(s)).toEqual(['a forklift certificate']);
    expect(promotionBlockers({ ...s, tags: [...s.tags, 'has_forklift_cert'] })).toEqual([]);
  });

  it('regional manager needs a degree, so the ladder has a ceiling', () => {
    const s = employed({ day: 3000, skills: { leadership: 5000 }, job: job({ level: 4, performance: 95 }) });
    expect(promotionBlockers(s)).toEqual(['a college degree']);
  });
});
