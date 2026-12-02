// Creates a fresh life. The setup is always the same (kicked out, $25),
// but every life rolls a background and two traits, so no two starts
// play the same.

import { BACKGROUNDS, getItem, TRAITS } from './content';
import { addNeeds } from './needs';
import { Rng } from './rng';
import type { GameState, StartEffects, TraitDef } from './types';

// Picked from the seed so the same seed always gives the same person.
const NAMES = ['Alex Morgan', 'Sam Rivera', 'Jordan Blake', 'Casey Novak', 'Riley Quinn', 'Jamie Cole', 'Taylor Reed', 'Drew Harper'];

export const INTRO_TEXT = [
  'This morning your parents put your bag on the porch and locked the door.',
  'You have $25, the clothes you are wearing, and nowhere to go.',
];

export function applyStart(state: GameState, start: StartEffects | undefined): GameState {
  if (!start) return state;
  const tags = [...state.tags, ...(start.tags ?? [])];
  for (const id of start.items ?? []) tags.push(...(getItem(id)?.grants ?? []));
  const skills = { ...state.skills };
  for (const [k, v] of Object.entries(start.skills ?? {})) skills[k] = (skills[k] ?? 0) + v;
  const counters = { ...state.counters };
  for (const [k, v] of Object.entries(start.counters ?? {})) counters[k] = (counters[k] ?? 0) + v;
  return {
    ...state,
    money: Math.max(0, state.money + (start.money ?? 0)),
    needs: addNeeds(state.needs, start.needs ?? {}),
    inventory: [...state.inventory, ...(start.items ?? [])],
    tags: [...new Set(tags)],
    skills,
    counters,
  };
}

/** Two traits that don't exclude each other. */
export function rollTraits(rng: Rng): TraitDef[] {
  const pool = [...TRAITS];
  const picked: TraitDef[] = [];
  while (picked.length < 2 && pool.length > 0) {
    const [trait] = pool.splice(rng.int(0, pool.length - 1), 1);
    const clash = picked.some((p) => p.excludes?.includes(trait.id) || trait.excludes?.includes(p.id));
    if (!clash) picked.push(trait);
  }
  return picked;
}

export function newGame(seed: number = Date.now()): GameState {
  const rng = new Rng(seed | 0);
  const background = BACKGROUNDS[rng.int(0, BACKGROUNDS.length - 1)];
  const traits = rollTraits(rng);
  const startAge = rng.int(18, 26);
  const birthdayDoy = rng.int(0, 364);

  let state: GameState = {
    name: NAMES[Math.abs(seed | 0) % NAMES.length],
    day: 1,
    hour: 14, // kicked out after lunch
    money: 25,
    needs: { food: 60, energy: 70, hygiene: 70, health: 90, mood: 30 },
    tags: traits.map((t) => `trait_${t.id}`),
    inventory: [],
    bills: [],
    skills: {},
    job: null,
    leads: [],
    lastJobSearch: {},
    counters: { clothes_day: 1 },
    backgroundId: background.id,
    startAge,
    birthdayDoy,
    startDay: 1,
    traitIds: traits.map((t) => t.id),
    pendingChoice: null,
    people: [],
    businesses: [],
    generation: 1,
    log: [],
    alive: true,
    causeOfDeath: null,
    rngState: rng.state,
  };

  state = applyStart(state, background.start);
  for (const trait of traits) state = applyStart(state, trait.start);

  const lines = [
    background.intro,
    INTRO_TEXT[0],
    `You have $${state.money}, the clothes you are wearing, and nowhere to go.`,
    `Your traits: ${traits.map((t) => t.name).join(' and ')}. (See the You tab.)`,
    // Newest line shows first: point new players at the way out.
    'Tip: day labour on the Street pays $70 cash (6:00–9:00). The guide is under You → How to play.',
  ];
  return { ...state, log: lines.map((text) => ({ day: 1, hour: 14, text, kind: 'event' as const })) };
}
