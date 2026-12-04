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
  money: 25,
  tags: ['has_address', 'job_warehouse'],
  job: job(),
  ...over,
});

describe('careers', () => {
  it('you can only apply where you have a lead', () => {
    const s = { ...newGame(1), day: 2, hour: 10, tags: ['has_address'] };
    expect(tick(s, 'apply_warehouse')).toBe(s);
  });

  // (The warehouse hires homeless people now; ValueMart still wants an address.)
  it('ValueMart still needs an address, even with a lead', () => {
    const s = { ...newGame(1), day: 2, hour: 10, leads: [{ careerId: 'retail', expiresDay: 4 }] };
    expect(tick(s, 'apply_retail')).toBe(s);
  });

  it('notice board gives 1 lead, newspaper 2, phone 3 — once a day each', () => {
    let s = { ...newGame(3), day: 2, hour: 10, money: 50, tags: ['has_phone'] };
    // Random events can interrupt; this test is only about leads.
    s = { ...tick(s, 'search_board'), pendingChoice: null };
    expect(s.leads).toHaveLength(1);
    expect(tick(s, 'search_board')).toBe(s); // already checked today
    s = { ...tick(s, 'search_newspaper'), pendingChoice: null };
    expect(s.leads).toHaveLength(3);
    s = { ...tick(s, 'search_phone'), pendingChoice: null };
    expect(s.leads).toHaveLength(6); // 1 + 2 + 3, never the same employer twice
    expect(new Set(s.leads.map((l) => l.careerId)).size).toBe(6);
  });

  it('offers are for today only', () => {
    let s = tick({ ...newGame(3), day: 2, hour: 10 }, 'search_board');
    expect(s.leads).toHaveLength(1);
    s = processJobAtMidnight({ ...s, day: 3 });
    expect(s.leads).toHaveLength(0);
  });

  it('you can apply any day between 8:00 and 20:00', () => {
    const sunday = { ...newGame(5), day: 7, hour: 19, tags: ['has_address'], leads: [{ careerId: 'warehouse', expiresDay: 7 }] };
    expect(tick(sunday, 'apply_warehouse').leads).toHaveLength(0); // interview happened
    const late = { ...sunday, hour: 21 };
    expect(tick(late, 'apply_warehouse')).toBe(late);
  });

  it('an interview uses up the lead, hired or not', () => {
    const start = {
      ...newGame(5),
      day: 2,
      hour: 10,
      tags: ['has_address'],
      leads: [{ careerId: 'warehouse', expiresDay: 4 }],
    };
    expect(tick(start, 'apply_warehouse').leads).toHaveLength(0);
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
