// Creates a fresh life. The setup is always the same (kicked out, $25),
// but every life rolls a background and two traits, so no two starts
// play the same.

import { HOME_IF_CLOSENESS, moveInWithParents, PARENTS_BOARD } from './home';
import { addMessage, withPhone } from './wazzapp';
import { BACKGROUNDS, getItem, TRAITS } from './content';
import { addNeeds } from './needs';
import { addStartingFamily, randomFullName } from './family';
import { applyChallenge } from './meta';
import { Rng } from './rng';
import type { Gender, GameState, StartEffects, TraitDef } from './types';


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

/** Cash when you're kicked out at 18 (Rags to riches: $0). */
export const START_MONEY = 250;

/** What the player picked on the new-life screen (all optional). */
export interface StartChoices {
  name?: string;
  gender?: Gender;
}

export function newGame(seed: number = Date.now(), challenge?: string, choices: StartChoices = {}): GameState {
  const rng = new Rng(seed | 0);
  const background = BACKGROUNDS[rng.int(0, BACKGROUNDS.length - 1)];
  const traits = rollTraits(rng);
  // Everyone is kicked out at 18 (playing from birth, you choose when to leave).
  // The roll stays so every seed still gives the same life as before.
  rng.int(18, 26);
  const startAge = 18;
  const birthdayDoy = rng.int(0, 364);

  let state: GameState = {
    // 60 × 60 first and last names, picked from the seed.
    name: choices.name?.trim() || randomFullName(rng),
    gender: choices.gender ?? (['woman', 'man', 'nonbinary'] as const)[rng.int(0, 99) < 48 ? 0 : rng.int(0, 99) < 96 ? 1 : 2],
    day: 1,
    hour: 14, // kicked out after lunch
    // Enough to survive a few days, not quite enough for a room ($260).
    money: START_MONEY,
    needs: { food: 60, energy: 70, hygiene: 70, health: 90, mood: 30 },
    tags: traits.map((t) => `trait_${t.id}`),
    inventory: [],
    bills: [],
    skills: {},
    job: null,
    leads: [],
    lastJobSearch: {},
    // Looks 20–90: helps with dating and a little at interviews.
    counters: { clothes_day: 1, looks: 20 + (Math.abs(seed | 0) % 71) },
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
  // Family: parents, maybe siblings and a grandparent (People tab).
  state = addStartingFamily(state, rng, startAge);
  state = { ...state, rngState: rng.state };
  // Optional challenge rules (meta.ts), before the intro so it reads right.
  state = applyChallenge(state, challenge);
  const closest = [...state.people].sort((a, b) => b.closeness - a.closeness)[0];
  // Most lives start at home with your parents ($50 a week). On the street
  // only in Rags to riches, or when no parent will have you (foster care,
  // Alone, or parents you fell out with).
  const parent = [...state.people].filter((p) => p.role === 'parent').sort((a, b) => b.closeness - a.closeness)[0];
  const home = challenge !== 'broke' && !!parent && parent.closeness >= HOME_IF_CLOSENESS;
  if (home) state = moveInWithParents(state);

  const lines = home
    ? [
        background.intro,
        `You're ${startAge} and still living with your parents. They want $${PARENTS_BOARD} a week for board, every Saturday.`,
        `You have $${state.money} and your phone. Time to build a life, and one day a place of your own.`,
        `Your traits: ${traits.map((t) => t.name).join(' and ')}. (See the You app.)`,
        // Newest line shows first: point new players at what to do.
        'Tip: the Jobs app shows where you would be hired. The guide is under You → How to play.',
      ]
    : [
        background.intro,
        INTRO_TEXT[0],
        `You have $${state.money}, your phone, the clothes you are wearing, and nowhere to go.`,
        `Your traits: ${traits.map((t) => t.name).join(' and ')}. (See the You app.)`,
        ...(closest && closest.closeness >= 40
          ? [`${closest.name.split(' ')[0]} texts: "I heard. If you need anything, call me." (Wazzapp)`]
          : ['Your family isn\'t answering. You\'re on your own for now. (Wazzapp)']),
        'Tip: day labour on the Street pays $70 cash (6:00–9:00). The guide is under You → How to play.',
      ];
  // You always have your phone (all your apps live on it); someone checks in on Wazzapp.
  state = withPhone(state);
  const withText = home
    ? addMessage(state, { personId: parent.id, from: 'them', text: `Dinner's at 6. And don't forget the $${PARENTS_BOARD} on Saturday 😉`, replies: ['I won\'t forget 😅', 'What\'s for dinner?', 'Deal ❤️'], unread: true, open: true })
    : closest && closest.closeness >= 40
      ? addMessage(state, { personId: closest.id, from: 'them', text: 'I heard. If you need anything, call me.', replies: ['Thank you. That means a lot ❤️', 'I\'ll be ok. Thanks', 'I might take you up on that'], unread: true, open: true })
      : state;
  return { ...withText, log: lines.map((text) => ({ day: 1, hour: 14, text, kind: 'event' as const })) };
}
