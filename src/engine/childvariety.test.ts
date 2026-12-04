// Childhood variety: different lives get different moments, every age has choices.
import { describe, expect, it } from 'vitest';
import { answerMoment, focusesFor, liveYear, MOMENTS, nextYear, startChildhood } from './childhood';
import { newGame } from './newGame';

const live = (seed: number) => {
  let s = startChildhood(newGame(seed), 0);
  const moments: string[] = [];
  for (let i = 0; i < 30 && s.childhood; i++) {
    const options = focusesFor(s.childhood.age);
    s = liveYear(s, options[i % options.length].id);
    if (s.childhood?.moment) {
      moments.push(s.childhood.moment);
      s = answerMoment(s, i % 2);
    }
    s = nextYear(s);
  }
  return moments;
};

describe('childhood variety', () => {
  it('has at least two focuses and three moments at every age', () => {
    for (let age = 0; age < 18; age++) {
      expect(focusesFor(age).length).toBeGreaterThanOrEqual(2);
      expect(MOMENTS.filter((m) => age >= m.ages[0] && age <= m.ages[1]).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('different lives get different moments, and a moment nearly every year', () => {
    const runs = [1, 2, 3, 4, 5, 6].map(live);
    expect(new Set(runs.map((r) => r.slice(0, 4).join())).size).toBeGreaterThan(3);
    for (const r of runs) expect(r.length).toBeGreaterThanOrEqual(15);
  });

  it('the divorce moment is rare', () => {
    const runs = Array.from({ length: 40 }, (_, i) => live(100 + i));
    const divorces = runs.filter((r) => r.includes('divorce')).length;
    expect(divorces).toBeLessThan(25);
  });
});
