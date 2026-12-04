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
import { isWorkday } from './calendar';
import { dayRoll } from './rng';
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
  if (s.tags.includes('trait_street_smart')) chance -= 0.05;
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

// ---------- Inside ----------

/** Things you can do in jail besides waiting (actions.ts lets these through). */
export const JAIL_ACTION_IDS = ['serve_time', 'jail_workout', 'jail_gang', 'jail_escape'];

const jailWorkout: ActionDef = {
  id: 'jail_workout',
  category: 'crime',
  icon: '🏋️',
  label: 'Work out in the yard',
  hint: '2 hours · fitness · nobody messes with the strong ones',
  hidden: (s) => !isJailed(s),
  unavailableReason: (s) => (s.needs.energy < 30 ? 'Too tired (energy 30+).' : null),
  resolve: () => ({
    hours: 2,
    mode: 'awake',
    effects: { addSkillXp: { fitness: 30 }, needs: { energy: -20, mood: 4 } },
    text: 'Push-ups, pull-ups on the fence, a hundred laps of the yard.',
  }),
};

const jailGang: ActionDef = {
  // Protection inside, at a price outside.
  id: 'jail_gang',
  category: 'crime',
  icon: '🐍',
  label: 'Join a prison crew',
  hint: 'Protection inside · street rep · they\'ll want favours when you\'re out',
  hidden: (s) => !isJailed(s) || s.tags.includes('prison_crew'),
  unavailableReason: () => null,
  resolve: () => ({
    hours: 1,
    mode: 'awake',
    effects: { addTags: ['prison_crew', 'knows_dealer', 'criminal'], counters: { rep_petty: 15 }, needs: { mood: 6 } },
    text: 'A nod in the canteen, a handshake in the showers. You\'re one of them now. Nobody shoves you in the yard anymore.',
  }),
};

const jailEscape: ActionDef = {
  // The big gamble: walk free tonight, or add months to your sentence.
  id: 'jail_escape',
  category: 'crime',
  icon: '🪝',
  label: 'Try to escape',
  hint: 'At night · 25% chance (more with Stealth) · caught: +6 months · out: heat through the roof',
  hidden: (s) => !isJailed(s),
  unavailableReason: (s) => (s.hour < 22 && s.hour > 3 ? 'Only in the dead of night (22:00–3:00).' : null),
  resolve: (s, rng): ActionOutcome => {
    const chance = 0.25 + Math.min(0.2, (s.skills.stealth ?? 0) / 2000);
    if (rng.chance(chance)) {
      return {
        hours: 4,
        mode: 'awake',
        effects: { counters: { jail_until: -(s.counters.jail_until ?? 0), heat: 60 }, addTags: ['fugitive'], needs: { mood: 25, energy: -40 } },
        text: 'A bent fence, a laundry van, a long run through wet fields. You\'re out. Every police officer in the city has your photo.',
      };
    }
    return {
      hours: 2,
      mode: 'awake',
      effects: { counters: { jail_until: 180 }, needs: { health: -15, mood: -20 } },
      text: 'A searchlight, dogs, a guard\'s knee in your back. Six more months for trying.',
    };
  },
};

// ---------- The rest of the criminal life ----------

const SHARK_LOAN = 500;

const loanShark: ActionDef = {
  // Fast cash with teeth: miss payments and someone comes to collect.
  id: 'loan_shark',
  category: 'crime',
  icon: '🦈',
  label: `Borrow $${SHARK_LOAN} from Sal`,
  hint: '$90 a week for 8 weeks · no credit check · missing a payment hurts, literally',
  hidden: (s) => !s.tags.includes('criminal') && !s.tags.includes('knows_dealer'),
  unavailableReason: (s) => {
    if (s.bills.some((b) => b.id === 'shark')) return 'You already owe Sal.';
    if (s.tags.includes('owes_shark')) return 'Sal doesn\'t lend to people who stiffed him.';
    return null;
  },
  resolve: (s) => ({
    hours: 1,
    mode: 'awake',
    effects: {
      money: SHARK_LOAN,
      addBills: [
        {
          id: 'shark',
          label: 'Sal (loan)',
          amount: 90,
          everyDays: 7,
          nextDueDay: s.day + 7,
          missed: 0,
          graceDays: 2,
          remainingPayments: 8,
          onDefaultRemoveTags: [],
          onDefaultAddTags: ['owes_shark'],
          onDefaultText: 'You missed Sal\'s payment. A car slows down next to you on the street, then drives on. A warning.',
        },
      ],
    },
    text: `Sal counts out $${SHARK_LOAN} in twenties. "Ninety a week. Don't make me come find you."`,
  }),
};

const launder: ActionDef = {
  // A business makes dirty money look clean and gets the police off your back.
  id: 'launder',
  category: 'crime',
  icon: '🧺',
  label: 'Launder money through your business',
  hint: 'Heat −30 · costs 10% of your cash in "consulting fees" · once a week',
  hidden: (s) => s.businesses.length === 0 || !s.tags.includes('criminal'),
  unavailableReason: (s) => {
    if ((s.counters.heat ?? 0) < 10) return 'Nothing to hide right now (heat 10+).';
    if (s.day - (s.counters.launder_day ?? -99) < 7) return 'Once a week, or the books look strange.';
    return null;
  },
  resolve: (s) => ({
    hours: 3,
    mode: 'awake',
    effects: { money: -Math.round(s.money * 0.1), counters: { heat: -30 }, markDay: ['launder_day'] },
    text: 'Invoices for services nobody received. On paper, your business had a great week.',
  }),
};

const probationCheckin: ActionDef = {
  id: 'probation_checkin',
  category: 'crime',
  icon: '📋',
  label: 'Check in with your probation officer',
  hint: 'Once a week while on probation · miss it and you go back inside',
  hidden: (s) => (s.counters.probation_until ?? 0) <= s.day,
  unavailableReason: (s) => {
    if (!isWorkday(s.day) || s.hour < 9 || s.hour >= 17) return 'The office is open Mon–Fri, 9:00–17:00.';
    if (s.day - (s.counters.probation_check ?? 0) < 5) return 'You checked in this week.';
    return null;
  },
  resolve: (s) => ({
    hours: 2,
    mode: 'awake',
    effects: { markDay: ['probation_check'], needs: { mood: -2 } },
    text: `Forty minutes in a plastic chair, five minutes of questions. ${Math.max(0, (s.counters.probation_until ?? 0) - s.day)} days of probation left.`,
  }),
};

const reentry: ActionDef = {
  // The way back: employers take a chance on people who did the program.
  id: 'reentry_program',
  category: 'crime',
  icon: '🌱',
  label: 'Join a reentry program',
  hint: '6 hours · free · employers stop holding your record against you',
  hidden: (s) => !s.tags.includes('has_record') || s.tags.includes('reentry'),
  unavailableReason: (s) => (!isWorkday(s.day) || s.hour < 9 || s.hour > 11 ? 'Sessions start weekdays 9:00–11:00.' : null),
  resolve: () => ({
    hours: 6,
    mode: 'awake',
    effects: { addTags: ['reentry'], addSkillXp: { discipline: 40 }, needs: { mood: 10 } },
    text: 'A day of CV workshops, mock interviews and people who have been exactly where you are. You leave with a certificate and a phone number.',
  }),
};

export const CRIME_ACTIONS: ActionDef[] = [
  serveTime,
  jailWorkout,
  jailGang,
  jailEscape,
  probationCheckin,
  reentry,
  loanShark,
  launder,
  ...CRIMES.map(crimeAction),
];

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
      text: 'Released. You walk out with a plastic bag of your things and a record that follows you. 60 days of probation: check in every week (Crime tab).',
    };
    state = {
      ...state,
      counters: { ...state.counters, jail_until: 0, probation_until: state.day + 60, probation_check: state.day },
      log: [...state.log, entry],
    };
  }
  // Probation: miss a weekly check-in and you're back inside for a week.
  const onProbation = (state.counters.probation_until ?? 0) > state.day;
  if (onProbation && state.day - (state.counters.probation_check ?? state.day) > 8) {
    const entry: LogEntry = { day: state.day, hour: state.hour, kind: 'warning', text: 'You missed your probation check-in. Officers pick you up: 7 more days inside.' };
    state = {
      ...state,
      job: null,
      tags: state.tags.filter((t) => !t.startsWith('job_')),
      counters: { ...state.counters, jail_until: state.day + 7, probation_check: state.day + 7 },
      log: [...state.log, entry],
    };
  }
  // Owing Sal: sooner or later someone comes to collect.
  if (state.tags.includes('owes_shark') && !isJailed(state) && dayRoll(state.day, 977) < 0.05) {
    const entry: LogEntry = { day: state.day, hour: state.hour, kind: 'warning', text: 'Two of Sal\'s guys find you behind the laundromat. "Interest." You can barely walk home.' };
    state = {
      ...state,
      tags: state.tags.filter((t) => t !== 'owes_shark'),
      money: Math.max(0, state.money - 200),
      needs: { ...state.needs, health: Math.max(5, state.needs.health - 35), mood: Math.max(0, state.needs.mood - 20) },
      log: [...state.log, entry],
    };
  }
  return state;
}
