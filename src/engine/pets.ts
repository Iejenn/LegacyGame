// Pets: each one costs food every week and gives something back. You adopt
// them at the shelter from the Home app, and only once you have your own place.
//
//   dog            $60    walks lift mood and fitness; guards you if you ever
//                         end up sleeping rough, people give more when you beg
//   cat            $40    sleeps on your feet, mood
//   guinea pig     $25    cheap, small comfort
//   rabbit         $35    cheap, gentle
//   goldfish       $10    almost free, almost no comfort
//   snake          $150   low upkeep, long-lived
//   bearded dragon $120   calm, likes a warm lamp
//   parrot         $300   lives for decades, learns your words
//   horse          $5,000 needs a house of your own (land); rides build fitness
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
  /** Horses need land: a house you own, not a rented room. */
  needsHouse?: boolean;
  hint: string;
  adoptText: string;
  care: { label: string; hint: string; text: string; mood: number; xp?: Record<string, number>; hours?: number };
}

const PETS: PetDef[] = [
  {
    id: 'dog',
    name: 'dog',
    icon: '🐕',
    price: 60,
    food: 20,
    lifespanYears: 12,
    hint: 'Daily walks · guards you if you ever sleep rough · shelters ban dogs · food $20/week',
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
    hint: 'Sleeps on your feet · food $12/week',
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
    hint: 'Cheap · squeaks when you come home · food $5/week',
    adoptText: 'A round, ginger guinea pig squeaks at you like you owe it money. You call him Nugget.',
    care: { label: 'Cuddle the guinea pig', hint: '1 hour · mood +4', text: 'Nugget sits on your chest making tiny purring noises. Nothing bad can happen right now.', mood: 4 },
  },
  {
    id: 'rabbit',
    name: 'rabbit',
    icon: '🐇',
    price: 35,
    food: 8,
    lifespanYears: 9,
    hint: 'Gentle · thumps when it wants attention · food $8/week',
    adoptText: 'A lop-eared rabbit sniffs your hand very seriously, then approves. You call her Clover.',
    care: { label: 'Let the rabbit run', hint: '1 hour · mood +5', text: 'Clover does three zoomies around the room and flops over like she was shot. Pure happiness.', mood: 5 },
  },
  {
    id: 'goldfish',
    name: 'goldfish',
    icon: '🐠',
    price: 10,
    food: 2,
    lifespanYears: 8,
    hint: 'Almost free · a little calm · food $2/week',
    adoptText: 'A goldfish in a plastic bag stares at you with total indifference. You name him Bubbles.',
    care: { label: 'Watch the fish', hint: '1 hour · mood +2', text: 'Bubbles swims left. Then right. It is weirdly relaxing.', mood: 2 },
  },
  {
    id: 'snake',
    name: 'snake',
    icon: '🐍',
    price: 150,
    food: 6,
    lifespanYears: 20,
    hint: 'Low upkeep · lives long · visitors are impressed or terrified · food $6/week',
    adoptText: 'A corn snake curls around your wrist like a bracelet and decides you are warm enough. You call her Noodle.',
    care: { label: 'Hold the snake', hint: '1 hour · mood +3 · calm', text: 'Noodle explores your sleeve, slow and curious. Your heartbeat slows down with her.', mood: 3 },
  },
  {
    id: 'bearded_dragon',
    name: 'bearded dragon',
    icon: '🦎',
    price: 120,
    food: 10,
    lifespanYears: 12,
    hint: 'Calm · loves a warm lamp · eats crickets · food $10/week',
    adoptText: 'A bearded dragon blinks at you from under a heat lamp, unbothered by everything. You name him Basil.',
    care: { label: 'Sunbathe with the lizard', hint: '1 hour · mood +4', text: 'Basil lies on your chest under the lamp, the most relaxed creature alive.', mood: 4 },
  },
  {
    id: 'parrot',
    name: 'parrot',
    icon: '🦜',
    price: 300,
    food: 15,
    lifespanYears: 40,
    hint: 'Lives for decades · learns your words · loud · food $15/week',
    adoptText: 'A grey parrot looks you up and down and says "hello" in a voice exactly like its last owner. You call it Captain.',
    care: { label: 'Teach the parrot a word', hint: '1 hour · mood +6 · Social', text: 'Captain finally says your name. Then he says it forty more times.', mood: 6, xp: { people: 3 } },
  },
  {
    id: 'horse',
    name: 'horse',
    icon: '🐎',
    price: 5000,
    food: 150,
    lifespanYears: 28,
    needsHouse: true,
    hint: 'Needs a house of your own (land) · rides build fitness · stable costs $150/week',
    adoptText: 'A retired racehorse with kind eyes nudges your pocket for apples. You call her Duchess.',
    care: { label: 'Ride the horse', hint: '2 hours · mood +12 · fitness', text: 'You ride Duchess along the fields until the sun goes down. Nothing else exists.', mood: 12, xp: { fitness: 10 }, hours: 2 },
  },
];

const tag = (p: PetDef) => `has_${p.id}`;

function adopt(p: PetDef): ActionDef {
  return {
    id: `adopt_${p.id}`,
    category: 'home',
    icon: p.icon,
    label: `Adopt a ${p.name} ($${p.price})`,
    hint: p.hint,
    hidden: (s) => s.tags.includes(tag(p)),
    unavailableReason: (s) => {
      if (s.hour < 10 || s.hour >= 18) return 'The animal shelter is open 10:00–18:00.';
      // Pets come home with you: you need your own place first.
      if (!s.tags.includes('has_address')) return 'Pets need your own place. Rent a room first.';
      // Your parents' house isn't your own place.
      if (s.tags.includes('lives_with_parent')) return 'Not at your parents\' place: get your own first.';
      if (p.needsHouse && !s.tags.includes('owns_house')) return `A ${p.name} needs land: buy a house first.`;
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
    category: 'home',
    icon: p.icon,
    label: p.care.label,
    hint: p.care.hint,
    hidden: (s) => !s.tags.includes(tag(p)),
    unavailableReason: (s) =>
      (s.counters[`pet_care_day_${p.id}`] ?? 0) === s.day ? 'Already did that today.' : null,
    resolve: (s) => ({
      hours: p.care.hours ?? 1,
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

/** For the Home app (ui/people.tsx PetsCard). */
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
