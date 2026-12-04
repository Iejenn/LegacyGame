// Relationships: meeting, closeness, dating, moving in, babies, decay.

import { describe, expect, it } from 'vitest';
import { addPerson, interact, processPeopleAtMidnight } from './people';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

// No starting family here: these tests count people from scratch.
const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], people: [], counters: { clothes_day: 1 }, ...over });
const withFriend = (closeness: number, over: Partial<GameState> = {}) =>
  addPerson(base(over), { name: 'Maya', role: 'friend', closeness, metAt: 'a bar', age: 25 });

describe('people', () => {
  it('going out can introduce you to someone', () => {
    let met = 0;
    for (let seed = 1; seed < 40; seed++) {
      const s = tick(base({ hour: 20, money: 100, rngState: seed }), 'go_out_bar');
      if (s.people.length) met++;
    }
    expect(met).toBeGreaterThan(8);
  });

  it('hanging out raises closeness', () => {
    const s = { ...withFriend(20, { hour: 12, money: 50 }), day: 2 }; // met yesterday
    const after = interact(s, 1, 'hang_out');
    expect(after.people[0].closeness).toBeGreaterThan(20);
    expect(after.money).toBe(40);
  });

  it("you can't ask out someone you barely know", () => {
    const s = withFriend(20, { hour: 12 });
    expect(interact(s, 1, 'ask_out')).toBe(s);
  });

  it('moving in needs space (an apartment or house)', () => {
    let s = withFriend(90, { hour: 12 });
    s = { ...s, people: s.people.map((p) => ({ ...p, role: 'partner' as const })) };
    expect(interact(s, 1, 'move_in')).toBe(s);
    const moved = interact({ ...s, tags: ['has_space'] }, 1, 'move_in');
    expect(moved.people[0].livesWithYou).toBe(true);
  });

  it('a baby is born on the due date, with a childcare bill', () => {
    let s = withFriend(90, { day: 100 });
    s = { ...s, counters: { ...s.counters, baby_due: 100, baby_parent: 1 } };
    s = processPeopleAtMidnight(s);
    const child = s.people.find((p) => p.role === 'child')!;
    expect(child).toBeTruthy();
    expect(s.bills.some((b) => b.id.startsWith('childcare_'))).toBe(true);
  });

  it('neglected friends drift away; neglected partners leave', () => {
    let s = withFriend(6, { day: 1 });
    s = addPerson(s, { name: 'Leon', role: 'dating', closeness: 22, metAt: 'an app', age: 27 });
    s = processPeopleAtMidnight({ ...s, day: 15 }); // a Monday, two weeks unseen
    expect(s.people.find((p) => p.name === 'Maya')).toBeTruthy(); // 6 → 2, still there
    expect(s.people.find((p) => p.name === 'Leon')!.role).toBe('ex');
  });
});
