// Your home basics: the tags a room gives you, and living with your parents.
// Kept free of game imports so newGame, housing and purchases can all use it.

import { paydayOnOrAfter } from './calendar';
import type { Bill, GameState } from './types';

/** Tags a rented room gives you; all removed again if you're evicted. */
export const ROOM_TAGS = ['has_address', 'has_bed', 'has_power_outlet', 'has_shower', 'has_kitchen'];

// ---------- Living with your parents ----------
// Most lives start at 18 still living at home (not Rags to riches, not
// without parents). It's cheap, but it isn't yours: moving out is a goal.

/** Any living parent takes you in at 18 (Ian: only Rags to riches starts on the street).
 *  Raise this to let bad relationships mean a street start again. */
export const HOME_IF_CLOSENESS = 0;

/** What your parents ask each week for food and a bed. */
export const PARENTS_BOARD = 50;
export const atParents = (s: GameState) => s.tags.includes('lives_with_parent');

export function boardBill(state: GameState): Bill {
  return {
    id: 'board',
    label: 'Board (your parents)',
    amount: PARENTS_BOARD,
    everyDays: 7,
    nextDueDay: paydayOnOrAfter(state.day, 7),
    missed: 0,
    graceDays: 3,
    onDefaultRemoveTags: [...ROOM_TAGS, 'lives_with_parent'],
    onDefaultText: 'You stopped paying your share. Your parents put your bag on the porch: time to stand on your own feet.',
  };
}

/** Start an adult life at home: a bed, a kitchen, an address, and $50 a week. */
export function moveInWithParents(s: GameState): GameState {
  return {
    ...s,
    tags: [...new Set([...s.tags, ...ROOM_TAGS, 'lives_with_parent'])],
    bills: [...s.bills.filter((b) => b.id !== 'board'), boardBill(s)],
  };
}
