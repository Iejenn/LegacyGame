// v0.11: parenting, dynasty, health, neighbourhoods, majors, personalities, eras, meta.

import { describe, expect, it } from 'vitest';
import { yearOf, monthOf } from './calendar';
import { dynastyScore, upbringingGifts } from './dynasty';
import { automation } from './era';
import { maxHealthFor, processHealthAtMidnight } from './health';
import { continueAsHeir } from './legacy';
import { ACHIEVEMENTS, applyChallenge, recordHistory } from './meta';
import { addPerson, interact } from './people';
import { neighbourhood } from './purchases';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState, Person } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(5), people: [], counters: { clothes_day: 1 }, ...over });
const kid = (over: Partial<Person> = {}): Person => ({
  id: 1, name: 'Mo', role: 'child', closeness: 80, bornDay: -6 * 365, lastSeenDay: 0, livesWithYou: true, weeklyIncome: 0, metAt: 'birth', ...over,
});

describe('v0.11', () => {
  it('reading together adds to the child\'s upbringing; lots of it gives a trait', () => {
    const s = base({ day: 10, hour: 18, people: [kid()] });
    const after = interact(s, 1, 'read_together');
    expect(after.people[0].upbringing?.reading).toBe(1);
    expect(upbringingGifts(kid({ upbringing: { reading: 45 } })).traitIds).toContain('quick_learner');
  });

  it('a neglected child refuses to inherit; a loved one carries the family line', () => {
    let s = addPerson(base({ day: 9000 }), { name: 'Iris', role: 'child', closeness: 5, metAt: 'birth', age: 20 });
    s = addPerson(s, { name: 'Tom', role: 'child', closeness: 70, metAt: 'birth', age: 18 });
    s = { ...s, alive: false, causeOfDeath: 'test' };
    const iris = s.people.find((p) => p.name === 'Iris')!;
    const tom = s.people.find((p) => p.name === 'Tom')!;
    expect(continueAsHeir(s, iris.id)).toBe(s); // refuses
    const heir = continueAsHeir(s, tom.id);
    expect(heir.lineage).toHaveLength(1);
    expect(heir.lineage![0].name).toBe(s.name);
    expect(dynastyScore(heir)).toBeGreaterThan(0);
  });

  it('years of fast food make you overweight, which lowers max health', () => {
    let s = base({ day: 7 * 200 + 1, counters: { habit_junk: 80, weeks_junk: 103 } });
    const before = maxHealthFor(s);
    s = processHealthAtMidnight(s);
    expect(s.tags).toContain('cond_overweight');
    expect(maxHealthFor(s)).toBe(before - 10);
  });

  it('neighbourhoods follow your housing', () => {
    expect(neighbourhood(base()).id).toBe('rough');
    expect(neighbourhood(base({ tags: ['has_apartment'] })).id).toBe('normal');
    expect(neighbourhood(base({ tags: ['has_apartment', 'hood_nice'] })).id).toBe('nice');
  });

  it('a nurse needs a nursing degree, not just any degree', async () => {
    const { getCareer } = await import('./content');
    const rn = getCareer('care')!.levels.find((l) => l.title === 'Registered nurse')!;
    expect(rn.requiresTags).toContain('has_degree_nursing');
  });

  it('calendar years and eras: automation comes later in the century', () => {
    expect(yearOf(1)).toBe(2026);
    expect(monthOf(1)).toBe(3);
    expect(automation(base({ day: 1 }), 'retail')).toBe(0);
    expect(automation(base({ day: 365 * 20 }), 'retail')).toBeGreaterThan(0);
    expect(automation(base({ day: 365 * 40 }), 'care')).toBe(0);
  });

  it('challenges and history', () => {
    expect(applyChallenge(base({ money: 25 }), 'broke').money).toBe(0);
    expect(applyChallenge(base({ people: [kid()] }), 'alone').people).toHaveLength(0);
    const clean = applyChallenge(base({ hour: 12 }), 'clean');
    expect(tick(clean, 'crime_pickpocket')).toBe(clean);
    expect(recordHistory(base({ day: 8 })).history).toHaveLength(1); // day 8 is a Monday
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);
  });
});
