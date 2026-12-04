// v0.10: names, family, network, new careers, crime life, big city, event chains.

import { describe, expect, it } from 'vitest';
import { conditionsPass } from './conditions';
import { CAREERS } from './content';
import { processCrimeAtMidnight } from './crime';
import { interact } from './people';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Job } from './types';

const job = (over: Partial<Job> = {}): Job => ({
  careerId: 'security', level: 1, performance: 80, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 100, ...over,
});

describe('v0.10', () => {
  it('lives get varied names and a family', () => {
    const names = new Set(Array.from({ length: 30 }, (_, i) => newGame(i * 101).name));
    expect(names.size).toBeGreaterThan(25);
    const withFamily = Array.from({ length: 30 }, (_, i) => newGame(i * 101)).filter((s) => s.people.some((p) => p.role === 'parent'));
    expect(withFamily.length).toBeGreaterThan(20);
  });

  it('a friend who works somewhere can get you a referral lead', () => {
    let s: GameState = { ...newGame(5), people: [], counters: { clothes_day: 1 }, hour: 12, day: 3 };
    s = {
      ...s,
      people: [{ id: 1, name: 'Ava Kim', role: 'friend', closeness: 60, bornDay: -9000, lastSeenDay: 3, livesWithYou: false, weeklyIncome: 0, metAt: 'work', occupation: 'retail' }],
    };
    const after = interact(s, 1, 'job_tip');
    expect(after.leads.find((l) => l.careerId === 'retail')?.source).toBe('referral');
    // And not again next week.
    expect(interact({ ...after, day: 10 }, 1, 'job_tip')).toEqual({ ...after, day: 10 });
  });

  it('27 careers, and branches point at real careers', () => {
    expect(CAREERS.length).toBe(27); // v0.14: chef, hospital nurse, software developer, musician
    for (const c of CAREERS) for (const b of c.branches ?? []) expect(CAREERS.some((x) => x.id === b.to), `${c.id}→${b.to}`).toBe(true);
  });

  it('a senior guard can switch to the police academy', () => {
    const s: GameState = {
      ...newGame(5), day: 10, hour: 10,
      tags: ['has_address', 'job_security', 'has_diploma', 'has_driving_license'], job: job(),
    };
    const after = tick(s, 'branch_security_police');
    expect(after.job?.careerId).toBe('police');
    expect(after.tags).toContain('job_police');
    expect(after.tags).not.toContain('job_security');
  });

  it('released prisoners are on probation and must check in', () => {
    let s: GameState = { ...newGame(5), day: 20, counters: { jail_until: 20 } };
    s = processCrimeAtMidnight(s);
    expect(s.counters.probation_until).toBe(80);
    s = processCrimeAtMidnight({ ...s, day: 30 }); // 10 days without checking in
    expect(s.counters.jail_until).toBe(37);
  });

  it('moving to the big city raises pay and ends your lease', () => {
    const s: GameState = { ...newGame(5), day: 10, hour: 10, money: 3000, tags: ['has_address', 'has_kitchen'] };
    const after = tick(s, 'move_city');
    expect(after.tags).toContain('big_city');
    expect(after.tags).not.toContain('has_address');
  });

  it('event chains: daysSince and minCounter', () => {
    const s: GameState = { ...newGame(5), day: 200, counters: { startup_day: 40, rep_drugs: 30 } };
    expect(conditionsPass(s, { daysSince: { startup_day: 150 } })).toBe(true);
    expect(conditionsPass(s, { daysSince: { startup_day: 170 } })).toBe(false);
    expect(conditionsPass(s, { minCounter: { rep_drugs: 25 } })).toBe(true);
  });
});

describe('year skip', () => {
  it('runs up to a year, decides for you, and only stops for big things', async () => {
    const { skip } = await import('./autopilot');
    let s: GameState = {
      ...newGame(3), money: 500, tags: ['has_address', 'has_kitchen', 'has_bed', 'job_retail'],
      job: { careerId: 'retail', level: 0, performance: 60, startedLevelDay: 1, lastShiftDay: 1, missedShifts: 0, unpaidWages: 0 },
    };
    s = skip(s, 'year');
    expect(s.pendingChoice).toBeNull();
    expect(s.day).toBeGreaterThan(30); // not stopped by small stuff
    expect(s.day).toBeLessThanOrEqual(1 + 366);
  });
});
