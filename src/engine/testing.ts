// Test helpers. Most lives now start at home with your parents (home.ts);
// tests about the street, shelters and first rooms need a homeless start.

import { ROOM_TAGS } from './home';
import type { GameState } from './types';

/** The same life, but on the street: no room, no parents' home, no board. */
export const homeless = (s: GameState): GameState => ({
  ...s,
  tags: s.tags.filter((t) => !ROOM_TAGS.includes(t) && t !== 'lives_with_parent'),
  bills: s.bills.filter((b) => b.id !== 'board'),
});
