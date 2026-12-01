// Content check: every event is well-formed and every choice resolves.

import { describe, expect, it } from 'vitest';
import { ACTIONS } from './actions';
import { STORYLETS } from './content';
import { newGame } from './newGame';
import { addPerson } from './people';
import { choiceBlocker, fillNames, resolveChoice } from './tick';
import type { GameState } from './types';

const actionIds = new Set(ACTIONS.map((a) => a.id));

function richLife(): GameState {
  let s: GameState = { ...newGame(3), money: 50000, day: 400, tags: ['has_phone', 'has_dog', 'has_pet', 'has_address', 'job_warehouse'] };
  s = addPerson(s, { name: 'Maya', role: 'spouse', closeness: 80, metAt: 'a bar', age: 30 });
  s = addPerson(s, { name: 'Lily', role: 'child', closeness: 70, metAt: 'birth', age: 12 });
  s = addPerson(s, { name: 'Leon', role: 'friend', closeness: 50, metAt: 'work', age: 28 });
  return s;
}

describe('storylets', () => {
  it('every choice event has at least one option with no requirements', () => {
    for (const st of STORYLETS.filter((x) => x.choices)) {
      expect(st.choices!.some((c) => !c.requires), st.id).toBe(true);
    }
  });

  it('ids are unique', () => {
    const ids = STORYLETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('afterAction only names real actions', () => {
    for (const s of STORYLETS) {
      for (const a of s.when.afterAction ?? []) expect(actionIds.has(a), `${s.id}: ${a}`).toBe(true);
    }
  });

  it('every choice of every event resolves, and names get filled in', () => {
    for (const st of STORYLETS.filter((x) => x.choices)) {
      st.choices!.forEach((choice, i) => {
        if (choiceBlocker(richLife(), choice) !== null) return; // locked options are fine
        for (const seed of [1, 2, 3, 4]) {
          const s = { ...richLife(), pendingChoice: st.id, rngState: seed };
          const after = resolveChoice(s, i);
          expect(after.pendingChoice, `${st.id} option ${i}`).toBeNull();
          expect(after.log[after.log.length - 1].text).not.toMatch(/\{(partner|child|friend|pet)\}/);
        }
      });
      expect(fillNames(richLife(), st.text)).not.toMatch(/\{(partner|child|friend|pet)\}/);
    }
  });
});
