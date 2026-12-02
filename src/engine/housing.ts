// Places to sleep, from worst to best. Each step up costs more but
// protects you better — this is the first real money sink in the game.
//
//   street   free     hurts health/mood, theft risk
//   shelter  free     limited beds, check-in 18–23, some theft risk
//   motel    $40/night safe, shower, good sleep
//   room     $150/week + $150 deposit, gives you an address (unlocks more later)

import type { ActionDef } from './actions';
import { worldMod } from './world';
import type { Bill, GameState } from './types';

export const ROOM_RENT = 110;
export const ROOM_DEPOSIT = 110;
export const MOTEL_PRICE = 40;

export function tooAwakeToSleep(s: GameState): string | null {
  // At night (21:00–4:00) you can always go to bed unless fully rested,
  // so a lazy Sunday doesn't make you miss Monday's shift.
  const night = s.hour >= 21 || s.hour < 4;
  return s.needs.energy > (night ? 97 : 85) ? "You're not tired enough to sleep." : null;
}

const hasRoom = (s: GameState) => s.tags.includes('has_address');

/** Tags a rented room gives you; all removed again if you're evicted. */
export const ROOM_TAGS = ['has_address', 'has_bed', 'has_power_outlet', 'has_shower', 'has_kitchen'];

function rentBill(state: GameState): Bill {
  return {
    id: 'rent',
    label: 'Rent',
    amount: ROOM_RENT,
    everyDays: 7,
    nextDueDay: state.day + 7,
    missed: 0,
    graceDays: 2,
    onDefaultRemoveTags: ROOM_TAGS,
    onDefaultText: "You couldn't pay the rent. The landlord changed the locks and kept your deposit.",
    annualIncrease: 0.03,
    nextIncreaseDay: state.day + 365,
  };
}

export const HOUSING_ACTIONS: ActionDef[] = [
  {
    // From the Cousin in town trait or a friend's offer: a few free nights.
    id: 'sleep_couch',
    category: 'home',
    icon: '🛋️',
    label: "Sleep on a friend's couch",
    hint: 'Free · safe · a few nights only',
    hidden: (s) => !(s.counters.couch_nights > 0),
    unavailableReason: (s) => {
      if (!(s.counters.couch_nights > 0)) return 'Nobody is offering you a couch.';
      return tooAwakeToSleep(s);
    },
    resolve: (state) => {
      const left = state.counters.couch_nights - 1;
      return {
        hours: 8,
        mode: 'sleeping',
        effects: { counters: { couch_nights: -1 }, needs: { hygiene: 25, health: 3, mood: 4 } },
        text:
          left === 0
            ? 'Your last night on the couch. In the morning you fold the blanket and say thank you.'
            : `You sleep on the couch. ${left} ${left === 1 ? 'night' : 'nights'} left before you've overstayed.`,
      };
    },
  },
  {
    id: 'sleep_shelter',
    category: 'home',
    icon: '🏚️',
    label: 'Night shelter (free)',
    hint: 'Check-in 18:00–23:00 · before 20:00 you almost always get a bed, after 22:00 it\'s a gamble',
    unavailableReason: (s) => {
      if (s.tags.includes('has_dog')) return 'No dogs allowed at the shelter.';
      if (s.hour < 18 || s.hour > 23) return 'The shelter only checks people in from 18:00 to 23:00.';
      return tooAwakeToSleep(s);
    },
    resolve: (state, rng) => {
      // Arriving early gives a much better chance at a bed.
      const fullChance = (state.hour <= 19 ? 0.15 : state.hour <= 21 ? 0.4 : 0.7) + worldMod(state, 'shelterFull');
      if (rng.chance(fullChance)) {
        return {
          hours: 1,
          mode: 'awake',
          effects: { needs: { mood: -8 } },
          text: 'The shelter is full. The volunteer shakes her head: "Come earlier tomorrow."',
        };
      }
      return {
        hours: 8,
        mode: 'sleeping',
        // Bad lungs trait: crowded shelters spread every cough.
        effects: { needs: { hygiene: 15, mood: -2, food: 10, health: state.tags.includes('trait_bad_lungs') ? -3 : 0 } },
        text: 'You get a cot, a bowl of soup and a lukewarm shower. Someone snores all night.',
      };
    },
  },
  {
    id: 'sleep_motel',
    category: 'home',
    icon: '🛏️',
    label: `Motel room ($${MOTEL_PRICE})`,
    hint: '8 hours · safe, shower, proper rest',
    unavailableReason: (s) => {
      if (s.money < MOTEL_PRICE) return `You need $${MOTEL_PRICE}.`;
      return tooAwakeToSleep(s);
    },
    resolve: () => ({
      hours: 8,
      mode: 'sleeping',
      effects: { money: -MOTEL_PRICE, needs: { hygiene: 40, health: 4, mood: 8 } },
      text: 'A locked door, a real bed and a hot shower. You sleep like a stone.',
    }),
  },
  {
    id: 'rent_room',
    category: 'home',
    hidden: (s) => s.tags.includes('has_apartment') || s.tags.includes('owns_house'),
    icon: '🔑',
    label: `Rent a room ($${ROOM_RENT + ROOM_DEPOSIT})`,
    hint: `$${ROOM_RENT}/week + $${ROOM_DEPOSIT} deposit · gives you an address · landlords want hygiene 40+`,
    unavailableReason: (s) => {
      if (hasRoom(s)) return 'You already rent a room.';
      if (s.hour < 9 || s.hour >= 19) return 'Landlords only show rooms from 9:00 to 19:00.';
      if (s.money < ROOM_RENT + ROOM_DEPOSIT) return `You need $${ROOM_RENT + ROOM_DEPOSIT} (first week + deposit).`;
      // Readable cause and effect: looking rough costs you the room.
      if (s.needs.hygiene < 40) return 'Landlords take one look at you and say no (hygiene 40+).';
      return null;
    },
    resolve: (state) => ({
      hours: 2,
      mode: 'awake',
      effects: {
        money: -(ROOM_RENT + ROOM_DEPOSIT),
        addTags: ROOM_TAGS,
        addBills: [rentBill(state)],
        needs: { mood: 25 },
      },
      text: 'You sign the lease for a small room above a laundromat. It has a lock. It is yours.',
    }),
  },
  {
    id: 'sleep_room',
    category: 'home',
    icon: '🏠',
    label: 'Sleep at home',
    hint: '8 hours · best rest · better homes rest better',
    hidden: (s) => !hasRoom(s),
    unavailableReason: (s) => (hasRoom(s) ? tooAwakeToSleep(s) : "You don't have a home."),
    resolve: (s) => {
      // Better homes = better nights. A cat on the bed helps too.
      const house = s.tags.includes('owns_house');
      const flat = s.tags.includes('has_apartment');
      const cat = s.tags.includes('has_cat') ? 3 : 0;
      return {
        hours: 8,
        mode: 'sleeping',
        effects: {
          needs: house
            ? { hygiene: 40, health: 8, mood: 12 + cat }
            : flat
              ? { hygiene: 35, health: 6, mood: 9 + cat }
              : { hygiene: 30, health: 5, mood: 6 + cat },
        },
        text: house
          ? 'You sleep in your own house. Nobody can take this away.'
          : flat
            ? 'You sleep in your apartment. Quiet, warm, yours.'
            : 'You sleep in your own bed, door locked.',
      };
    },
  },
];
