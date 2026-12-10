// Meta: things that live above a single life.
//
// - history: weekly samples of net worth and mood, for the life chart
// - achievements: unlocked once, remembered across all lives (stored by the app)
// - challenges: optional rules you pick when starting a new life

import { ageOn } from './age';
import { weekday } from './calendar';
import { netWorth } from './money';
import { getCareer } from './content';
import type { GameState } from './types';

// ---------- History ----------

const HISTORY_MAX = 400;

/** Monday midnight: remember how this week looked. Long lives thin out the
 *  oldest points so the save stays small. */
export function recordHistory(s: GameState): GameState {
  if (weekday(s.day) !== 0) return s;
  let history = [...(s.history ?? []), { day: s.day, money: netWorth(s), mood: s.needs.mood }];
  if (history.length > HISTORY_MAX) history = history.filter((_, i) => i % 2 === 0 || i > history.length - 100);
  return { ...s, history };
}

// ---------- Achievements ----------

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  how: string;
  test: (s: GameState) => boolean;
}

const hasKids = (s: GameState, n: number) => s.people.filter((p) => p.role === 'child').length >= n;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'roof', icon: '🔑', title: 'A place of your own', how: 'Rent your first room', test: (s) => s.tags.includes('has_address') && !s.tags.includes('lives_with_parent') },
  { id: 'rags', icon: '🏡', title: 'Rags to riches', how: 'Own a house in a life that started homeless', test: (s) => s.tags.includes('owns_house') && s.generation === 1 },
  { id: 'top', icon: '👔', title: 'Top of the ladder', how: 'Reach the highest level of any career', test: (s) => !!s.job && s.job.level === (getCareer(s.job.careerId)?.levels.length ?? 0) - 1 },
  { id: 'million', icon: '💰', title: 'Millionaire', how: 'Be worth $1,000,000', test: (s) => netWorth(s) >= 1_000_000 },
  { id: 'eighty', icon: '🎂', title: 'Eighty candles', how: 'Live to 80', test: (s) => ageOn(s, s.day) >= 80 },
  { id: 'clean', icon: '😇', title: 'Clean hands', how: 'Reach 60 without a criminal record', test: (s) => ageOn(s, s.day) >= 60 && !s.tags.includes('has_record') },
  { id: 'boss', icon: '👑', title: 'Kingpin', how: 'Reach 90 street rep in any crime path', test: (s) => ['rep_petty', 'rep_drugs', 'rep_cyber', 'rep_cars'].some((k) => (s.counters[k] ?? 0) >= 90) },
  { id: 'family', icon: '👨‍👩‍👧‍👦', title: 'Full house', how: 'Have three children', test: (s) => hasKids(s, 3) },
  { id: 'dynasty', icon: '🌳', title: 'Dynasty', how: 'Play the third generation of a family', test: (s) => s.generation >= 3 },
  { id: 'scholar', icon: '🎓', title: 'Scholar', how: 'Earn a college degree', test: (s) => s.tags.includes('has_degree') },
  { id: 'giver', icon: '🎗️', title: 'Philanthropist', how: 'Give $1,000,000 to good causes', test: (s) => (s.counters.donated ?? 0) >= 1_000_000 },
  { id: 'space', icon: '🚀', title: 'Astronaut', how: 'Take a trip to space', test: (s) => (s.counters.space_trip ?? 0) > 0 },
  { id: 'free', icon: '🌴', title: 'Financially free', how: 'Live off your businesses for three months', test: (s) => (s.counters.free_weeks ?? 0) >= 13 },
  { id: 'landlord', icon: '🏘️', title: 'Landlord', how: 'Own a rental property', test: (s) => s.businesses.some((b) => b.id.startsWith('rental')) },
  { id: 'fit', icon: '💪', title: 'In great shape', how: 'Get fit through regular exercise', test: (s) => s.tags.includes('cond_fit') },
  { id: 'city', icon: '🌆', title: 'Big city lights', how: 'Move to the big city', test: (s) => s.tags.includes('big_city') },
  { id: 'famous', icon: '🌟', title: 'Famous', how: 'Sign a deal with your talent', test: (s) => s.tags.some((t) => t.startsWith('signed_')) },
  { id: 'challenge', icon: '🏅', title: 'Up for a challenge', how: 'Own a home in a challenge life', test: (s) => !!s.challenge && s.tags.includes('has_apartment') },
];

/** Achievements this state has earned that aren't in `known` yet. */
export function newAchievements(s: GameState, known: Set<string>): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !known.has(a.id) && a.test(s));
}

// ---------- Challenges ----------

export interface Challenge {
  id: string;
  icon: string;
  name: string;
  rules: string;
}

export const CHALLENGES: Challenge[] = [
  { id: 'broke', icon: '🪙', name: 'Rags to riches', rules: 'Kicked out at 18 with nothing: $0 instead of $250, and no living with your parents.' },
  { id: 'clean', icon: '😇', name: 'Clean hands', rules: 'Crime is off the table: the Crime app stays empty.' },
  { id: 'alone', icon: '🚶', name: 'All alone', rules: 'No family to call. Everyone you meet, you meet yourself.' },
];

/** Applies a challenge's rules to a fresh life. */
export function applyChallenge(s: GameState, id: string | undefined): GameState {
  if (!id) return s;
  let out: GameState = { ...s, challenge: id };
  if (id === 'broke') out = { ...out, money: 0 };
  if (id === 'clean') out = { ...out, tags: [...out.tags, 'challenge_clean'] };
  if (id === 'alone') out = { ...out, people: [] };
  return out;
}
