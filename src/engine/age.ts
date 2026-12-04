import { maxHealthFor } from './health';
// Age and birthdays. You start between 18 and 26 with a random birthday;
// every birthday is a small moment in the log. Later, age will matter
// (health in old age, and death — the game's one certainty).

import { dateLabel, dayOfYear } from './calendar';
import type { GameState, LogEntry } from './types';

/** Your age on a given game day. */
export function ageOn(s: GameState, day: number): number {
  // Days from the start until the first birthday (the start day itself never is one).
  const first = ((s.birthdayDoy - dayOfYear(s.startDay) + 365) % 365) || 365;
  const passed = day - s.startDay - first;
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

// ---------- Getting old ----------

/** Your body's ceiling: health can't go above this as you age. */
export function maxHealth(age: number): number {
  return age < 45 ? 100 : Math.max(30, Math.round(100 - (age - 45) * 1.4));
}

/** Yearly chance of dying of old age: ~2% at 70, ~6% at 80, ~18% at 90. */
export function yearlyDeathChance(age: number): number {
  if (age < 50) return 0;
  return Math.min(0.9, 0.02 * Math.exp(0.11 * (age - 70)));
}

/** Midnight: the body ages; one night it doesn't wake up. */
export function processAgingAtMidnight(s: GameState): GameState {
  const age = ageOn(s, s.day);
  // Habits and conditions move the cap too (health.ts).
  const cap = maxHealthFor(s);
  let state = s.needs.health > cap ? { ...s, needs: { ...s.needs, health: cap } } : s;

  const daily = yearlyDeathChance(age) / 365;
  if (daily > 0) {
    // Deterministic per day (no RNG draw), so replays stay identical.
    const hash = Math.imul(s.day + s.birthdayDoy * 1000, 0x9e3779b1) ^ Math.imul(s.startAge, 0x85ebca6b);
    if (((hash >>> 0) % 1_000_000) / 1_000_000 < daily) {
      const cause = `${s.name} died peacefully in their sleep, aged ${age}.`;
      state = {
        ...state,
        alive: false,
        causeOfDeath: cause,
        log: [...state.log, { day: s.day, hour: s.hour, text: cause, kind: 'death' }],
      };
    }
  }
  return state;
}
