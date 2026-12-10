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

describe('send a message', () => {
  it('keeps family close: once a day, no time, no money', async () => {
    const { sendMessage, messageBlocker } = await import('./wazzapp');
    const s = newGame(3);
    const parent = s.people.find((p) => p.role === 'parent')!;
    const after = sendMessage(s, parent.id);
    const p2 = after.people.find((p) => p.id === parent.id)!;
    expect(p2.closeness).toBe(Math.min(100, parent.closeness + 3));
    expect(p2.lastSeenDay).toBe(s.day);
    expect(after.hour).toBe(s.hour);
    expect(after.money).toBe(s.money);
    expect(messageBlocker(after, parent.id)).not.toBeNull();
    expect(messageBlocker({ ...after, day: after.day + 1 }, parent.id)).toBeNull();
  });

  it('family has no Call or Visit anymore; friends can still hang out', async () => {
    const { interactionsFor } = await import('./people');
    const s = newGame(3);
    const parent = s.people.find((p) => p.role === 'parent')!;
    const kinds = interactionsFor(s, parent).map((i) => i.kind);
    expect(kinds).not.toContain('hang_out');
    const { s: f, id } = withFriend();
    expect(interactionsFor(f, f.people.find((p) => p.id === id)!).map((i) => i.kind)).toContain('hang_out');
  });
});

describe('starting at home', () => {
  it('a normal start lives with the parents for $50 a week; Rags to riches is on the street', async () => {
    let home = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = newGame(seed);
      if (s.tags.includes('lives_with_parent')) {
        home++;
        expect(s.tags).toContain('has_address');
        expect(s.bills.find((b) => b.id === 'board')?.amount).toBe(50);
      }
      const rags = newGame(seed, 'broke');
      expect(rags.tags).not.toContain('has_address');
    }
    expect(home).toBeGreaterThan(4);
  });

  it('renting a room moves you out: no more board', async () => {
    const { tick } = await import('./tick');
    const s = { ...newGame(2), hour: 10, money: 1000, needs: { ...newGame(2).needs, hygiene: 80 } };
    expect(s.tags).toContain('lives_with_parent');
    const after = tick(s, 'rent_room');
    expect(after.tags).not.toContain('lives_with_parent');
    expect(after.bills.some((b) => b.id === 'board')).toBe(false);
    expect(after.bills.some((b) => b.id === 'rent')).toBe(true);
  });

  it('homeless? you can move back in with your parents', async () => {
    const { tick } = await import('./tick');
    const { homeless } = await import('./testing');
    const s = { ...homeless(newGame(2)), hour: 10, money: 100 };
    const after = tick(s, 'live_with_parents');
    expect(after.tags).toContain('lives_with_parent');
    expect(after.money).toBe(50);
  });
});

describe('conversations make sense', () => {
  it('replying to a text uses an answer written for that text', async () => {
    const { INCOMING } = await import('./chatLines');
    const { s: base, id } = withFriend();
    for (const line of INCOMING.friend!) {
      const s = addMessage(base, { personId: id, from: 'them', text: line.text, replies: line.replies, open: true, unread: true });
      const mine = (replyText(s, id, 'reply').messages ?? []).at(-1)!;
      expect(mine.from).toBe('me');
      expect(line.replies).toContain(mine.text);
    }
  });

  it('a new Spark match gets a getting-to-know-you message, not "long time no see"', async () => {
    const { sendMessage, chatContext } = await import('./wazzapp');
    const { EXCHANGES } = await import('./chatLines');
    const { addPerson } = await import('./people');
    const s = addPerson(newGame(5), { name: 'Maria Lopez', role: 'friend', closeness: 35, metAt: 'Spark', age: 22 });
    const maria = s.people[s.people.length - 1];
    expect(chatContext(s, maria)).toBe('match');
    const sent = (sendMessage(s, maria.id).messages ?? []).filter((m) => m.personId === maria.id);
    const mine = sent.find((m) => m.from === 'me')!;
    const theirs = sent.find((m) => m.from === 'them')!;
    const exchange = EXCHANGES.match.find((e) => e.you === mine.text);
    expect(exchange).toBeDefined();
    expect(exchange!.they).toContain(theirs.text);
  });

  it('a friend you haven\'t seen in weeks gets a catch-up message', async () => {
    const { chatContext } = await import('./wazzapp');
    const { s, id } = withFriend();
    const p = s.people.find((x) => x.id === id)!;
    expect(chatContext(s, p)).toBe('friend');
    expect(chatContext({ ...s, day: s.day + 30 }, p)).toBe('catchup');
  });

  it('every incoming line and opener has answers', async () => {
    const { INCOMING, OPENERS, EXCHANGES } = await import('./chatLines');
    for (const lines of Object.values(INCOMING)) for (const l of lines!) expect(l.replies.length, l.text).toBeGreaterThan(0);
    for (const l of OPENERS) expect(l.replies.length).toBeGreaterThan(0);
    for (const ex of Object.values(EXCHANGES)) for (const e of ex) expect(e.they.length, e.you).toBeGreaterThan(0);
  });
});

describe('texts during a long skip', () => {
  it('a year without answering: at most two unanswered texts per person', async () => {
    let { s } = withFriend();
    s = { ...s, messages: [] };
    for (let d = 0; d < 365; d++) s = processTextsAtMidnight({ ...s, day: s.day + 1 });
    for (const p of s.people) expect(unreadCount(s, p.id), p.name).toBeLessThanOrEqual(2);
    expect(unreadCount(s)).toBeLessThanOrEqual(2 * s.people.length);
  });

  it('they wait two weeks for an answer before texting again', async () => {
    const { waitingOn } = await import('./wazzapp');
    const { s: base, id } = withFriend();
    const s = addMessage(base, { personId: id, from: 'them', text: 'drinks?', open: true, unread: true });
    expect(waitingOn(s, id)).not.toBeNull();
    expect(waitingOn({ ...s, day: s.day + 15 }, id)).toBeNull();
    expect(waitingOn(replyText(s, id, 'reply'), id)).toBeNull();
  });
});

describe('tidying old saves', () => {
  it('hundreds of unread texts become at most two per person', async () => {
    const { tidyChats } = await import('./wazzapp');
    const { s: base, id } = withFriend();
    let s = base;
    for (let i = 0; i < 100; i++) s = addMessage(s, { personId: id, from: 'them', text: `t${i}`, unread: true });
    const tidy = tidyChats(s);
    expect(unreadCount(tidy, id)).toBe(2);
    expect((tidy.messages ?? []).filter((m) => m.unread && m.personId === id).map((m) => m.text)).toEqual(['t98', 't99']);
  });
});

describe('a real year skip', () => {
  it('no one ends up with more than two unread texts', async () => {
    const { skip } = await import('./autopilot');
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = skip(newGame(seed), 'year');
      for (const p of s.people) expect(unreadCount(s, p.id), `seed ${seed} ${p.name}`).toBeLessThanOrEqual(2);
    }
  });
});

describe('skip fixes (v0.15.2)', () => {
  it('auto-save: every payday, cash above your limit goes to savings (safe from thieves)', async () => {
    const { setAutoSave, processAutoSaveAtMidnight, balance } = await import('./money');
    const saturday = (d: number) => d + ((5 - ((d - 1) % 7) + 7) % 7);
    const s = setAutoSave({ ...newGame(1), money: 7000 }, 2500);
    const friday = processAutoSaveAtMidnight({ ...s, day: saturday(s.day) - 1 });
    expect(friday.money).toBe(7000);
    const paid = processAutoSaveAtMidnight({ ...s, day: saturday(s.day) });
    expect(paid.money).toBe(2500);
    expect(balance(paid, 'savings')).toBe(4500);
    // Off by default.
    expect(processAutoSaveAtMidnight({ ...newGame(1), money: 7000, day: saturday(1) }).money).toBe(7000);
  });

  it('a week skip no longer stops for small things', async () => {
    const { skip } = await import('./autopilot');
    const s = skip(newGame(3), 'week');
    expect(s.lastSkip?.reason ?? null).toBeNull();
    expect(s.day - newGame(3).day).toBeGreaterThanOrEqual(7);
  });

  it('every bit of money in a skip has a line, and the lines add up', async () => {
    const { skip } = await import('./autopilot');
    let s = { ...newGame(5), money: 20000 };
    s = skip(s, 'year');
    const r = s.lastSkip!;
    const total = r.flows.reduce((n, f) => n + f.amount, 0);
    expect(total).toBe(r.moneyTo - r.moneyFrom);
    expect(r.flows.some((f) => f.id === 'events')).toBe(false);
  });
});

describe('weight', () => {
  it('losing the weight resets the junk-food count, so it does not come right back', async () => {
    const { processHealthAtMidnight } = await import('./health');
    const monday = (d: number) => d + ((7 - ((d - 1) % 7)) % 7);
    let s: GameState = { ...newGame(1), tags: [...newGame(1).tags, 'cond_overweight'], counters: { ...newGame(1).counters, weeks_junk: 120, weeks_fit: 30, habit_fit: 80 } };
    s = processHealthAtMidnight({ ...s, day: monday(s.day + 1) });
    expect(s.tags).not.toContain('cond_overweight');
    s = processHealthAtMidnight({ ...s, day: monday(s.day + 1) + 7 });
    expect(s.tags).not.toContain('cond_overweight');
  });
});

describe('business requirements', () => {
  it('only names what you are missing', async () => {
    const { getAction } = await import('./actions');
    const s = { ...newGame(1), money: 5000, hour: 10 };
    expect(getAction('biz_buy_dog_walking')!.unavailableReason(s)).toBe('Needs a dog.');
    expect(getAction('biz_buy_dog_walking')!.unavailableReason({ ...s, tags: [...s.tags, 'has_dog'] })).toBeNull();
  });
});

describe('chats hold only texts', () => {
  it('a year of events and visits adds no story lines to chats', async () => {
    const { skip } = await import('./autopilot');
    const s = skip(skip(newGame(3), 'year'), 'year');
    expect((s.messages ?? []).some((m) => m.from === 'note')).toBe(false);
  });

  it('old saves: event notes are removed on load', async () => {
    const { tidyChats, chatOf } = await import('./wazzapp');
    const { s: base, id } = withFriend();
    const old = addMessage(addMessage(base, { personId: id, from: 'note', text: 'Leon calls. The boiler broke.' }), { personId: id, from: 'them', text: 'hey' });
    expect(chatOf(old, id).map((m) => m.text)).toEqual(['hey']);
    expect((tidyChats(old).messages ?? []).some((m) => m.from === 'note')).toBe(false);
  });
});

describe('talent focus', () => {
  it('a week skip with Social media as focus makes clear progress; without focus it practises your best talent', async () => {
    const { skip } = await import('./autopilot');
    const { setFocus } = await import('./talents');
    const base: GameState = { ...newGame(1), skills: { ...newGame(1).skills, cooking: 3000, content: 60 } };
    const focused = skip(setFocus(base, 'content'), 'week');
    const plain = skip(base, 'week');
    expect((focused.skills.content ?? 0) - 60).toBeGreaterThanOrEqual(100);
    expect((plain.skills.content ?? 0) - 60).toBeLessThan(((focused.skills.content ?? 0) - 60) / 4);
  });

  it('practising tells you how far you are to the next level', async () => {
    const { tick } = await import('./tick');
    const s = tick({ ...newGame(1), hour: 10, skills: { ...newGame(1).skills, content: 60 } }, 'practice_content');
    expect(s.log.some((l) => /You practise social media\..*\(\+10 · \d+% to level 2\)/.test(l.text))).toBe(true);
  });
});
