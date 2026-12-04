// Ageing, old-age death and continuing as an heir.

import { describe, expect, it } from 'vitest';
import { ageOn, maxHealth, processAgingAtMidnight, yearlyDeathChance } from './age';
import { continueAsHeir, heirs } from './legacy';
import { newGame } from './newGame';
import { addPerson } from './people';
import type { GameState } from './types';

// No starting family here: these tests count people from scratch.
const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], people: [], counters: { clothes_day: 1 }, ...over });

describe('ageing', () => {
  it('health ceiling drops after 45', () => {
    expect(maxHealth(30)).toBe(100);
    expect(maxHealth(65)).toBe(72);
    expect(maxHealth(100)).toBe(30);
  });

  it('old-age death risk grows with age', () => {
    expect(yearlyDeathChance(40)).toBe(0);
    expect(yearlyDeathChance(70)).toBeCloseTo(0.02);
    expect(yearlyDeathChance(90)).toBeGreaterThan(0.15);
  });

  it('everyone dies eventually, mostly between 70 and 100', () => {
    const ages: number[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      let s = { ...newGame(seed), startAge: 60 };
      for (let day = 2; s.alive && day < 365 * 60; day++) s = processAgingAtMidnight({ ...s, day });
      expect(s.alive).toBe(false);
      ages.push(ageOn(s, s.day));
    }
    const avg = ages.reduce((a, b) => a + b, 0) / ages.length;
    expect(avg).toBeGreaterThan(75);
    expect(avg).toBeLessThan(95);
  });
});

describe('legacy', () => {
  const dead = () => {
    let s = base({ day: 9000, money: 10000, alive: false, causeOfDeath: 'old age', tags: ['owns_house', 'has_address', 'has_space'] });
    s = addPerson(s, { name: 'Lily', role: 'child', closeness: 80, metAt: 'birth', age: 25 });
    s = addPerson(s, { name: 'Finn', role: 'child', closeness: 80, metAt: 'birth', age: 6 });
    s = { ...s, skills: { cooking: 1000 }, bills: [{ id: 'property_tax', label: 'Property tax', amount: 250, everyDays: 30, nextDueDay: 9010, missed: 0, graceDays: 10, onDefaultRemoveTags: [], onDefaultText: '' }] };
    return s;
  };

  it('children are your heirs', () => {
    expect(heirs(dead()).map((c) => c.name)).toEqual(['Lily', 'Finn']);
  });

  it('the heir inherits money, the house and some skills', () => {
    const s = continueAsHeir(dead(), 1);
    expect(s.alive).toBe(true);
    expect(s.name.startsWith('Lily')).toBe(true);
    expect(s.money).toBe(5000); // $10k split between Lily and Finn, under the tax-free $100k
    expect(s.tags).toContain('owns_house');
    expect(s.skills.cooking).toBe(100); // only the strongest skill runs in the family, at 10%
    expect(s.generation).toBe(2);
    expect(s.people.find((p) => p.name === 'Finn')?.role).toBe('sibling');
    expect(ageOn(s, s.day)).toBe(25);
  });

  it('a young heir takes over at 18', () => {
    const parent = dead();
    const s = continueAsHeir(parent, 2);
    expect(ageOn(s, s.day)).toBe(18);
    expect(s.day).toBe(parent.day + 12 * 365);
  });

  it('only works once you are dead', () => {
    const alive = { ...dead(), alive: true };
    expect(continueAsHeir(alive, 1)).toBe(alive);
  });
});
