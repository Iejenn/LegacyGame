// Cross-life memory kept in this browser: achievements and the Hall of Fame.
// (Separate from save slots, so deleting a life doesn't erase its legend.)

import type { LifeRecord } from './engine/types';

const ACH_KEY = 'legacy-achievements';
const HALL_KEY = 'legacy-hall';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or private mode: nothing we can do.
  }
}

export const loadAchievements = () => new Set(read<string[]>(ACH_KEY, []));
export const saveAchievements = (ids: Set<string>) => write(ACH_KEY, [...ids]);

export interface HallEntry extends LifeRecord {
  /** Lives in the family line before this one (dynasty length). */
  dynasty: number;
  dynastyScore: number;
  at: number; // when it was recorded (ms), to keep the list unique
}

export const loadHall = () => read<HallEntry[]>(HALL_KEY, []);

/** Adds a finished life; keeps the 30 most remarkable (by net worth). */
export function addToHall(entry: HallEntry): HallEntry[] {
  const hall = loadHall().filter((h) => !(h.name === entry.name && h.generation === entry.generation && h.age === entry.age));
  const next = [...hall, entry].sort((a, b) => b.netWorth - a.netWorth).slice(0, 30);
  write(HALL_KEY, next);
  return next;
}
