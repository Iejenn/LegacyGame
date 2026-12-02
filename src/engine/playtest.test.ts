// Fixes from the first outside playtest (v0.8).

import { describe, expect, it } from 'vitest';
import { getAction } from './actions';
import { interviewChance, processJobAtMidnight } from './careers';
import { conditionsPass } from './conditions';
import { getStorylet } from './content';
import { passHours } from './needs';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Job } from './types';

const job = (over: Partial<Job> = {}): Job => ({
  careerId: 'warehouse', level: 0, performance: 50, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, ...over,
});
const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), ...over });
// Day 2 is a Tuesday in this calendar (day 1 = Mon 1 Mar).
const why = (s: GameState, id: string) => getAction(id)!.unavailableReason(s);

describe('playtest fixes', () => {
  it('on the day you are hired, work says when you start instead of "already worked"', () => {
    const s = base({ day: 2, hour: 16, tags: ['has_address', 'job_warehouse'], job: job({ hiredDay: 2, lastShiftDay: 1 }) });
    expect(why(s, 'work_shift')).toMatch(/next workday/);
    // ...and the hire day is not a no-show.
    const next = processJobAtMidnight({ ...s, day: 3, hour: 0 });
    expect(next.job!.missedShifts).toBe(0);
  });

  it('hired early on the hire day, you can work that same day', () => {
    const s = base({ day: 2, hour: 7, needs: { ...newGame(1).needs, food: 80, energy: 80 }, tags: ['has_address', 'job_warehouse'], job: job({ hiredDay: 2, lastShiftDay: 1 }) });
    expect(why(s, 'work_shift')).toBeNull();
  });

  it('starving at home is not "on the street"', () => {
    const s = base({ needs: { food: 0, energy: 80, hygiene: 80, health: 2, mood: 50 }, tags: ['has_address'] });
    expect(passHours(s, 2, 'awake').causeOfDeath).toBe('You starved to death at home.');
  });

  it('a near-stranger does not ask you to speak at their wedding', () => {
    const w = getStorylet('ch_friend_wedding')!;
    const person = (closeness: number) =>
      [{ id: 1, name: 'Jade', role: 'friend', closeness, metAt: 'x', bornDay: -9000, lastSeenDay: 1, livesWithYou: false, weeklyIncome: 0 }] as GameState['people'];
    expect(conditionsPass(base({ people: person(15) }), w.when)).toBe(false);
    expect(conditionsPass(base({ people: person(70) }), w.when)).toBe(true);
  });

  it('interview odds go up when you are clean and happy', () => {
    const rough = interviewChance(base({ needs: { food: 50, energy: 50, hygiene: 20, health: 80, mood: 10 } }));
    const fresh = interviewChance(base({ needs: { food: 50, energy: 50, hygiene: 100, health: 80, mood: 90 } }));
    expect(fresh).toBeGreaterThan(rough + 0.3);
  });

  it('you can apply while employed and switch jobs', () => {
    const s = base({
      day: 2, hour: 10, money: 50, needs: { food: 80, energy: 80, hygiene: 100, health: 90, mood: 100 },
      tags: ['has_address', 'job_warehouse'], job: job({ unpaidWages: 160 }),
      leads: [{ careerId: 'retail', expiresDay: 2 }],
    });
    expect(why(s, 'apply_retail')).toBeNull();
    // Try seeds until one interview goes well.
    for (let seed = 1; seed < 40; seed++) {
      const after = tick({ ...s, rngState: seed }, 'apply_retail');
      if (after.job?.careerId === 'retail') {
        expect(after.tags).not.toContain('job_warehouse');
        expect(after.money).toBe(50 + 160); // last wages, no advance
        return;
      }
    }
    throw new Error('never hired');
  });

  it('too weak to work: no 8-hour shift on an empty stomach at low health', () => {
    const s = base({ day: 2, hour: 7, needs: { food: 5, energy: 80, hygiene: 80, health: 40, mood: 50 }, tags: ['has_address', 'job_warehouse'], job: job() });
    expect(why(s, 'work_shift')).toMatch(/too weak/);
  });

  it('health warnings say why before it is too late', () => {
    const s = base({ needs: { food: 0, energy: 80, hygiene: 80, health: 52, mood: 50 }, hour: 10 });
    const after = tick(s, 'wait');
    expect(after.log.some((e) => e.text.includes('Health falling') && e.text.includes('Food is at 0'))).toBe(true);
  });

  it("evening classes can't be booked around a late shift", () => {
    const s = base({ day: 2, hour: 10, money: 1000, tags: ['has_address', 'job_diner'], job: job({ careerId: 'diner' }) });
    expect(why(s, 'enrol_ged')).toMatch(/shift runs 16:00/);
  });
});
