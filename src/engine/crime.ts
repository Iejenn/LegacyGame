// Crime: an alternative ladder to honest work. Content lives in crimes.json.
//
// - Each path has its own street reputation (counter `rep_<path>`); doing
//   crimes builds rep, and rep unlocks the next rung.
// - Every crime adds *heat* (police attention, 0–100). Heat makes getting
//   caught more likely and cools off by itself over days.
// - Caught: first offence with low heat can be a fine; otherwise jail.
//   Jail costs your job, maybe your room (rent keeps running) and leaves a
//   criminal record that closes some legal careers.
//
// State lives in counters: heat, rep_petty, jail_until, priors.

import { CRIMES } from './content';
import { skillLevel } from './careers';
import { needsSkillText } from './skills';
import { worldMod } from './world';
import type { ActionDef, ActionOutcome } from './actions';
import type { CrimeDef, GameState, LogEntry } from './types';
import type { Rng } from './rng';

export const isJailed = (s: GameState) => (s.counters.jail_until ?? 0) > s.day;

const isNight = (hour: number) => hour >= 22 || hour < 5;

export function catchChance(s: GameState, crime: CrimeDef): number {
  let chance = crime.catchChance;
  chance += (s.counters.heat ?? 0) / 250; // hot = watched
  chance += worldMod(s, 'catch');
  chance -= skillLevel(s, 'stealth') * 0.015; // practice makes you careful
  if (s.tags.includes('trait_clumsy')) chance += 0.05;
  if (s.tags.includes('known_thief')) chance += 0.04; // the street knows your face
  return Math.max(0.03, Math.min(0.9, chance));
}

function crimeAction(crime: CrimeDef): ActionDef {
  const repKey = `rep_${crime.path}`;
  return {
    id: `crime_${crime.id}`,
    category: 'crime',
    icon: crime.icon,
    label: crime.label,
    hint: crime.hint,
    // Higher rungs stay hidden until you're close, so the path unfolds.
    hidden: (s) => {
      if (crime.secret && !(crime.requiresTags ?? []).every((t) => s.tags.includes(t))) return true;
      return (s.counters[repKey] ?? 0) < crime.minRep * 0.6;
    },
    unavailableReason: (s) => {
      const rep = s.counters[repKey] ?? 0;
      if (!(crime.requiresTags ?? []).every((t) => s.tags.includes(t))) return crime.requiresTagsText ?? "You don't have the right contacts.";
      for (const [skill, lvl] of Object.entries(crime.requiresSkills ?? {})) {
        if (skillLevel(s, skill) < lvl) return needsSkillText(s, skill, lvl);
      }
      if (rep < crime.minRep) return `You don't know how yet (street rep ${rep}/${crime.minRep}).`;
      if (crime.nightOnly && !isNight(s.hour)) return 'Only at night (22:00–5:00).';
      if (s.needs.energy < 20) return 'You are too tired to risk it.';
      return null;
    },
    resolve: (s: GameState, rng: Rng): ActionOutcome => {
      const chance = catchChance(s, crime);
      // Cybercrime trains tech; everything else trains stealth.
      const xp: Record<string, number> =
        crime.path === 'cyber' ? { tech: 12 + crime.rep * 4 } : { stealth: 10 + crime.rep * 4 };

      if (!rng.chance(chance)) {
        const take = rng.int(crime.payout[0], crime.payout[1]);
        return {
          hours: crime.hours,
          mode: 'awake',
          effects: {
            money: take,
            counters: { heat: crime.heat, [repKey]: crime.rep },
            addSkillXp: xp,
            addTags: ['criminal'],
            needs: { mood: take > 0 ? 4 : -3 },
          },
          text:
            take === 0
              ? 'You come away empty-handed. Nobody noticed, at least.'
              : `It works. You walk away with $${take}. (${Math.round(chance * 100)}% risk)`,
        };
      }

      // Caught.
      const priors = s.counters.priors ?? 0;
      const heat = s.counters.heat ?? 0;
      const injury = crime.injuryOnFail ?? 0;
      if (crime.fine > 0 && priors === 0 && heat < 30 && s.money >= crime.fine) {
        return {
          hours: crime.hours + 3,
          mode: 'awake',
          effects: {
            money: -crime.fine,
            counters: { heat: crime.heat * 2, priors: 1 },
            addTags: ['criminal', 'has_record'],
            needs: { mood: -15, health: -injury },
          },
          text: `A hand grabs your wrist. Police. First offence, so it's a $${crime.fine} fine and a criminal record.`,
        };
      }
      const [min, max] = crime.jailDays;
      const days = Math.round(rng.int(min, max) * (1 + priors * 0.5)); // repeat offenders get longer
      return {
        hours: 2,
        mode: 'awake',
        effects: {
          counters: { jail_until: s.day + days - (s.counters.jail_until ?? 0), heat: 20, priors: 1 },
          addTags: ['criminal', 'has_record'],
          needs: { mood: -30, health: -injury },
          // Lose the job straight away; employers don't hold your spot.
          ...(s.job ? { setJob: null } : {}),
          removeLeads: s.leads.map((l) => l.careerId),
        },
        text: `Caught. ${injury ? 'You get hurt in the struggle. ' : ''}The judge gives you ${days} days in county jail.${s.job ? ' Your job is gone.' : ''}`,
      };
    },
  };
}

const serveTime: ActionDef = {
  id: 'serve_time',
  category: 'crime',
  icon: '⛓️',
  label: 'Serve your time',
  hint: 'One day passes · meals and a bunk',
  hidden: (s) => !isJailed(s),
  unavailableReason: (s) => (isJailed(s) ? null : "You're not in jail."),
  resolve: (s) => ({
    hours: 24,
    mode: 'jailed',
    effects: { needs: { mood: -4, food: 40, hygiene: 10 } },
    text: `Another day inside. ${Math.max(0, (s.counters.jail_until ?? 0) - s.day - 1)} to go.`,
  }),
};

export const CRIME_ACTIONS: ActionDef[] = [serveTime, ...CRIMES.map(crimeAction)];

/** Midnight: heat cools down, release from jail. */
export function processCrimeAtMidnight(s: GameState): GameState {
  let state = s;
  const heat = state.counters.heat ?? 0;
  if (heat > 0) state = { ...state, counters: { ...state.counters, heat: Math.max(0, heat - worldMod(s, 'heatDecay')) } };
  if ((state.counters.jail_until ?? 0) === state.day) {
    const entry: LogEntry = {
      day: state.day,
      hour: state.hour,
      kind: 'warning',
      text: 'Released. You walk out with a plastic bag of your things and a record that follows you.',
    };
    state = { ...state, counters: { ...state.counters, jail_until: 0 }, log: [...state.log, entry] };
  }
  return state;
}
