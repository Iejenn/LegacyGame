// Wazzapp: your chats with the people you know.
// Contacts text you now and then (more often when you're close); answering
// keeps you close. Things that happen between you (visits, events, choices)
// show up in that person's chat too, so each chat tells your story together.

import { Rng } from './rng';
import type { ChatMessage, GameState, Person, PersonRole } from './types';
import { ASK_TEXT, EXCHANGES, INCOMING, type ChatContext } from './chatLines';

/** Keep saves small: only the newest messages. */
const MESSAGE_LIMIT = 250;

export const messagesOf = (s: GameState) => s.messages ?? [];
export const chatOf = (s: GameState, personId: number) => messagesOf(s).filter((m) => m.personId === personId);
export const unreadCount = (s: GameState, personId?: number) =>
  messagesOf(s).filter((m) => m.unread && m.from === 'them' && (personId === undefined || m.personId === personId)).length;
/** Their text you can still answer (only the newest one counts). */
export const openText = (s: GameState, personId: number): ChatMessage | undefined => {
  const chat = chatOf(s, personId);
  const last = chat[chat.length - 1];
  return last?.from === 'them' && last.open ? last : undefined;
};

export function addMessage(s: GameState, msg: Omit<ChatMessage, 'day' | 'hour'> & { hour?: number }): GameState {
  const full: ChatMessage = { day: s.day, hour: s.hour, ...msg };
  // A new line closes their older unanswered texts: you can only answer the newest.
  const old = messagesOf(s).map((m) => (m.personId === msg.personId && m.open ? { ...m, open: false } : m));
  const messages = [...old, full];
  return { ...s, messages: messages.length > MESSAGE_LIMIT ? messages.slice(-MESSAGE_LIMIT) : messages };
}

/** Opening a chat reads it. */
export function markRead(s: GameState, personId: number): GameState {
  if (unreadCount(s, personId) === 0) return s;
  return { ...s, messages: messagesOf(s).map((m) => (m.personId === personId && m.unread ? { ...m, unread: false } : m)) };
}

/** Old saves (v0.15.1) could pile up hundreds of unread texts in a skip:
 *  keep only each person's newest two unread. */
export function tidyChats(s: GameState): GameState {
  const msgs = messagesOf(s);
  if (msgs.filter((m) => m.unread).length <= MAX_UNANSWERED * Math.max(1, s.people.length)) return s;
  const seen = new Map<number, number>();
  const kept = [...msgs].reverse().map((m) => {
    if (!m.unread) return m;
    const n = (seen.get(m.personId) ?? 0) + 1;
    seen.set(m.personId, n);
    return n > MAX_UNANSWERED ? { ...m, unread: false } : m;
  });
  return { ...s, messages: kept.reverse() };
}

// ---------- Answering ----------

export type ReplyKind = 'reply' | 'send' | 'decline';

/** For old saves: texts from before every line had its own answers. */
const FALLBACK_REPLIES = ['haha yes', 'sounds good!', '👍', 'same here'];

/** Why you can't answer that way right now, or null. */
export function replyBlocker(s: GameState, personId: number, kind: ReplyKind): string | null {
  if (!s.alive || s.pendingChoice) return 'Not now.';
  const msg = openText(s, personId);
  if (!msg) return 'Nothing to answer.';
  if (kind !== 'reply' && !msg.asks) return 'They didn\'t ask for anything.';
  if (kind === 'reply' && msg.asks) return 'They asked for money: send it or say no.';
  if (kind === 'send' && s.money < (msg.asks ?? 0)) return `You don't have $${msg.asks}.`;
  return null;
}

const closer = (p: Person, by: number) => Math.min(100, Math.max(0, p.closeness + by));

/** Texting back costs no time: a small, steady way to stay close. */
export function replyText(state: GameState, personId: number, kind: ReplyKind): GameState {
  if (replyBlocker(state, personId, kind) !== null) return state;
  const person = state.people.find((p) => p.id === personId);
  const msg = openText(state, personId)!;
  if (!person) return state;
  const rng = new Rng(state.rngState);
  let s = markRead(state, personId);
  let text: string;
  let by: number;
  if (kind === 'send') {
    s = { ...s, money: s.money - (msg.asks ?? 0) };
    text = `Sent $${msg.asks} 💸`;
    by = 8;
  } else if (kind === 'decline') {
    text = 'Sorry, I can\'t right now.';
    by = -2;
  } else {
    // An answer that fits what they said (chatLines.ts).
    const fits = msg.replies?.length ? msg.replies : FALLBACK_REPLIES;
    text = fits[rng.int(0, fits.length - 1)];
    by = 3;
  }
  s = {
    ...s,
    people: s.people.map((p) => (p.id === personId ? { ...p, closeness: closer(p, by) } : p)),
    // A little Social practice, like any time with people.
    skills: kind === 'reply' ? { ...s.skills, people: (s.skills.people ?? 0) + 3 } : s.skills,
    rngState: rng.state,
  };
  s = addMessage(s, { personId, from: 'me', text });
  if (kind === 'send') s = addMessage(s, { personId, from: 'them', text: 'You\'re the best. I\'ll pay you back 🙏' });
  return s;
}

// ---------- Sending a message ----------

/** Where you stand with them: decides what you say (chatLines.ts EXCHANGES). */
export function chatContext(s: GameState, p: Person): ChatContext {
  if (p.metAt === 'Spark' && p.role === 'friend') return 'match';
  if (p.role === 'friend') return s.day - p.lastSeenDay > 14 ? 'catchup' : 'friend';
  return (p.role === 'ex' || p.role === 'rival' ? 'friend' : p.role) as ChatContext;
}

/** Why you can't text them right now, or null. Once a day per person. */
export function messageBlocker(s: GameState, personId: number): string | null {
  const p = s.people.find((x) => x.id === personId);
  if (!p || !s.alive || s.pendingChoice) return 'Not now.';
  if (p.role === 'ex' || p.role === 'rival') return 'Better not.';
  if ((s.counters[`texted_${personId}`] ?? -1) === s.day) return 'You already texted today.';
  return null;
}

/** Text someone: a small, free way to stay close (family especially). */
export function sendMessage(state: GameState, personId: number): GameState {
  if (messageBlocker(state, personId) !== null) return state;
  const p = state.people.find((x) => x.id === personId)!;
  const rng = new Rng(state.rngState);
  // Something that fits where you stand, and their answer to exactly that.
  const options = EXCHANGES[chatContext(state, p)];
  const pick = options[rng.int(0, options.length - 1)];
  // Family stays warm from a text; friends like it too, a bit less.
  const by = isFamilyRole(p.role) ? 3 : 2;
  let s: GameState = {
    ...markRead(state, personId),
    // Counts as keeping in touch, so relationships don't cool down.
    people: state.people.map((x) => (x.id === personId ? { ...x, closeness: closer(x, by), lastSeenDay: state.day } : x)),
    needs: { ...state.needs, mood: Math.min(100, state.needs.mood + 2) },
    skills: { ...state.skills, people: (state.skills.people ?? 0) + 3 },
    counters: { ...state.counters, [`texted_${personId}`]: state.day },
  };
  s = addMessage(s, { personId, from: 'me', text: pick.you });
  s = addMessage(s, { personId, from: 'them', text: pick.they[rng.int(0, pick.they.length - 1)] });
  return { ...s, rngState: rng.state };
}

const isFamilyRole = (r: PersonRole) => r === 'parent' || r === 'sibling' || r === 'grandparent' || r === 'child';

// ---------- Your phone ----------

/** Every adult life has a phone: the home screen IS your phone. You leave home
 *  with one (newGame, childhood, heirs) and older saves get one on load. */
export function withPhone(s: GameState): GameState {
  if (s.childhood || s.tags.includes('has_phone')) return s;
  return {
    ...s,
    tags: [...s.tags, 'has_phone'],
    inventory: s.inventory.includes('phone') ? s.inventory : [...s.inventory, 'phone'],
    counters: { ...s.counters, bought_phone: s.day },
  };
}

// ---------- Incoming texts ----------

/** Chance per day that someone texts you. */
const TEXT_CHANCE = 0.3;
/** Days someone waits for an answer before they text again. */
export const NUDGE_AFTER = 14;
/** After this many unanswered texts they stop until you reply. */
export const MAX_UNANSWERED = 2;

/** Like real people: why they won't text you right now (still waiting on you), or null. */
export function waitingOn(s: GameState, personId: number): string | null {
  // Their texts you never read (answering an event doesn't count as reading them).
  if (unreadCount(s, personId) >= MAX_UNANSWERED) return 'gave up until you reply';
  const open = openText(s, personId);
  if (open && s.day - open.day < NUDGE_AFTER) return 'waiting for your answer';
  return null;
}

/** Roles that might ask you for money. */
const ASKERS: PersonRole[] = ['friend', 'sibling', 'ex', 'roommate'];

/** Midnight: sometimes someone texts you. Needs a phone. */
export function processTextsAtMidnight(state: GameState): GameState {
  if (!state.alive || state.childhood || !state.tags.includes('has_phone')) return state;
  // Its own seed: texts don't change what else happens tonight.
  const rng = new Rng((state.rngState ^ Math.imul(state.day, 2654435761)) | 0);
  if (!rng.chance(TEXT_CHANCE)) return state;
  const contacts = state.people.filter(
    (p) => INCOMING[p.role] && (p.role !== 'child' || (state.day - p.bornDay) / 365 >= 10) && waitingOn(state, p.id) === null,
  );
  if (contacts.length === 0) return state;
  // Closer people text more; nobody is ever completely silent.
  const weights = contacts.map((p) => 5 + p.closeness);
  let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
  const person = contacts.find((_, i) => (roll -= weights[i]) < 0) ?? contacts[0];
  const hour = rng.int(8, 22);
  const asksChance = person.personality === 'unreliable' ? 0.3 : 0.1;
  if (ASKERS.includes(person.role) && person.closeness >= 25 && rng.chance(asksChance)) {
    const asks = rng.int(2, 10) * 10;
    return addMessage(state, { personId: person.id, from: 'them', text: ASK_TEXT(asks), unread: true, open: true, asks, hour });
  }
  const lines = INCOMING[person.role]!;
  const line = lines[rng.int(0, lines.length - 1)];
  return addMessage(state, { personId: person.id, from: 'them', text: line.text, replies: line.replies, unread: true, open: true, hour });
}

// ---------- Encounters ----------

/** Placeholders in event text and who they point to (same pick as fillNames). */
const PLACEHOLDERS: [string, PersonRole[]][] = [
  ['{partner}', ['spouse', 'partner', 'dating']],
  ['{child}', ['child']],
  ['{parent}', ['parent']],
  ['{sibling}', ['sibling']],
  ['{grandparent}', ['grandparent']],
  ['{roommate}', ['roommate']],
  ['{friend}', ['friend']],
];

/** The person an event is about, if its text names one. */
export function eventPerson(s: GameState, rawText: string): Person | undefined {
  for (const [tag, roles] of PLACEHOLDERS) {
    if (!rawText.includes(tag)) continue;
    const p = [...s.people].sort((a, b) => b.closeness - a.closeness).find((x) => roles.includes(x.role));
    if (p) return p;
  }
  return undefined;
}
