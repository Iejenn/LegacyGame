// How time wears on the body. Called once per in-game hour.
// Kept in one place so balancing (how fast you starve, tire, etc.) is
// just tweaking the numbers in HOURLY_DRAIN.

import { processAgingAtMidnight, processBirthdayAtMidnight } from './age';
import { processBills } from './bills';
import { processJobAtMidnight } from './careers';
import { processCrimeAtMidnight } from './crime';
import { processEconomyAtMidnight } from './economy';
import { processMoneyAtMidnight, processAutoSaveAtMidnight } from './money';
import { processBusinessesAtMidnight } from './business';
import { processPeopleAtMidnight } from './people';
import { processTextsAtMidnight } from './wazzapp';
import { processParentsHomeAtMidnight } from './housing';
import { processFamilyAtMidnight } from './family';
import { processHealthAtMidnight } from './health';
import { processLuxuryAtMidnight, processSchoolAtMidnight, processStaffAtMidnight } from './wealth';
import { processEstateAtMidnight } from './estate';
import { processFreedomAtMidnight } from './income';
import { recordHistory } from './meta';
import { processPetsAtMidnight } from './pets';
import { processTalentsAtMidnight } from './talents';
import { processWorldAtMidnight } from './world';
import type { ActivityMode, GameState, NeedKey, Needs } from './types';

/** Change per hour for each activity. Negative = drains. */
const HOURLY_DRAIN: Record<ActivityMode, Partial<Needs>> = {
  awake: { food: -3, energy: -4, hygiene: -1 },
  working: { food: -5, energy: -7, hygiene: -3 },
  sleeping: { food: -2, energy: 10, hygiene: -1 },
  // Jail feeds you and you sleep; the cost is time, freedom and mood.
  jailed: { energy: 2 },
};

export function clampNeed(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function addNeeds(needs: Needs, delta: Partial<Needs>): Needs {
  const next = { ...needs };
  for (const key of Object.keys(delta) as NeedKey[]) {
    next[key] = clampNeed(next[key] + (delta[key] ?? 0));
  }
  return next;
}

/** Why the player died, based on what was empty. Readable cause & effect. */
function deathCause(needs: Needs, s: GameState): string {
  // Say where it happened: starving at home reads very differently.
  if (needs.food === 0) return s.tags.includes('has_address') ? 'You starved to death at home.' : 'You starved on the street.';
  if (needs.energy === 0) return 'Your body collapsed from exhaustion.';
  return 'Your body finally gave out.';
}

/** Advances the clock hour by hour. Stops early if the player dies. */
/** Run a midnight step and, during a skip, add its money change to the ledger. */
function tracked(s: GameState, key: string, step: (s: GameState) => GameState): GameState {
  const before = s.money;
  const after = step(s);
  if (!after.ledger || after.money === before) return after;
  return { ...after, ledger: { ...after.ledger, [key]: (after.ledger[key] ?? 0) + after.money - before } };
}

export function passHours(state: GameState, hours: number, mode: ActivityMode): GameState {
  let s = { ...state, needs: { ...state.needs } };

  for (let i = 0; i < hours && s.alive; i++) {
    let needs = addNeeds(s.needs, HOURLY_DRAIN[mode]);

    // Empty needs start hurting health; this is what eventually kills you.
    const harm: Partial<Needs> = {};
    if (needs.food === 0) {
      // Asleep you burn less, so hunger hurts slower: one bad night shouldn't kill you.
      harm.health = (harm.health ?? 0) - (mode === 'sleeping' ? 1 : 3);
      harm.mood = (harm.mood ?? 0) - 2;
    }
    if (needs.energy === 0) {
      harm.health = (harm.health ?? 0) - 2;
      harm.mood = (harm.mood ?? 0) - 3;
    }
    if (needs.hygiene < 20) harm.mood = (harm.mood ?? 0) - 1;
    // A fed, rested body slowly heals.
    if (needs.food > 50 && needs.energy > 30) harm.health = (harm.health ?? 0) + 1;
    needs = addNeeds(needs, harm);

    let { day, hour } = s;
    hour += 1;
    const newDay = hour >= 24;
    if (newDay) {
      hour = 0;
      day += 1;
    }

    s = { ...s, needs, day, hour };
    // Midnight: payday/no-shows first (so wages can cover rent), then bills.
    if (newDay) {
      s = processWorldAtMidnight(s);
      // While skipping, count where the money went (the summary popup).
      s = tracked(s, 'pay', processJobAtMidnight);
      s = tracked(s, 'bills', processBills);
      s = tracked(s, 'living', processEconomyAtMidnight);
      s = tracked(s, 'interest', processMoneyAtMidnight);
      s = tracked(s, 'business', processBusinessesAtMidnight);
      // After pay: cash above your auto-save limit goes to savings.
      s = tracked(s, 'savings', processAutoSaveAtMidnight);
      // Each step under its own name, so a skip summary can say where money went.
      const steps: [string, (s: GameState) => GameState][] = [
        ['crime', processCrimeAtMidnight],
        ['hobbies', processTalentsAtMidnight],
        ['gifts', processBirthdayAtMidnight],
        ['pets', processPetsAtMidnight],
        ['people', processPeopleAtMidnight],
        ['other', processTextsAtMidnight],
        ['bills', processParentsHomeAtMidnight],
        ['school', processSchoolAtMidnight],
        ['staff', processStaffAtMidnight],
        ['luxury', processLuxuryAtMidnight],
        ['kids', processFamilyAtMidnight],
        ['estate', processEstateAtMidnight],
        ['other', processFreedomAtMidnight],
        ['health', processHealthAtMidnight],
      ];
      for (const [key, step] of steps) s = tracked(s, key, step);
      s = recordHistory(s);
      s = processAgingAtMidnight(s);
    }

    if (s.alive && needs.health === 0) {
      s = killPlayer(s, deathCause(needs, s));
    }
  }
  return s;
}

export function killPlayer(state: GameState, cause: string): GameState {
  return {
    ...state,
    alive: false,
    causeOfDeath: cause,
    log: [...state.log, { day: state.day, hour: state.hour, text: cause, kind: 'death' }],
  };
}
