// Pets: each one costs food every week and gives something back.
//
//   dog         $60   protects you sleeping rough, people give more when you
//                     beg, daily walks lift mood — but shelters ban dogs
//   cat         $40   needs a home; better sleep, mood
//   guinea pig  $25   needs a home; cheap, small comfort
//
// Can't pay for pet food and animal services take them. Pets age, and one
// day they die — which hurts.

import type { ActionDef } from './actions';
import type { Bill, GameState, LogEntry } from './types';

interface PetDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  food: number; // per week
  lifespanYears: number;
  needsHome: boolean;
  hint: string;
  adoptText: string;
  care: { label: string; hint: string; text: string; mood: number; xp?: Record<string, number> };
}

const PETS: PetDef[] = [
  {
    id: 'dog',
    name: 'dog',
    icon: '🐕',
    price: 60,
    food: 20,
    lifespanYears: 12,
    needsHome: false,
    hint: 'Guards you when you sleep rough · people give more · shelters ban dogs · food $20/week',
    adoptText: 'A scruffy mutt with one floppy ear leans against your leg and refuses to move. You name him Biscuit.',
    care: { label: 'Walk the dog', hint: '1 hour · mood +8 · fitness', text: 'Biscuit drags you around the park, delighted by every single smell.', mood: 8, xp: { fitness: 5 } },
  },
  {
    id: 'cat',
    name: 'cat',
    icon: '🐈',
    price: 40,
    food: 12,
    lifespanYears: 15,
    needsHome: true,
    hint: 'Needs a home · sleeps on your feet · food $12/week',
    adoptText: "A grey cat with a torn ear stares at you through the bars, unimpressed. You take her home. She's called Smoke.",
    care: { label: 'Play with the cat', hint: '1 hour · mood +6', text: 'Smoke attacks a piece of string with total commitment, then pretends it never happened.', mood: 6 },
  },
  {
    id: 'guinea_pig',
    name: 'guinea pig',
    icon: '🐹',
    price: 25,
    food: 5,
    lifespanYears: 6,
    needsHome: true,
    hint: 'Needs a home · cheap · squeaks when you come home · food $5/week',
    adoptText: 'A round, ginger guinea pig squeaks at you like you owe it money. You call him Nugget.',
    care: { label: 'Cuddle the guinea pig', hint: '1 hour · mood +4', text: 'Nugget sits on your chest making tiny purring noises. Nothing bad can happen right now.', mood: 4 },
  },
];

const tag = (p: PetDef) => `has_${p.id}`;

function adopt(p: PetDef): ActionDef {
  return {
    id: `adopt_${p.id}`,
    category: 'people',
    icon: p.icon,
    label: `Adopt a ${p.name} ($${p.price})`,
    hint: p.hint,
    hidden: (s) => s.tags.includes(tag(p)),
    unavailableReason: (s) => {
      if (s.hour < 10 || s.hour >= 18) return 'The animal shelter is open 10:00–18:00.';
      if (p.needsHome && !s.tags.includes('has_address')) return `A ${p.name} needs a home. Rent a room first.`;
      if (s.money < p.price) return `You need $${p.price}.`;
      return null;
    },
    resolve: (s) => {
      const bill: Bill = {
        id: `petfood_${p.id}`,
        label: `${p.name[0].toUpperCase()}${p.name.slice(1)} food`,
        amount: p.food,
        everyDays: 7,
        nextDueDay: s.day + 7,
        missed: 0,
        graceDays: 3,
        onDefaultRemoveTags: [tag(p), 'has_pet'],
        onDefaultText: `You couldn't feed your ${p.name}. A neighbour called animal services. They took your ${p.name} away.`,
      };
      return {
        hours: 2,
        mode: 'awake',
        effects: {
          money: -p.price,
          addTags: [tag(p), 'has_pet'],
          addBills: [bill],
          counters: { [`pet_since_${p.id}`]: s.day - (s.counters[`pet_since_${p.id}`] ?? 0) },
          needs: { mood: 20 },
        },
        text: p.adoptText,
      };
    },
  };
}

function care(p: PetDef): ActionDef {
  return {
    id: `pet_${p.id}`,
    category: 'people',
    icon: p.icon,
    label: p.care.label,
    hint: p.care.hint,
    hidden: (s) => !s.tags.includes(tag(p)),
    unavailableReason: (s) =>
      (s.counters[`pet_care_day_${p.id}`] ?? 0) === s.day ? 'Already did that today.' : null,
    resolve: (s) => ({
      hours: 1,
      mode: 'awake',
      effects: {
        needs: { mood: p.care.mood },
        addSkillXp: p.care.xp,
        counters: { [`pet_care_day_${p.id}`]: s.day - (s.counters[`pet_care_day_${p.id}`] ?? 0) },
      },
      text: p.care.text,
    }),
  };
}

export const PET_ACTIONS: ActionDef[] = PETS.flatMap((p) => [care(p), adopt(p)]);

/** For the People tab. */
export function ownedPets(s: GameState) {
  return PETS.filter((p) => s.tags.includes(tag(p))).map((p) => ({
    pet: p,
    years: Math.floor((s.day - (s.counters[`pet_since_${p.id}`] ?? s.day)) / 365),
  }));
}

/** Midnight: old pets can pass away. */
export function processPetsAtMidnight(s: GameState): GameState {
  let state = s;
  for (const p of PETS) {
    if (!state.tags.includes(tag(p))) continue;
    // Shelter animals arrive as young adults; risk starts near the end of life.
    const years = (state.day - (state.counters[`pet_since_${p.id}`] ?? state.day)) / 365 + 2;
    if (years < p.lifespanYears - 2) continue;
    const daily = 0.0015 * (years - (p.lifespanYears - 3)) ** 2;
    // Deterministic per day + pet, so replays stay identical without touching the RNG.
    const hash = Math.imul(state.day, 0x9e3779b1) ^ Math.imul(p.id.length + 7, 40503);
    const roll = ((hash >>> 0) % 10000) / 10000;
    if (roll >= daily) continue;
    const entry: LogEntry = {
      day: state.day,
      hour: state.hour,
      kind: 'warning',
      text: `Your ${p.name} died in the night, curled up in their usual spot. The home is very quiet.`,
    };
    state = {
      ...state,
      tags: state.tags.filter((t) => t !== tag(p)),
      bills: state.bills.filter((b) => b.id !== `petfood_${p.id}`),
      needs: { ...state.needs, mood: Math.max(0, state.needs.mood - 35) },
      log: [...state.log, entry],
    };
  }
  if (!PETS.some((p) => state.tags.includes(tag(p)))) state = { ...state, tags: state.tags.filter((t) => t !== 'has_pet') };
  return state;
}
