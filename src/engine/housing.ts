// Places to sleep, from worst to best. Each step up costs more but
// protects you better — this is the first real money sink in the game.
//
//   street   free     hurts health/mood, theft risk
//   shelter  free     limited beds, check-in 18–23, some theft risk
//   motel    $40/night safe, shower, good sleep
//   room     $150/week + $150 deposit, gives you an address (unlocks more later)

import type { ActionDef } from './actions';
import { getCareer } from './content';
import { homeMoodBonus } from './wealth';
import { worldMod } from './world';
import { paydayOnOrAfter, shortDate } from './calendar';
import type { Bill, GameState } from './types';
import { ROOM_TAGS, PARENTS_BOARD, atParents, boardBill } from './home';

export const ROOM_RENT = 110;
export const ROOM_DEPOSIT = 150;
export const MOTEL_PRICE = 40;

export function tooAwakeToSleep(s: GameState): string | null {
  // At night (21:00–4:00) you can always go to bed unless fully rested,
  // so a lazy Sunday doesn't make you miss Monday's shift.
  const night = s.hour >= 21 || s.hour < 4;
  return s.needs.energy > (night ? 97 : 85) ? "You're not tired enough to sleep." : null;
}

const hasRoom = (s: GameState) => s.tags.includes('has_address');

const parentOf = (s: GameState) => [...s.people].filter((p) => p.role === 'parent').sort((a, b) => b.closeness - a.closeness)[0];

/** Midnight: if your last parent dies while you live with them, the board
 *  stops and the family home stays yours to live in. */
export function processParentsHomeAtMidnight(s: GameState): GameState {
  if (!atParents(s) || parentOf(s) || !s.bills.some((b) => b.id === 'board')) return s;
  return {
    ...s,
    bills: s.bills.filter((b) => b.id !== 'board'),
    log: [...s.log, { day: s.day, hour: s.hour, kind: 'event', text: '🏡 The family home is quiet now. Nobody asks for board anymore. It\'s yours to live in.' }],
  };
}


// Room tags and living with your parents live in home.ts (no imports, so
// newGame can use them without a circular import).
export { ROOM_TAGS, PARENTS_BOARD, atParents, boardBill, moveInWithParents } from './home';

function rentBill(state: GameState): Bill {
  return {
    id: 'rent',
    label: 'Rent',
    amount: ROOM_RENT,
    everyDays: 7,
    // Due on payday (Sat 00:00, wages are paid first), so a new job's first
    // pay always lands before the first rent. The first week paid up front
    // covers 7–13 days.
    nextDueDay: paydayOnOrAfter(state.day, 7),
    missed: 0,
    graceDays: 2,
    onDefaultRemoveTags: ROOM_TAGS,
    onDefaultText: "You couldn't pay the rent. The landlord changed the locks and kept your deposit.",
    annualIncrease: 0.03,
    nextIncreaseDay: state.day + 365,
  };
}

// ---------- Alarm clock ----------
// Sleep normally runs 8 hours. With an alarm set you wake at that hour
// instead (if it's 3+ hours away), e.g. to catch day labour after a late shift.
export const ALARM_HOURS = [5, 6, 7];

/** Alarm hour, or null when off. Stored as hour + 1 so 0 means unset. */
export const alarmOf = (s: GameState): number | null => (s.counters.alarm ? s.counters.alarm - 1 : null);

export function setAlarm(s: GameState, hour: number | null): GameState {
  const counters = { ...s.counters, alarm: hour === null ? 0 : hour + 1 };
  return { ...s, counters };
}

/** Sleep spots with a real bed, where you sleep until your alarm or morning. */
export const SLEEP_IN = ['sleep_room', 'sleep_shelter', 'sleep_motel', 'sleep_couch'];

/** Without an alarm, a night in a bed ends around this hour. */
export const HOME_WAKE_HOUR = 7;

/** Hours to sleep: 8, or until the alarm when that's sooner (min 3).
 *  At home (`untilMorning`) you sleep in: until your alarm, or until 7:00
 *  without one, up to 13 hours. Going to bed at 20:00 no longer wakes you at 4. */
export function sleepHours(s: GameState, planned: number, untilMorning = false): number {
  const alarm = alarmOf(s);
  if (untilMorning) {
    // No alarm but an early shift? Your body clock wakes you an hour before it.
    const shift = s.job ? getCareer(s.job.careerId)?.shift.onTimeBy : undefined;
    const target = alarm ?? (shift !== undefined && shift <= HOME_WAKE_HOUR ? shift - 1 : HOME_WAKE_HOUR);
    const until = (target - s.hour + 24) % 24;
    // With an alarm: wake when it rings. Without one: only ever sleep longer than planned, never shorter.
    // Up to 13 hours: the shelter lets you in from 18:00, and 18:00 → 7:00 is 13.
    if (until >= 3 && until <= 13 && (alarm !== null || until >= planned)) return until;
    return planned;
  }
  if (alarm === null) return planned;
  const until = (alarm - s.hour + 24) % 24;
  return until >= 3 && until < planned ? until : planned;
}

/** The rent bill (room or apartment) that's overdue or due within 2 days. */
function rentDueSoon(s: GameState): Bill | undefined {
  return s.bills.find((b) => b.id.startsWith('rent') && (b.missed > 0 || b.nextDueDay - s.day <= 2));
}

export const HOUSING_ACTIONS: ActionDef[] = [
  {
    // Pay by hand: catch up on overdue rent, or pay early to be safe.
    id: 'pay_rent',
    category: 'home',
    icon: '🧾',
    label: 'Pay rent now',
    hidden: (s) => !rentDueSoon(s),
    hint: 'Pay the landlord now instead of on the due date',
    unavailableReason: (s) => {
      const bill = rentDueSoon(s);
      if (!bill) return 'No rent due.';
      if (s.money < bill.amount) return `You need $${bill.amount}.`;
      return null;
    },
    resolve: (s) => {
      const bill = rentDueSoon(s)!;
      // Overdue: this pays the missed week. Not yet due: this pays the coming one.
      const paid: Bill = { ...bill, missed: 0, nextDueDay: bill.nextDueDay + bill.everyDays };
      return {
        hours: 0,
        mode: 'awake',
        effects: { money: -bill.amount, removeBills: [bill.id], addBills: [paid] },
        text: `You pay $${bill.amount} ${bill.label.toLowerCase()}. Next due ${shortDate(paid.nextDueDay)}.`,
      };
    },
  },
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
    hidden: (s) => hasRoom(s), // you've moved past this stage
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
    hidden: (s) => hasRoom(s), // you've moved past this stage
    icon: '🛏️',
    label: `Motel room ($${MOTEL_PRICE})`,
    hint: 'Until your alarm (or 7:00) · safe, shower, proper rest',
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
    // Living with your parents you can still move out into your own room.
    hidden: (s) => hasRoom(s) && !atParents(s),
    icon: '🔑',
    label: `Rent a room ($${ROOM_RENT + ROOM_DEPOSIT})`,
    hint: `$${ROOM_RENT}/week + $${ROOM_DEPOSIT} deposit · gives you an address · landlords want hygiene 40+`,
    unavailableReason: (s) => {
      if (hasRoom(s) && !atParents(s)) return 'You already rent a room.';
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
        // Moving out of your parents' place: no more board.
        removeTags: ['lives_with_parent'],
        removeBills: ['board'],
        addBills: [rentBill(state)],
        needs: { mood: 25 },
      },
      text: `${atParents(state) ? 'You move out of your parents\' place. ' : ''}You sign the lease for a small room above a laundromat. It has a lock. It is yours. Rent is due every Saturday, right after payday: next on ${shortDate(paydayOnOrAfter(state.day, 7))}.`,
    }),
  },
  {
    // The way back home when things go wrong (or to save money).
    id: 'live_with_parents',
    category: 'home',
    icon: '🏡',
    label: `Move back in with your parents ($${PARENTS_BOARD}/week)`,
    hint: 'A bed, a shower, a kitchen and an address · cheap, but not your own place',
    hidden: (s) => hasRoom(s) || !parentOf(s),
    unavailableReason: (s) => {
      // The challenge is making it on your own.
      if (s.challenge === 'broke') return 'Rags to riches: no going back home.';
      const parent = parentOf(s)!;
      if (parent.closeness < 30) return `${parent.name.split(' ')[0]} won't take you back (closeness 30+).`;
      if (s.money < PARENTS_BOARD) return `You need $${PARENTS_BOARD} for the first week.`;
      return null;
    },
    resolve: (s) => ({
      hours: 2,
      mode: 'awake',
      effects: {
        money: -PARENTS_BOARD,
        addTags: [...ROOM_TAGS, 'lives_with_parent'],
        addBills: [boardBill(s)],
        needs: { mood: 10 },
      },
      text: `${parentOf(s)!.name.split(' ')[0]} opens the door, sighs, and hugs you. Your old room is exactly as you left it. $${PARENTS_BOARD} a week, every Saturday.`,
    }),
  },
  {
    // A quick recharge between things, without losing the whole night.
    id: 'nap_home',
    category: 'home',
    icon: '🛋️',
    label: 'Nap on the couch',
    hint: '1 hour · energy +15 · any time',
    hidden: (s) => !hasRoom(s),
    unavailableReason: (s) => (s.needs.energy >= 85 ? "You're not tired enough to nap." : null),
    resolve: () => ({
      hours: 1,
      mode: 'sleeping', // sleeping gives +10 energy an hour; the effect adds the rest
      effects: { needs: { energy: 5, mood: 2 } },
      text: 'You doze off on the couch with the TV on. Not a real sleep, but it helps.',
    }),
  },
  {
    id: 'sleep_room',
    category: 'home',
    icon: '🏠',
    label: 'Sleep at home',
    hint: 'Until your alarm (or 7:00) · best rest · better homes rest better',
    hidden: (s) => !hasRoom(s),
    unavailableReason: (s) => (hasRoom(s) ? tooAwakeToSleep(s) : "You don't have a home."),
    resolve: (s) => {
      // Better homes = better nights. A cat on the bed helps too.
      const house = s.tags.includes('owns_house');
      const flat = s.tags.includes('has_apartment');
      // A villa, penthouse or mansion: even better nights (wealth.ts).
      const cat = (s.tags.includes('has_cat') ? 3 : 0) + homeMoodBonus(s);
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
