// Playtest round 2 (v0.9): rent timing, promotion odds, alarm, goals.

import { homeless } from './testing';
import { describe, expect, it } from 'vitest';
import { paydayOnOrAfter } from './calendar';
import { processJobAtMidnight, promotionChance } from './careers';
import { checkMilestones, suggestedGoals } from './goals';
import { setAlarm } from './housing';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Job } from './types';

const job = (over: Partial<Job> = {}): Job => ({
  careerId: 'retail', level: 0, performance: 80, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, ...over,
});
const base = (over: Partial<GameState> = {}): GameState => ({ ...homeless(newGame(1)), ...over });

describe('v0.9', () => {
  it('rent is due on a payday midnight, at least a week out', () => {
    for (let day = 1; day <= 14; day++) {
      const due = paydayOnOrAfter(day, 7);
      expect(due - day).toBeGreaterThanOrEqual(7);
      expect(due - day).toBeLessThan(14);
      expect((due - 1) % 7).toBe(5); // Saturday
    }
  });

  it('payday says what is left after this week\'s rent and bills', () => {
    const s = base({
      day: 13, money: 0, tags: ['has_address', 'job_retail'], job: job({ unpaidWages: 350 }),
      bills: [{ id: 'rent', label: 'Rent', amount: 110, everyDays: 7, nextDueDay: 13, missed: 0, graceDays: 2, onDefaultRemoveTags: [], onDefaultText: '' }],
    });
    const after = processJobAtMidnight(s);
    expect(after.log.at(-1)!.text).toMatch(/Rent and bills this week: \$\d+, so \$\d+ left over/);
  });

  it('promotion odds rise every review you wait', () => {
    const s = base({ job: job() });
    const first = promotionChance(s);
    expect(promotionChance(base({ job: job({ reviewsWaited: 2 }) }))).toBeCloseTo(first + 0.1);
    expect(promotionChance(base({ job: job({ reviewsWaited: 60 }) }))).toBeCloseTo(Math.min(1, first * 3));
  });

  it('the alarm cuts sleep short', () => {
    let s = base({ hour: 1, needs: { food: 80, energy: 20, hygiene: 80, health: 90, mood: 50 } });
    s = setAlarm(s, 5);
    const after = tick(s, 'sleep_rough');
    expect(after.hour).toBe(5);
    expect(after.log.some((e) => e.text.includes('alarm wakes you at 5:00'))).toBe(true);
  });

  it('goals start with a room and a job; milestones are logged once', () => {
    const s = base();
    expect(suggestedGoals(s).map((g) => g.id).slice(0, 2)).toEqual(['room', 'job']);
    const housed = checkMilestones({ ...s, tags: [...s.tags, 'has_address'] });
    expect(housed.counters.ms_first_room).toBe(s.day);
    expect(checkMilestones(housed).log.length).toBe(housed.log.length);
  });
});
