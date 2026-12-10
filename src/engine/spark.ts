// Spark: the dating app on your phone. A few profiles a day; like or pass.
// A like can become a match: they join your contacts and text you on
// Wazzapp, where you take it from there (ask them out, commit, move in...).
//
// Swiping costs no time, but there are only SPARK_PER_DAY profiles a day.
// Profiles come from a per-day seed, so they don't change when you look away.

import { isJailed } from './crime';
import { firstNameFor, rollOccupation } from './family';
import { hasIncome } from './money';
import { addPerson, looksBonus, rollPersonality } from './people';
import { ageOn } from './age';
import { Rng } from './rng';
import { addMessage } from './wazzapp';
import { OPENERS } from './chatLines';
import type { Gender, GameState, Personality } from './types';

export const SPARK_PER_DAY = 6;

/** Who you want to see: everyone, women or men. */
export type SparkPref = 'everyone' | 'women' | 'men';
const PREFS: SparkPref[] = ['everyone', 'women', 'men'];
export const sparkPref = (s: GameState): SparkPref => PREFS[s.counters.spark_pref ?? 0] ?? 'everyone';
export const setSparkPref = (s: GameState, pref: SparkPref): GameState => ({
  ...s,
  counters: { ...s.counters, spark_pref: PREFS.indexOf(pref) },
});

const seenToday = (s: GameState) => ((s.counters.spark_day ?? -1) === s.day ? (s.counters.spark_seen ?? 0) : 0);
export const sparkLeft = (s: GameState) => Math.max(0, SPARK_PER_DAY - seenToday(s));

export interface SparkProfile {
  name: string;
  gender: Gender;
  age: number;
  occupation: string;
  personality: Personality;
  bio: string;
  /** 0–1: how likely a like turns into a match. */
  chance: number;
  /** Seed for their face (looks.ts); kept when you match. */
  face: number;
  interests: string[];
  lookingFor: string;
  /** Interests you share: you're good at the skill behind it. */
  common: string[];
  /** Why your odds are what they are (good and bad). */
  reasons: { good: boolean; text: string }[];
}
/** Interests and the skill that makes it something you share. */
const INTEREST_SKILL: Record<string, string> = {
  Cooking: 'cooking', Gaming: 'gaming', Chess: 'chess', Dancing: 'dance', Photography: 'photography', Art: 'painting',
  Books: 'writing', Gym: 'fitness', Running: 'fitness', Hiking: 'fitness', Concerts: 'guitar', Festivals: 'dj', Football: 'fitness',
};
/** Skill XP from which you count as "into it" (level 1). */
const SHARED_XP = 200;
const INTERESTS = ['Cooking', 'Gaming', 'Hiking', 'Concerts', 'Football', 'Films', 'Books', 'Travel', 'Dogs', 'Cats', 'Gym', 'Art', 'Dancing', 'Coffee', 'Festivals', 'Photography', 'Chess', 'Running'];
const LOOKING: Record<Personality, string> = {
  loyal: 'Something serious',
  jealous: 'Something serious',
  generous: 'See where it goes',
  ambitious: 'See where it goes',
  unreliable: 'Fun first',
  funny: 'Fun first',
};

const BIOS: Record<Personality, string[]> = {
  loyal: ['Looking for something real.', 'Dog person. Will remember your birthday.', 'Old soul, slow cooker, long walks.'],
  generous: ['I always pay for the first round.', 'Volunteer on Sundays, chaos the rest of the week.', 'Will share my fries. Maybe.'],
  jealous: ['Who was that you were texting?', 'All in or nothing.', 'Not here for games.'],
  unreliable: ['Probably running late.', 'Spontaneous. Let\'s see where it goes.', 'Ask me about my 4 unfinished projects.'],
  ambitious: ['Five-year plan. Ask me.', 'Gym 6 am, work till late, still single somehow.', 'Building something big.'],
  funny: ['6\'0" (in spirit).', 'Here because my friends made me.', 'Swipe right for bad puns.'],
};

/** Why you can't swipe right now, or null. */
export function sparkBlocker(s: GameState): string | null {
  if (!s.alive || s.childhood) return 'Not now.';
  if (s.pendingChoice) return 'Answer what\'s happening first.';
  if (isJailed(s)) return 'No phones in jail.';
  if (!s.tags.includes('has_phone')) return 'You need a phone.';
  if (sparkLeft(s) === 0) return 'No more profiles today. Come back tomorrow.';
  return null;
}

/** The profile on screen now, or null when today's are used up. */
export function sparkProfile(s: GameState): SparkProfile | null {
  if (sparkLeft(s) === 0 || !s.alive || s.childhood) return null;
  // Own seed per day and card: the same card stays put until you swipe.
  const rng = new Rng((Math.imul(s.day, 2654435761) ^ Math.imul(seenToday(s) + 1, 40503) ^ (s.birthdayDoy * 977)) | 0);
  const pref = sparkPref(s);
  const gender: Gender =
    pref === 'women' ? 'woman' : pref === 'men' ? 'man' : rng.chance(0.08) ? 'nonbinary' : rng.chance(0.5) ? 'woman' : 'man';
  const you = ageOn(s, s.day);
  const age = Math.max(18, you + rng.int(-4, 5));
  const personality = rollPersonality(rng.int(0, 1_000_000));
  const bios = BIOS[personality];
  const picky = 0.7 + rng.next() * 0.6;
  const name = firstNameFor(s, rng, gender);
  const occupation = rollOccupation(rng, age);
  const bio = bios[rng.int(0, bios.length - 1)];
  const first = rng.int(0, INTERESTS.length - 1);
  const second = (first + rng.int(1, INTERESTS.length - 1)) % INTERESTS.length;
  const interests = [INTERESTS[first], INTERESTS[second]];
  const common = interests.filter((i) => INTEREST_SKILL[i] && (s.skills[INTEREST_SKILL[i]] ?? 0) >= SHARED_XP);
  // Being housed, employed, good with people and sharing a hobby all help.
  const home = s.tags.includes('has_address');
  const income = hasIncome(s);
  const social = Math.min(0.1, (s.skills.people ?? 0) / 4000);
  const looks = looksBonus(s);
  const base = 0.22 + (home ? 0.15 : 0) + (income ? 0.1 : 0) + social + looks + common.length * 0.08;
  const reasons = [
    { good: home, text: home ? 'You have a place' : 'No home yet' },
    { good: income, text: income ? 'You have an income' : 'No income' },
    ...(social >= 0.04 ? [{ good: true, text: 'Good with people' }] : []),
    ...(looks >= 0.06 ? [{ good: true, text: 'Looking sharp' }] : looks <= -0.06 ? [{ good: false, text: 'Could use a glow-up' }] : []),
    ...common.map((c) => ({ good: true, text: `You're both into ${c.toLowerCase()}` })),
  ];
  return {
    name,
    gender,
    age,
    occupation,
    personality,
    bio,
    chance: Math.min(0.9, Math.max(0.05, base * picky)),
    face: rng.int(1, 2_000_000_000),
    interests,
    lookingFor: LOOKING[personality],
    common,
    reasons,
  };
}


/** Like or pass the profile on screen. Costs no time. */
export function sparkSwipe(state: GameState, like: boolean): GameState {
  if (sparkBlocker(state) !== null) return state;
  const profile = sparkProfile(state)!;
  const counted: GameState = {
    ...state,
    counters: { ...state.counters, spark_day: state.day, spark_seen: seenToday(state) + 1 },
  };
  if (!like) return counted;
  const rng = new Rng(state.rngState);
  const match = rng.chance(profile.chance);
  const log = (s: GameState, text: string): GameState => ({ ...s, log: [...s.log, { day: s.day, hour: s.hour, text, kind: 'action' }] });
  if (!match) {
    return log({ ...counted, rngState: rng.state, needs: { ...counted.needs, mood: Math.max(0, counted.needs.mood - 1) } }, `🔥 You liked ${profile.name}. Nothing back. Their loss.`);
  }
  let s = addPerson(counted, { name: profile.name, role: 'friend', closeness: 35, metAt: 'Spark', age: profile.age, gender: profile.gender });
  const person = s.people[s.people.length - 1];
  if (person.name !== profile.name) return { ...counted, rngState: rng.state }; // already in your life
  // The profile you saw is who they are.
  s = {
    ...s,
    people: s.people.map((p) => (p.id === person.id ? { ...p, occupation: profile.occupation, personality: profile.personality, face: profile.face } : p)),
    needs: { ...s.needs, mood: Math.min(100, s.needs.mood + 6) },
    skills: { ...s.skills, people: (s.skills.people ?? 0) + 5 },
    rngState: rng.state,
  };
  // Their first text, with answers that fit it (chatLines.ts).
  const opener = OPENERS[rng.int(0, OPENERS.length - 1)];
  s = addMessage(s, { personId: person.id, from: 'them', text: opener.text, replies: opener.replies, unread: true, open: true });
  return log({ ...s, rngState: rng.state }, `🔥 It's a match: ${profile.name}! They texted you on Wazzapp.`);
}

/** 1–5: your odds, shown as sparks instead of a percentage. */
export const chanceSparks = (c: number) => Math.max(1, Math.min(5, Math.round(c * 7)));

