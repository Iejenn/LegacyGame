// Childhood variety: different lives get different moments, every age has choices.
import { describe, expect, it } from 'vitest';
import { answerMoment, finishChildhood, focusesFor, liveYear, MOMENTS, nextYear, startChildhood } from './childhood';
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

describe('moving out', () => {
  const grow = (s: ReturnType<typeof newGame>, toAge: number) => {
    while (s.childhood && s.childhood.age < toAge) {
      s = liveYear(s, 'study');
      if (s.childhood?.moment) s = answerMoment(s, 0);
      s = nextYear(s);
    }
    return s;
  };

  // v0.15.1: adult life starts at 18, at home with your parents; moving out happens in the Home app.
  it('a new life from birth starts adult life at 18, living with the parents', () => {
    const s = grow(startChildhood(newGame(7), 0), 30);
    expect(s.childhood).toBeUndefined();
    expect(s.startAge).toBe(18);
    expect(s.tags).toContain('lives_with_parent');
    expect(s.bills.some((b) => b.id === 'board')).toBe(true);
  });

  it('Rags to riches from birth: on your own at 18', () => {
    const s = grow(startChildhood(newGame(7, 'broke'), 0), 30);
    expect(s.tags).not.toContain('lives_with_parent');
    expect(s.tags).not.toContain('has_address');
  });

  it('skipping as a new life starts you at 18 with $250', () => {
    const s = finishChildhood(startChildhood(newGame(9), 3), true);
    expect(s.startAge).toBe(18);
    expect(s.money).toBe(250);
  });
});
