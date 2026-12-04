// Eras: the world changes over a family's lifetime.
//
// Decades pass in a dynasty, so work changes too. From the mid-2030s AI and
// robots start taking over routine jobs (checkout, call centres, trucks, bank
// tellers). Those careers hire less and sometimes automate you away, while
// tech and hands-on care work stay safe.

import { yearOf } from './calendar';
import type { GameState } from './types';

export interface Era {
  name: string;
  from: number;
  blurb: string;
}

export const ERAS: Era[] = [
  { name: 'The 2020s', from: 2026, blurb: 'Phones, apps and rising rents.' },
  { name: 'The AI wave', from: 2035, blurb: 'Software starts doing office and checkout work.' },
  { name: 'The robot age', from: 2050, blurb: 'Robots drive trucks and stock shelves. People-work is what\'s left.' },
];

export const eraOf = (s: GameState): Era => [...ERAS].reverse().find((e) => yearOf(s.day) >= e.from)!;

/** Careers that automation eats into, and from which year. */
export const AUTOMATABLE: Record<string, number> = {
  retail: 2035,
  office: 2035,
  bank: 2038,
  warehouse: 2040,
  trucking: 2045,
  diner: 2048,
};

/** 0 (safe) to 1: how far automation has got into this career. */
export function automation(s: GameState, careerId: string): number {
  const from = AUTOMATABLE[careerId];
  if (!from) return 0;
  return Math.max(0, Math.min(1, (yearOf(s.day) - from) / 20));
}
