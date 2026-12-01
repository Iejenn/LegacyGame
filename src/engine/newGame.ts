// Creates a fresh life: the fixed intro from the design doc.

import type { GameState } from './types';

export const INTRO_TEXT = [
  'Two weeks ago you lost your job.',
  'This morning your parents put your bag on the porch and locked the door.',
  'You have $25, the clothes you are wearing, and nowhere to go.',
];

// Picked from the seed so the same seed always gives the same person.
const NAMES = ['Alex Morgan', 'Sam Rivera', 'Jordan Blake', 'Casey Novak', 'Riley Quinn', 'Jamie Cole', 'Taylor Reed', 'Drew Harper'];

export function newGame(seed: number = Date.now()): GameState {
  return {
    name: NAMES[Math.abs(seed | 0) % NAMES.length],
    day: 1,
    hour: 14, // kicked out after lunch
    money: 25,
    needs: { food: 60, energy: 70, hygiene: 70, health: 90, mood: 30 },
    tags: [],
    inventory: [],
    bills: [],
    skills: {},
    job: null,
    leads: [],
    lastJobSearch: {},
    log: INTRO_TEXT.map((text) => ({ day: 1, hour: 14, text, kind: 'event' as const })),
    alive: true,
    causeOfDeath: null,
    rngState: seed | 0,
  };
}
