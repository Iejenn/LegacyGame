// Career rules: hiring, shifts, payday, no-shows, promotion gates.

import { describe, expect, it } from 'vitest';
import { processJobAtMidnight, promotionBlockers } from './careers';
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
  tags: ['has_address', 'job_warehouse'],
  job: job(),
  ...over,
});

describe('careers', () => {
  it('needs an address to apply', () => {
    const s = { ...newGame(1), day: 2, hour: 10 };
    expect(tick(s, 'apply_warehouse')).toBe(s);
  });

  it('a shift adds wages that are paid on Friday night', () => {
    let s = tick(employed({ day: 5, hour: 7 }), 'work_shift'); // Friday
    expect(s.job!.unpaidWages).toBe(70);
    s = passHours(s, 24 - s.hour, 'awake'); // to Saturday 00:00
    expect(s.job!.unpaidWages).toBe(0);
    expect(s.money).toBe(25 + 70);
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
    const s = employed({ day: 2000, skills: { leadership: 5000 }, job: job({ level: 4, performance: 95 }) });
    expect(promotionBlockers(s)).toEqual(['a college degree']);
  });
});
