// Save slots in the browser. Three lives (or family lines) side by side.
// Browser storage can be missing or full (private mode etc.), so every
// call is wrapped: the game keeps working, it just won't remember.

import { tidyChats, withPhone } from './engine/wazzapp';
import type { GameState } from './engine/types';

// Bumped whenever GameState changes shape; older saves are ignored.
// v9: businesses and investments.
const VERSION = 9;
const KEY = `legacy-slots-v${VERSION}`;
const OLD_SINGLE_SAVE = `legacy-save-v${VERSION}`;
export const SLOT_COUNT = 3;

export type Slots = (GameState | null)[];

function empty(): Slots {
  return Array.from({ length: SLOT_COUNT }, () => null);
}

export function loadSlots(): Slots {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Slots;
      // Older saves: everyone has a phone now (all the apps live on it).
      return [...parsed, ...empty()].slice(0, SLOT_COUNT).map((s) => (s ? tidyChats(withPhone(s)) : s));
    }
    // One-time move of the old single save into slot 1.
    const old = localStorage.getItem(OLD_SINGLE_SAVE);
    const slots = empty();
    if (old) slots[0] = JSON.parse(old) as GameState;
    return slots;
  } catch {
    return empty();
  }
}

function write(slots: Slots): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(slots));
    localStorage.removeItem(OLD_SINGLE_SAVE);
  } catch {
    /* storage unavailable: play on without saving */
  }
}

export function saveSlot(index: number, state: GameState): Slots {
  const slots = loadSlots();
  slots[index] = state;
  write(slots);
  return slots;
}

export function deleteSlot(index: number): Slots {
  const slots = loadSlots();
  slots[index] = null;
  write(slots);
  return slots;
}

// ---------- Backups ----------
// Saves live in this browser only. A backup file lets you keep a life safe,
// or move it to another phone or computer.

export function backupFile(state: GameState): { name: string; text: string } {
  const safe = state.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return { name: `legacy-${safe}-gen${state.generation}.json`, text: JSON.stringify({ legacyBackup: VERSION, state }) };
}

/** A backup file's text → the life inside, or null if it doesn't look right. */
export function readBackup(text: string): GameState | null {
  try {
    const data = JSON.parse(text) as { legacyBackup?: number; state?: GameState };
    const s = data.state;
    if (!s || typeof s.name !== 'string' || typeof s.day !== 'number' || !s.needs || !Array.isArray(s.people ?? [])) return null;
    return tidyChats(withPhone({ ...s, people: s.people ?? [] }));
  } catch {
    return null;
  }
}
