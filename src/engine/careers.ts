// Jobs and career ladders. All career *content* lives in careers.json;
// this file is the generic engine that any career runs on.
//
// Promotions are deliberately not guaranteed. You need:
//   time at your level + performance + skills + sometimes something from
//   outside the job (a certificate, a degree) + an opening (weekly luck).
// Higher levels need more of everything and openings get rarer, so the top
// of a ladder is a lifetime goal that many lives never reach.

import { isFriday, isSaturday, isWorkday } from './calendar';
import { CAREERS, getCareer } from './content';
import type { ActionDef } from './actions';
import type { CareerDef, GameState, Job, LogEntry } from './types';

const FIRE_AFTER_MISSED = 3;
const FIRE_BELOW_PERFORMANCE = 15;

/** Each level costs more than the last (level n needs 50·n² xp), so
 *  early levels come fast and mastery takes years. */
export function skillLevel(state: GameState, skill: string): number {
  return Math.floor(Math.sqrt((state.skills[skill] ?? 0) / 50));
}

export function currentLevel(job: Job) {
  return getCareer(job.careerId)!.levels[job.level];
}

/** Everything still standing between you and the next promotion.
 *  Empty list = you qualify and are waiting for an opening. */
export function promotionBlockers(state: GameState): string[] | null {
  const job = state.job;
  if (!job) return null;
  const career = getCareer(job.careerId)!;
  const next = career.levels[job.level + 1];
  if (!next) return null; // already at the top

  const blockers: string[] = [];
  const daysAtLevel = state.day - job.startedLevelDay;
  if (next.minDaysAtPrevious && daysAtLevel < next.minDaysAtPrevious) {
    blockers.push(`${next.minDaysAtPrevious - daysAtLevel} more days at this level`);
  }
  if (next.minPerformance && job.performance < next.minPerformance) {
    blockers.push(`performance ${next.minPerformance}+`);
  }
  for (const [skill, lvl] of Object.entries(next.requiresSkills ?? {})) {
    if (skillLevel(state, skill) < lvl) blockers.push(`${skill} level ${lvl}`);
  }
  for (const tag of next.requiresTags ?? []) {
    if (!state.tags.includes(tag)) blockers.push(TAG_NAMES[tag] ?? tag);
  }
  return blockers;
}

const TAG_NAMES: Record<string, string> = {
  has_forklift_cert: 'a forklift certificate',
  has_degree: 'a college degree',
  has_address: 'a home address',
};

function log(state: GameState, text: string, kind: LogEntry['kind']): GameState {
  return { ...state, log: [...state.log, { day: state.day, hour: state.hour, text, kind }] };
}

function fire(state: GameState, reason: string): GameState {
  const job = state.job!;
  const career = getCareer(job.careerId)!;
  let s: GameState = {
    ...state,
    // You still get paid for the shifts you worked.
    money: state.money + job.unpaidWages,
    job: null,
    tags: state.tags.filter((t) => t !== career.jobTag),
  };
  s = log(s, `${reason} You're fired from ${career.employer}.`, 'warning');
  if (job.unpaidWages > 0) s = log(s, `Final paycheck: $${job.unpaidWages}.`, 'event');
  return s;
}

/** Runs at midnight: no-shows and payday. */
export function processJobAtMidnight(state: GameState): GameState {
  let s = state;
  if (!s.job) return s;
  const yesterday = s.day - 1;

  // Missed a workday? (Hire day counts as present via lastShiftDay.)
  if (isWorkday(yesterday) && s.job.lastShiftDay < yesterday) {
    const missed = s.job.missedShifts + 1;
    s = { ...s, job: { ...s.job, missedShifts: missed, performance: Math.max(0, s.job.performance - 12) } };
    if (missed >= FIRE_AFTER_MISSED) return fire(s, 'You missed too many shifts.');
    s = log(s, `You didn't show up for your shift. (${missed}/${FIRE_AFTER_MISSED - 1} warnings)`, 'warning');
  }

  // Wages for the week land on Friday night.
  if (isSaturday(s.day) && s.job && s.job.unpaidWages > 0) {
    const pay = s.job.unpaidWages;
    s = { ...s, money: s.money + pay, job: { ...s.job, unpaidWages: 0 } };
    s = log(s, `Payday: $${pay} from ${getCareer(s.job!.careerId)!.employer}.`, 'event');
  }
  return s;
}

function hireReason(state: GameState, career: CareerDef): string | null {
  if (state.job?.careerId === career.id) return 'You already work here.';
  if (state.job) return 'You already have a job. Quit first.';
  if (!isWorkday(state.day) || state.hour < 9 || state.hour >= 17) return 'HR is open Mon–Fri, 9:00–17:00.';
  for (const tag of career.hire.tags ?? []) {
    if (!state.tags.includes(tag)) return `They need ${TAG_NAMES[tag] ?? tag} on the form.`;
  }
  if (career.hire.minHygiene && state.needs.hygiene < career.hire.minHygiene) {
    return `You look too rough for an interview (hygiene ${career.hire.minHygiene}+).`;
  }
  return null;
}

function applyActions(): ActionDef[] {
  return CAREERS.map((career) => ({
    id: `apply_${career.id}`,
    category: 'work' as const,
    icon: career.icon,
    label: `Apply at ${career.employer}`,
    hint: `2 hours · starts as ${career.levels[0].title.toLowerCase()}, $${career.levels[0].payPerShift}/shift`,
    unavailableReason: (s: GameState) => hireReason(s, career),
    resolve: (state: GameState, rng) => {
      const chance = 0.35 + state.needs.hygiene / 250 + state.needs.mood / 400;
      if (!rng.chance(chance)) {
        return {
          hours: 2,
          mode: 'awake' as const,
          effects: { needs: { mood: -6 } },
          text: `The interview at ${career.employer} goes nowhere. "We'll keep your CV on file."`,
        };
      }
      const job: Job = {
        careerId: career.id,
        level: 0,
        performance: 50,
        startedLevelDay: state.day,
        lastShiftDay: state.day, // hire day doesn't count as a no-show
        missedShifts: 0,
        unpaidWages: 0,
      };
      return {
        hours: 2,
        mode: 'awake' as const,
        effects: { setJob: job, addTags: [career.jobTag], needs: { mood: 20 } },
        text: `${career.employer} hires you as ${career.levels[0].title.toLowerCase()}. Shifts start at ${career.shift.onTimeBy}:00, Monday to Friday. Pay is weekly.`,
      };
    },
  }));
}

const workShift: ActionDef = {
  id: 'work_shift',
  category: 'work',
  icon: '⏱️',
  label: 'Work your shift',
  hint: 'Mon–Fri · be on time · paid Friday night',
  unavailableReason: (s) => {
    if (!s.job) return "You don't have a job.";
    const { shift } = getCareer(s.job.careerId)!;
    if (!isWorkday(s.day)) return 'No shift today. It is the weekend.';
    if (s.job.lastShiftDay === s.day) return "You've already worked today.";
    if (s.hour < shift.earliestStart) return `The doors open at ${shift.earliestStart}:00.`;
    if (s.hour > shift.latestStart) return 'Too late, your shift has started without you.';
    if (s.needs.energy < 20) return 'You are too exhausted to work (energy 20+).';
    return null;
  },
  resolve: (state, rng) => {
    const job = state.job!;
    const career = getCareer(job.careerId)!;
    const level = career.levels[job.level];
    const notes: string[] = [];

    // How well you work depends on how you're doing: cause and effect.
    let delta = 3 + rng.int(-2, 2);
    if (state.hour > career.shift.onTimeBy) {
      delta -= 6;
      notes.push('You clocked in late.');
    }
    if (state.needs.energy < 35) delta -= 4;
    if (state.needs.hygiene < 30) delta -= 3;
    if (state.needs.mood < 25) delta -= 2;
    if (state.needs.food < 25) delta -= 2;
    // Getting from 50 to 70 is easy; staying at 90 takes near-perfect days.
    if (delta > 0) delta = Math.round(delta * ((110 - job.performance) / 60));
    let performance = Math.max(0, Math.min(100, job.performance + delta));

    const skillXp = { ...career.skillsPerShift };
    if (career.skillsFromLevel && job.level >= career.skillsFromLevel.level) {
      for (const [k, v] of Object.entries(career.skillsFromLevel.skills)) skillXp[k] = (skillXp[k] ?? 0) + v;
    }

    let newJob: Job | null = {
      ...job,
      performance,
      lastShiftDay: state.day,
      missedShifts: 0,
      unpaidWages: job.unpaidWages + level.payPerShift,
    };
    const addTags: string[] = [];
    const removeTags: string[] = [];

    if (performance < FIRE_BELOW_PERFORMANCE) {
      // Paid out for what you worked, then let go.
      notes.push(`Your manager calls you in. Your work hasn't been good enough. You're fired. Final pay: $${newJob.unpaidWages}.`);
      removeTags.push(career.jobTag);
      return {
        hours: career.shift.hours,
        mode: 'working' as const,
        effects: { money: newJob.unpaidWages, setJob: null, removeTags, addSkillXp: skillXp },
        text: [`You work your shift as ${level.title.toLowerCase()}.`, ...notes].join(' '),
      };
    }

    // Friday review: the only moment a promotion can happen.
    if (isFriday(state.day)) {
      const next = career.levels[job.level + 1];
      const after: GameState = {
        ...state,
        job: newJob,
        skills: Object.fromEntries(
          Object.entries({ ...state.skills }).map(([k, v]) => [k, v + (skillXp[k] ?? 0)]),
        ),
      };
      const blockers = promotionBlockers(after);
      if (next && blockers && blockers.length === 0 && rng.chance(next.openingChance ?? 0)) {
        newJob = { ...newJob, level: job.level + 1, startedLevelDay: state.day + 1 };
        performance = Math.max(50, performance - 10); // new role, prove yourself again
        newJob.performance = performance;
        notes.push(`🎉 Promotion! You're the new ${next.title.toLowerCase()}: $${next.payPerShift}/shift.`);
      }
    }

    return {
      hours: career.shift.hours,
      mode: 'working' as const,
      effects: { setJob: newJob, addSkillXp: skillXp, addTags, removeTags },
      text: [`You work your shift as ${level.title.toLowerCase()}. $${level.payPerShift} added to this week's pay.`, ...notes].join(' '),
    };
  },
};

const quitJob: ActionDef = {
  id: 'quit_job',
  category: 'work',
  icon: '🚪',
  label: 'Quit your job',
  hint: 'You get paid for the shifts you worked',
  unavailableReason: (s) => (s.job ? null : "You don't have a job."),
  resolve: (state) => {
    const career = getCareer(state.job!.careerId)!;
    return {
      hours: 1,
      mode: 'awake',
      effects: { money: state.job!.unpaidWages, setJob: null, removeTags: [career.jobTag] },
      text: `You hand in your notice at ${career.employer}.`,
    };
  },
};

export const CAREER_ACTIONS: ActionDef[] = [workShift, ...applyActions(), quitJob];
