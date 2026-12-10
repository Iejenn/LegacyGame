// Wazzapp: your chats with the people you know.
// Contacts text you now and then (more often when you're close); answering
// keeps you close. Things that happen between you (visits, events, choices)
// show up in that person's chat too, so each chat tells your story together.

import { Rng } from './rng';
import type { ChatMessage, GameState, Person, PersonRole } from './types';

/** Keep saves small: only the newest messages. */
const MESSAGE_LIMIT = 250;

export const messagesOf = (s: GameState) => s.messages ?? [];
export const chatOf = (s: GameState, personId: number) => messagesOf(s).filter((m) => m.personId === personId);
export const unreadCount = (s: GameState, personId?: number) =>
  messagesOf(s).filter((m) => m.unread && (personId === undefined || m.personId === personId)).length;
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

// ---------- Answering ----------

export type ReplyKind = 'reply' | 'send' | 'decline';

const REPLIES = ['haha yes', '❤️', 'sounds good!', '👍', 'lol', 'call you later', 'same here', 'miss you too', 'on it', '😂😂'];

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
    text = REPLIES[rng.int(0, REPLIES.length - 1)];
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

/** What you text someone, by who they are to you. */
const YOU_SAY: Partial<Record<PersonRole, string[]>> = {
  parent: ['Hey! How are you doing?', 'Thinking of you ❤️', 'Just checking in. All good here.', 'Miss your cooking 😅'],
  grandparent: ['Hi! How are you feeling?', 'Thinking of you ❤️', 'Hope the garden is doing well 🌷'],
  sibling: ['yo what\'s up', 'remember that time... 😂', 'you alive?', 'call mom btw'],
  child: ['How was school today?', 'Proud of you ❤️', 'Dinner at 7, ok?'],
  partner: ['Thinking about you ❤️', 'Can\'t wait to see you', 'What are you up to?'],
  spouse: ['Love you ❤️', 'Need anything from the store?', 'Thinking about you'],
  dating: ['Had a great time last time 😊', 'What are you up to?', 'Free this week?'],
};
const THEY_SAY: Partial<Record<PersonRole, string[]>> = {
  parent: ['So good to hear from you! ❤️', 'We\'re fine. Are you eating well?', 'Call us sometime too!'],
  grandparent: ['Oh how lovely, dear ❤️', 'My knees are fine, thank you for asking.', 'Come visit your old gran soon.'],
  sibling: ['lol yes', 'all good here', 'haha classic', 'ok ok I will'],
  child: ['good 👍', 'love you too', 'can we get pizza?'],
};
const DEFAULT_YOU = ['Hey! How are you?', 'What\'s new?', 'Long time no see 😄'];
const DEFAULT_THEY = ['Hey! All good, you?', 'haha yes', '😄', 'Good to hear from you!'];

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
  const mine = YOU_SAY[p.role] ?? DEFAULT_YOU;
  const theirs = THEY_SAY[p.role] ?? DEFAULT_THEY;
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
  s = addMessage(s, { personId, from: 'me', text: mine[rng.int(0, mine.length - 1)] });
  s = addMessage(s, { personId, from: 'them', text: theirs[rng.int(0, theirs.length - 1)] });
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

const TEXTS: Partial<Record<PersonRole, string[]>> = {
  parent: [
    'Did you eat something today?',
    'Call your mother once in a while. Love you.',
    'Saw this in the paper and thought of you.',
    'Your father fixed the gutter. Only took him three weekends.',
    'Are you sleeping enough? You sounded tired.',
    'Sunday dinner, if you want. No pressure. (There is pressure.)',
  ],
  sibling: [
    'remember when we set the kitchen on fire lol',
    'mom is asking about you again',
    'you coming home for the holidays or what',
    'need advice. call me when you can',
    'look at this dog 🐶',
    'guess who got a parking ticket. me. it was me',
  ],
  grandparent: [
    'Hello dear this is Grandma. Is this how you send a message',
    'I knitted you something. Come pick it up.',
    'Are you eating enough? You looked thin.',
    'The neighbour\'s cat is in my garden again.',
  ],
  friend: [
    'drinks this week?',
    'you alive? 👀',
    'I just saw your ex at the supermarket 😬',
    'check this out 😂😂',
    'bored. entertain me',
    'ok I need to tell you something but not over text',
    'happy random tuesday',
  ],
  dating: ['had fun last time 😊', 'thinking about you', 'when can I see you again?', 'what are you up to?'],
  partner: ['thinking about you ❤️', 'what do you want for dinner?', 'miss you', 'can\'t stop smiling today 😊', 'home late tonight, don\'t wait up'],
  spouse: ['can you pick up milk on the way home?', 'love you ❤️', 'what do you want for dinner?', 'the kids are asking for you', 'home late tonight, don\'t wait up'],
  child: ['can I go to a sleepover friday', 'can you pick me up', 'I got a B+ on my test!!', 'we need more cereal', 'can I have 5 dollars'],
  ex: ['hey. just wanted to say hi.', 'do you still have my hoodie', 'saw something that reminded me of you'],
  roommate: ['who ate my leftovers', 'the landlord came by', 'we\'re out of toilet paper 🧻', 'having a few people over tonight, ok?'],
  rival: ['Saw your numbers this week. Cute. 😏', 'Boss wants to see us both tomorrow. Good luck.'],
};
/** Roles that might ask you for money. */
const ASKERS: PersonRole[] = ['friend', 'sibling', 'ex', 'roommate'];

/** Midnight: sometimes someone texts you. Needs a phone. */
export function processTextsAtMidnight(state: GameState): GameState {
  if (!state.alive || state.childhood || !state.tags.includes('has_phone')) return state;
  // Its own seed: texts don't change what else happens tonight.
  const rng = new Rng((state.rngState ^ Math.imul(state.day, 2654435761)) | 0);
  if (!rng.chance(0.45)) return state;
  const contacts = state.people.filter(
    (p) => TEXTS[p.role] && (p.role !== 'child' || (state.day - p.bornDay) / 365 >= 10),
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
    return addMessage(state, { personId: person.id, from: 'them', text: `any chance you can spot me $${asks} till payday? 🙏`, unread: true, open: true, asks, hour });
  }
  const lines = TEXTS[person.role]!;
  return addMessage(state, { personId: person.id, from: 'them', text: lines[rng.int(0, lines.length - 1)], unread: true, open: true, hour });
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
