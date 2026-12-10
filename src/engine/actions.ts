// Everything the player can do on Day 1.
// Each action says (a) why it's unavailable, if it is, so the UI can show
// the reason instead of a silently disabled button, and (b) what happens.
// Later most of this moves to data (careers, locations); for now a few
// hand-written actions are enough to test the core loop.

import { ITEMS } from './content';
import { worldMod } from './world';
import { CAREER_ACTIONS, TAG_NAMES } from './careers';
import { HEALTH_ACTIONS } from './health';
import { ACTIVITY_ACTIONS } from './activities';
import { isJailed, CRIME_ACTIONS, JAIL_ACTION_IDS } from './crime';
import { EDUCATION_ACTIONS } from './education';
import { ECONOMY_ACTIONS } from './economy';
import { FOOD_ACTIONS } from './food';
import { BUSINESS_ACTIONS } from './business';
import { MONEY_ACTIONS } from './money';
import { MEET_ACTIONS } from './people';
import { PET_ACTIONS } from './pets';
import { PURCHASE_ACTIONS } from './purchases';
import { WEALTH_ACTIONS } from './wealth';
import { RETIRE_ACTIONS } from './income';
import { TALENT_ACTIONS } from './talents';
import { HOUSING_ACTIONS, tooAwakeToSleep } from './housing';
import type { Rng } from './rng';
import type { ActivityMode, Effects, GameState } from './types';

export interface ActionOutcome {
  /** Applied *before* time passes (e.g. "you're at work now"), so things
   *  that happen at midnight mid-action already see it. */
  before?: Effects;
  hours: number;
  mode: ActivityMode;
  effects: Effects;
  text: string;
}

/** Which menu tab an action lives under. */
export type ActionCategory =
  | 'me'
  | 'street'
  | 'home'
  | 'work'
  | 'study'
  | 'talent'
  | 'money'
  // Businesses and rentals you own (business.ts): their own app since v0.15.
  | 'business'
  | 'crime'
  // Spark, the dating app (spark.ts). People moved to Wazzapp in v0.15.
  | 'dating'
  | 'care'
  | 'shop'
  // BitLife-style fun and self-care: casino, lottery, trips, doctor, spa...
  | 'activities';

export interface ActionDef {
  id: string;
  category: ActionCategory;
  icon: string;
  label: string;
  /** Short hint shown under the button. */
  hint: string;
  /** Hide the card entirely (e.g. no lead for this employer). */
  hidden?: (state: GameState) => boolean;
  /** null = available. Otherwise a human-readable reason. */
  unavailableReason: (state: GameState) => string | null;
  resolve: (state: GameState, rng: Rng) => ActionOutcome;
  /** Big, hard-to-undo actions: what you'll lose. The UI asks "Are you sure?" first. */
  confirm?: (state: GameState) => string[] | null;
}

const isDaytime = (hour: number) => hour >= 7 && hour < 21;

const BASE_ACTIONS: ActionDef[] = [
  {
    // Lets time pass, e.g. waiting for the shelter to open. Also what the
    // routine does when there's nothing useful to do.
    id: 'wait',
    category: 'street',
    icon: '⏳',
    label: 'Hang around',
    hint: '1 hour · let time pass',
    unavailableReason: () => null,
    resolve: (state) => ({
      hours: 1,
      mode: 'awake',
      effects: {},
      text: state.tags.includes('has_address') ? 'You kill an hour in your room.' : 'You sit on a bench and watch people go by.',
    }),
  },
  {
    id: 'beg',
    category: 'street',
    icon: '🪙',
    label: 'Beg for change',
    hint: '2 hours · better by day and when you look clean',
    unavailableReason: () => null,
    resolve: (state, rng) => {
      // Clean, daytime begging earns more: cause and effect players can learn.
      const hygieneFactor =
        (0.5 + state.needs.hygiene / 200) * (state.tags.includes('has_dog') ? 1.3 : 1) * worldMod(state, 'begPay');
      const max = isDaytime(state.hour) ? 10 : 2;
      const earned = Math.round(rng.int(0, max) * hygieneFactor);
      return {
        hours: 2,
        mode: 'awake',
        // Asking strangers for money: humbling, but you learn to read people.
        effects: { money: earned, needs: { mood: earned === 0 ? -5 : -2 }, addSkillXp: { people: 3 } },
        text:
          earned === 0
            ? 'You sit with your hand out for two hours. Nobody stops.'
            : `You beg for two hours and collect $${earned}.`,
      };
    },
  },
  {
    id: 'library',
    category: 'study',
    icon: '📚',
    label: 'Study at the public library',
    hint: '3 hours · free · warm · builds tech skill (faster with a laptop)',
    unavailableReason: (s) => {
      if (s.hour < 9 || s.hour >= 19) return 'The library is open 9:00–19:00.';
      if (s.needs.hygiene < 25) return 'The librarian asks you to leave (hygiene 25+).';
      return null;
    },
    resolve: (state) => ({
      hours: 3,
      mode: 'awake',
      effects: { addSkillXp: { tech: state.tags.includes('has_laptop') ? 30 : 15 }, needs: { mood: 3 } },
      text: state.tags.includes('has_laptop')
        ? 'You work through free online courses on your laptop, plugged in by the window.'
        : 'You queue for a public computer and work through a free coding tutorial.',
    }),
  },
  {
    id: 'eat_cheap',
    category: 'care',
    icon: '🍔',
    label: 'Fast food ($6)',
    hint: '1 hour · food +45 · greasy, health −1',
    unavailableReason: (s) => {
      if (s.money < 6) return 'You need $6.';
      return s.needs.food >= 95 ? "You're not hungry." : null;
    },
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { money: -6, needs: { food: 45, mood: 5, health: -1 } },
      text: 'You buy a greasy burger and fries. It helps.',
    }),
  },
  {
    id: 'wash',
    category: 'care',
    icon: '🚿',
    label: 'Wash up in a public restroom',
    hint: '1 hour · hygiene +35 · open 7:00–21:00',
    // With a shower at home you'd use that (shower_home below).
    hidden: (s) => s.tags.includes('has_shower'),
    unavailableReason: (s) => (isDaytime(s.hour) ? null : 'The restrooms are closed at night.'),
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { needs: { hygiene: 35, mood: 3 } },
      text: 'You wash your face and arms in a station restroom sink.',
    }),
  },
  {
    // Your own bathroom: any hour, no queue.
    id: 'shower_home',
    category: 'care',
    icon: '🛁',
    label: 'Shower at home',
    hint: '1 hour · hygiene +60 · any time',
    hidden: (s) => !s.tags.includes('has_shower'),
    unavailableReason: (s) => (s.needs.hygiene >= 95 ? "You're already squeaky clean." : null),
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { needs: { hygiene: 60, mood: 4 } },
      text: 'A long hot shower in your own bathroom. Nobody banging on the door.',
    }),
  },
  {
    id: 'day_labour',
    category: 'street', // street-corner work, next to begging
    icon: '🔨',
    label: 'Wait for day labour',
    hint: 'Pickup 6:00–9:00 · 8 hours · $70 cash · no address needed',
    unavailableReason: (s) => {
      if (s.hour < 6 || s.hour > 9) return 'The pickup spot is only busy from 6:00 to 9:00.';
      if (s.needs.energy < 40) return 'You are too tired to do physical work (energy 40+).';
      return null;
    },
    resolve: (state, rng) => {
      // Hiring odds depend on how you look and whether the foreman knows you.
      let chance = 0.45 + 0.3 * (state.needs.hygiene / 100);
      if (state.tags.includes('foreman_knows_you')) chance += 0.3;
      if (!rng.chance(chance)) {
        return {
          hours: 1,
          mode: 'awake',
          effects: { needs: { mood: -8 } },
          text: `You wait at the pickup spot from ${state.hour}:00, but the van fills up before you get picked. No work today.`,
        };
      }
      return {
        hours: 8,
        mode: 'working',
        effects: { money: 70, needs: { mood: 5 } },
        text: `You get picked at ${state.hour}:00 and haul drywall until ${state.hour + 8}:00. $70 cash.`,
      };
    },
  },
  {
    id: 'sleep_rough',
    category: 'home',
    hidden: (s) => s.tags.includes('has_address'), // housed: no more street nights
    icon: '📦',
    label: 'Sleep on the street',
    hint: '8 hours · restores energy · hard on health',
    unavailableReason: tooAwakeToSleep,
    resolve: (state) => {
      // The sleeping bag tag softens the damage: items work through tags.
      const hasBag = state.tags.includes('has_sleeping_bag');
      // Bad lungs trait: cold nights outside hit you harder.
      const lungs = state.tags.includes('trait_bad_lungs') ? -4 : 0;
      return {
        hours: 8,
        mode: 'sleeping',
        effects: {
          needs: hasBag
            ? { health: -2 + lungs + worldMod(state, 'roughHealth'), mood: -3, hygiene: -5 }
            : { health: -6 + lungs + worldMod(state, 'roughHealth'), mood: -8, hygiene: -10 },
        },
        text: hasBag
          ? 'You curl up in your sleeping bag in a doorway.'
          : 'You curl up on cardboard in a doorway.',
      };
    },
  },
];

/** One "buy" action per item, generated from items.json. */
function itemActions(): ActionDef[] {
  return ITEMS.map((item) => ({
    id: `buy_${item.id}`,
    category: item.category ?? ('shop' as const),
    icon: item.icon,
    // Already own it? Don't take up space in the shop (it's listed under "You own").
    hidden: (s: GameState) => s.inventory.includes(item.id),
    label: item.category === 'work' ? `${item.name} ($${item.price.toLocaleString()})` : `Buy ${item.name.toLowerCase()} ($${item.price.toLocaleString()})`,
    hint: `1 hour · ${item.description}`,
    unavailableReason: (s: GameState) => {
      if (s.inventory.includes(item.id)) return 'You already have one.';
      const missing = (item.requiresTags ?? []).find((t) => !s.tags.includes(t));
      if (missing) return `You need ${TAG_NAMES[missing] ?? missing} first.`;
      if (s.hour < 9 || s.hour >= 20) return 'Shops are open 9:00–20:00.';
      if (s.money < item.price) return `You need $${item.price}.`;
      return null;
    },
    resolve: () => ({
      hours: 1,
      mode: 'awake' as const,
      effects: { money: -item.price, addItems: [item.id] },
      text: item.category === 'work' ? `You complete the ${item.name.toLowerCase()}.` : `You buy a ${item.name.toLowerCase()} at a discount store.`,
    }),
  }));
}

// In jail you can only serve your time: every other action is hidden and blocked,
// so no tiles (or "something to do" dots) show up while you're inside.
const jailLock = (a: ActionDef): ActionDef =>
  JAIL_ACTION_IDS.includes(a.id)
    ? a
    : {
        ...a,
        // The "Clean hands" challenge takes crime off the table entirely.
        hidden: (s) =>
          isJailed(s) || !!a.hidden?.(s) || (a.category === 'crime' && s.tags.includes('challenge_clean') && a.id !== 'probation_checkin'),
        unavailableReason: (s) => (isJailed(s) ? "You're in jail." : a.unavailableReason(s)),
      };

export const ACTIONS: ActionDef[] = [...CAREER_ACTIONS, ...EDUCATION_ACTIONS, ...TALENT_ACTIONS, ...CRIME_ACTIONS, ...BASE_ACTIONS, ...FOOD_ACTIONS, ...HOUSING_ACTIONS, ...PURCHASE_ACTIONS, ...MEET_ACTIONS, ...PET_ACTIONS, ...ECONOMY_ACTIONS, ...MONEY_ACTIONS, ...BUSINESS_ACTIONS, ...HEALTH_ACTIONS, ...ACTIVITY_ACTIONS, ...WEALTH_ACTIONS, ...RETIRE_ACTIONS, ...itemActions()].map(jailLock);

export function getAction(id: string): ActionDef | undefined {
  return ACTIONS.find((a) => a.id === id);
}
