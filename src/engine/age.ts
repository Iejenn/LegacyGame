// Age and birthdays. You start between 18 and 26 with a random birthday;
// every birthday is a small moment in the log. Later, age will matter
// (health in old age, and death — the game's one certainty).

import { dateLabel, dayOfYear } from './calendar';
import type { GameState, LogEntry } from './types';

/** Your age on a given game day. */
export function ageOn(s: GameState, day: number): number {
  // Days from day 1 until the first birthday (day 1 itself never is one).
  const first = ((s.birthdayDoy - dayOfYear(1) + 365) % 365) || 365;
  const passed = day - 1 - first;
  return passed < 0 ? s.startAge : s.startAge + 1 + Math.floor(passed / 365);
}

export const birthdayLabel = (s: GameState) => dateLabel(s.birthdayDoy);

const BIRTHDAY_LINES = [
  'Nobody remembers. You buy yourself nothing and pretend it is a normal day.',
  'You count the candles you would have had. It feels like a lot.',
  'Another year. Still here. That counts for something.',
];

/** Midnight: if today is your birthday, mark it. */
export function processBirthdayAtMidnight(s: GameState): GameState {
  if (dayOfYear(s.day) !== s.birthdayDoy) return s;
  const age = ageOn(s, s.day);
  let text = `🎂 Today you turn ${age}. `;
  let mood = 0;
  if (s.tags.includes('friend_jamie')) {
    text += 'Jamie sends a message: "Happy birthday! Drinks on me soon?"';
    mood = 12;
  } else if (s.job) {
    text += 'A coworker found out and brought a cupcake with a candle in it.';
    mood = 8;
  } else {
    text += BIRTHDAY_LINES[age % BIRTHDAY_LINES.length];
    mood = -4;
  }
  const entry: LogEntry = { day: s.day, hour: s.hour, kind: 'event', text };
  return {
    ...s,
    needs: { ...s.needs, mood: Math.max(0, Math.min(100, s.needs.mood + mood)) },
    log: [...s.log, entry],
  };
}
