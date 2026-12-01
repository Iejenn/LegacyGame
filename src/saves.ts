// Save slots in the browser. Three lives (or family lines) side by side.
// Browser storage can be missing or full (private mode etc.), so every
// call is wrapped: the game keeps working, it just won't remember.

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
      return [...parsed, ...empty()].slice(0, SLOT_COUNT);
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
