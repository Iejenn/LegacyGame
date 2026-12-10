import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { addPerson } from './people';
import { passHours } from './needs';
import { finishChildhood } from './childhood';
import { addMessage, markRead, openText, processTextsAtMidnight, replyBlocker, replyText, unreadCount, withPhone } from './wazzapp';
import type { GameState } from './types';

function withFriend(): { s: GameState; id: number } {
  const s = addPerson(newGame(7), { name: 'Leon Berg', role: 'friend', closeness: 50, metAt: 'work', age: 25 });
  return { s, id: s.people[s.people.length - 1].id };
}

describe('wazzapp', () => {
  it('every new life leaves home with a phone', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = newGame(seed);
      expect(s.tags).toContain('has_phone');
      expect(s.inventory).toContain('phone');
    }
  });

  it('old saves without a phone get one, children do not', () => {
    const old = { ...newGame(1), tags: [], inventory: [] };
    expect(withPhone(old).tags).toContain('has_phone');
    const kid = { ...old, childhood: {} as GameState['childhood'] };
    expect(withPhone(kid).tags).not.toContain('has_phone');
  });

  it('leaving home after a childhood gives you a phone', () => {
    const s = finishChildhood({ ...newGame(2), tags: [], inventory: [], childhood: { age: 18, fresh: true, focus: {} } as unknown as GameState['childhood'] });
    expect(s.tags).toContain('has_phone');
  });

  it('people text you over time', () => {
    let { s } = withFriend();
    s = { ...s, messages: [] };
    for (let d = 0; d < 30; d++) s = processTextsAtMidnight({ ...s, day: s.day + 1 });
    const theirs = (s.messages ?? []).filter((m) => m.from === 'them');
    expect(theirs.length).toBeGreaterThan(3);
    expect(theirs.length).toBeLessThan(25);
  });

  it('answering brings you closer, once per text, and costs no time', () => {
    const { s: base, id } = withFriend();
    const s = addMessage(base, { personId: id, from: 'them', text: 'drinks?', unread: true, open: true });
    expect(unreadCount(s, id)).toBe(1);
    const after = replyText(s, id, 'reply');
    expect(after.people.find((p) => p.id === id)!.closeness).toBe(53);
    expect(after.hour).toBe(s.hour);
    expect(unreadCount(after, id)).toBe(0);
    expect(openText(after, id)).toBeUndefined();
    expect(replyBlocker(after, id, 'reply')).not.toBeNull();
    expect(replyText(after, id, 'reply')).toBe(after);
  });

  it('a money request: send it or say no', () => {
    const { s: base, id } = withFriend();
    const s = addMessage({ ...base, money: 30 }, { personId: id, from: 'them', text: 'spot me $50?', open: true, asks: 50 });
    expect(replyBlocker(s, id, 'reply')).not.toBeNull();
    expect(replyBlocker(s, id, 'send')).toMatch(/\$50/);
    const no = replyText(s, id, 'decline');
    expect(no.people.find((p) => p.id === id)!.closeness).toBe(48);
    const rich = replyText({ ...s, money: 100 }, id, 'send');
    expect(rich.money).toBe(50);
    expect(rich.people.find((p) => p.id === id)!.closeness).toBe(58);
  });

  it('reading a chat clears its badge', () => {
    const { s: base, id } = withFriend();
    const s = addMessage(base, { personId: id, from: 'them', text: 'yo', unread: true, open: true });
    expect(unreadCount(markRead(s, id))).toBe(unreadCount(base));
  });

  it('texts arrive while time passes', () => {
    let { s } = withFriend();
    s = { ...s, messages: [] };
    s = passHours({ ...s, money: 5000 }, 24 * 20, 'awake');
    expect((s.messages ?? []).some((m) => m.from === 'them')).toBe(true);
  });
});
