// Jobs and career ladders. All career *content* lives in careers.json;
// this file is the generic engine that any career runs on.
//
// Promotions are deliberately not guaranteed. You need:
//   time at your level + performance + skills + sometimes something from
//   outside the job (a certificate, a degree) + an opening (weekly luck).
// Higher levels need more of everything and openings get rarer, so the top
// of a ladder is a lifetime goal that many lives never reach.
//
// Finding work: you can only apply where you have a *lead*. Leads come from
// the supermarket notice board (1), a newspaper (2) or job sites on a
// phone (3), last a few days, and give you one shot at an interview.

import { isFriday, isSaturday, isWorkday } from './calendar';
import { CAREERS, getCareer } from './content';
import { SKILL_INFO, skillShort } from './skills';
import { ageOn } from './age';
import { onLeave } from './health';
import { automation } from './era';
import { incomeTax, lifestyleOf, lifestyleSpend, payFor, weeklyLivingCosts } from './economy';
import { dayRoll } from './rng';
import { worldMod } from './world';
import type { Rng } from './rng';
import type { ActionDef, ActionOutcome } from './actions';
import type { CareerDef, Effects, GameState, Job, Lead, LogEntry } from './types';

const FIRE_AFTER_MISSED = 3;
const FIRE_BELOW_PERFORMANCE = 15;
// Offers are for today only: apply today, or look again tomorrow.
const LEAD_DAYS = 1;
// Employers take applications by phone/in person all week.
const APPLY_FROM = 8;
const APPLY_UNTIL = 20;

/** Each level costs more than the last (level n needs 50·n² xp), so
 *  early levels come fast and mastery takes years. */
export function skillLevel(state: GameState, skill: string): number {
  return Math.floor(Math.sqrt((state.skills[skill] ?? 0) / 50));
}

export function currentLevel(job: Job) {
  return getCareer(job.careerId)!.levels[job.level];
}

export const TAG_NAMES: Record<string, string> = {
  has_forklift_cert: 'a forklift certificate',
  has_food_handler_cert: 'a food handler certificate',
  has_culinary_diploma: 'a culinary diploma',
  has_security_license: 'a security license',
  has_driving_license: 'a driving license',
  has_degree: 'a college degree',
  has_diploma: 'a high school diploma',
  has_coding_cert: 'a coding bootcamp certificate',
  has_laptop: 'a laptop',
  has_address: 'a home address',
  has_vehicle: 'a bike or vehicle',
  has_phone: 'a phone',
  has_first_aid: 'a first aid certificate',
  has_trade_cert: 'an electrical safety certificate',
  has_truck_license: 'a truck license',
  has_hair_cert: 'a hairdressing certificate',
  has_bar: 'to pass the bar exam',
  has_degree_nursing: 'a nursing degree',
  has_degree_education: 'an education degree',
  has_degree_business: 'a business degree',
  has_degree_law: 'a law degree',
  has_degree_cs: 'a computer science degree',
  has_trainer_cert: 'a personal trainer certificate',
  has_dog: 'a dog',
  has_camera: 'a camera',
  has_car: 'a car',
};

const FORBID_NAMES: Record<string, string> = { has_record: 'a clean criminal record' };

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
    if (skillLevel(state, skill) < lvl) blockers.push(skillShort(state, skill, lvl));
  }
  for (const tag of next.requiresTags ?? []) {
    if (!state.tags.includes(tag)) blockers.push(TAG_NAMES[tag] ?? tag);
  }
  for (const tag of next.forbidTags ?? []) {
    if (state.tags.includes(tag)) blockers.push(FORBID_NAMES[tag] ?? `no ${tag}`);
  }
  return blockers;
}

/** Odds a spot opens at the next Friday review, if you qualify. Each review
 *  you wait through adds 5%, up to three times the base odds: patience
 *  helps, but senior spots stay rare. */
export function promotionChance(state: GameState): number {
  const job = state.job;
  if (!job) return 0;
  const next = getCareer(job.careerId)!.levels[job.level + 1];
  if (!next) return 0;
  const base = next.openingChance ?? 0;
  // A rival at work is after the same spot.
  const rival = state.people.some((p) => p.role === 'rival') ? 0.7 : 1;
  return Math.min(1, base * 3, base + 0.05 * (job.reviewsWaited ?? 0)) * rival;
}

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
    // Getting fired follows you: a bad reference for six months, and they won't
    // have you back above the bottom rung.
    counters: { ...state.counters, ref_bad: state.day, [`rehire_${career.id}`]: 0 },
  };
  s = log(s, `${reason} You're fired from ${career.employer}.`, 'warning');
  if (job.unpaidWages > 0) s = log(s, `Final paycheck: $${job.unpaidWages}.`, 'event');
  return s;
}

// ---------- Coming back ----------
// Leave on decent terms and the employer remembers you: stored as
// counters.rehire_<career> = level + 1 (0 = start at the bottom).

/** The level you'd come back at: laid off or left on good terms = your old
 *  level; quit = one lower; fired = the bottom. Never above what you qualify for. */
export function rehireLevel(s: GameState, career: CareerDef): number {
  let level = Math.min(career.levels.length - 1, Math.max(0, (s.counters[`rehire_${career.id}`] ?? 0) - 1));
  while (level > 0 && !(career.levels[level].requiresTags ?? []).every((t) => s.tags.includes(t))) level--;
  return level;
}

/** Counter delta that remembers `level` for this career (effects add counters). */
const rememberLevel = (s: GameState, careerId: string, level: number) => ({
  [`rehire_${careerId}`]: level + 1 - (s.counters[`rehire_${careerId}`] ?? 0),
});

/** 1 = normal layoff risk; top performers with years in are much safer (down to ~0.25). */
export function layoffShield(s: GameState): number {
  const job = s.job!;
  const years = (s.day - (job.hiredDay ?? job.startedLevelDay ?? s.day)) / 365;
  return (1 - job.performance / 150) * (years >= 2 ? 0.75 : 1);
}

/** Laid off: not your fault, so no bad reference, and two weeks' severance. */
function layOff(state: GameState): GameState {
  const job = state.job!;
  const career = getCareer(job.careerId)!;
  const severance = (career.levels[job.level]?.payPerShift ?? 0) * 10;
  let s: GameState = {
    ...state,
    money: state.money + job.unpaidWages + severance,
    job: null,
    tags: state.tags.filter((t) => t !== career.jobTag),
    // They'd take you back at the same level once things pick up.
    counters: { ...state.counters, [`rehire_${career.id}`]: job.level + 1, laid_off_until: state.counters.world_until ?? state.day },
  };
  s = log(s, `📉 ${career.employer} is cutting staff, and your name is on the list. You're laid off. Not your fault: it's the recession.`, 'warning');
  s = log(s, `Final paycheck $${job.unpaidWages} plus two weeks' severance: $${severance}.`, 'event');
  return s;
}

/** Runs at midnight: expired leads, no-shows and payday. */
export function processJobAtMidnight(state: GameState): GameState {
  let s: GameState = { ...state, leads: state.leads.filter((l) => l.expiresDay >= state.day) };
  if (!s.job) return s;
  const yesterday = s.day - 1;

  // Missed a workday? (Nobody expects you on the day you were hired.)
  if (isWorkday(yesterday) && s.job.lastShiftDay < yesterday && (s.job.hiredDay ?? -1) !== yesterday && !onLeave(s, yesterday)) {
    // Too sick to work (health under 25 blocks a shift)? You call in sick: no pay
    // and the boss notices, but it isn't a no-show and doesn't count toward firing.
    if (s.needs.health < 30) {
      s = { ...s, job: { ...s.job, performance: Math.max(0, s.job.performance - 4) } };
      s = log(s, '🤒 You called in sick. No pay today, and your boss isn\'t thrilled.', 'event');
    } else {
      const missed = s.job.missedShifts + 1;
      s = { ...s, job: { ...s.job, missedShifts: missed, performance: Math.max(0, s.job.performance - 12) } };
      if (missed >= FIRE_AFTER_MISSED) return fire(s, 'You missed too many shifts.');
      s = log(s, `You didn't show up for your shift. (${missed}/${FIRE_AFTER_MISSED - 1} warnings)`, 'warning');
    }
  }

  // Recessions: some Saturdays, people get laid off. Good workers with a few
  // years in are the last to go; there are rumours first, and severance pay.
  // One round of cuts per recession: once you've been laid off, you're safe until it ends.
  if (isSaturday(s.day) && s.job && (s.counters.laid_off_until ?? 0) < s.day) {
    const risk = worldMod(s, 'layoffs') * layoffShield(s);
    const roll = dayRoll(s.day, 201);
    if (roll < risk) return layOff(s);
    if (roll < risk * 3 && dayRoll(s.day, 202) < 0.5) {
      s = log(s, `👀 Rumours of layoffs at ${getCareer(s.job.careerId)?.employer}. Good time to be on time and on form.`, 'event');
    }
  }

  // Wages for the week land on Friday night.
  if (isSaturday(s.day) && s.job && s.job.unpaidWages > 0) {
    const gross = s.job.unpaidWages;
    const tax = incomeTax(gross);
    const life = lifestyleSpend(s, gross - tax);
    const advance = Math.min(s.job.advance ?? 0, gross - tax - life);
    const kept = gross - tax - life - advance;
    s = { ...s, money: s.money + kept, job: { ...s.job, unpaidWages: 0, advance: 0 } };
    // Be honest about what's really left: rent and weekly costs come out next.
    const dues =
      s.bills.filter((b) => b.nextDueDay <= s.day + 6).reduce((sum, b) => sum + b.amount, 0) +
      weeklyLivingCosts(s).reduce((sum, c) => sum + c.amount, 0);
    const left = kept - dues;
    s = log(
      s,
      `Payday from ${getCareer(s.job!.careerId)!.employer}: $${gross} − $${tax} tax${life ? ` − $${life} ${lifestyleOf(s).name.toLowerCase()} living` : ''}${advance ? ` − $${advance} advance` : ''} = +$${kept}.` +
        (dues ? ` Rent and bills this week: $${dues}, so ${left >= 0 ? `$${left} left over` : `$${-left} short`}.` : ''),
      left < 0 ? 'warning' : 'event',
    );
  }
  return s;
}

// ---------- Finding work ----------

export function hireBlocker(state: GameState, career: CareerDef): string | null {
  for (const tag of career.hire.tags ?? []) {
    if (!state.tags.includes(tag)) return `they need ${TAG_NAMES[tag] ?? tag}`;
  }
  if (career.hire.forbidTags?.some((t) => state.tags.includes(t))) {
    return 'they run background checks, and you have a record';
  }
  if (career.hire.minHygiene && state.needs.hygiene < career.hire.minHygiene) {
    return `you look too rough for an interview (hygiene ${career.hire.minHygiene}+)`;
  }
  for (const [skill, lvl] of Object.entries(career.hire.minSkills ?? {})) {
    if (skillLevel(state, skill) < lvl) return `they want ${SKILL_INFO[skill]?.name.toLowerCase() ?? skill} ${lvl}+`;
  }
  if (career.hire.maxAge && ageOn(state, state.day) > career.hire.maxAge) return `you're past it at ${ageOn(state, state.day)}`;
  return null;
}

export interface CheckItem {
  label: string;
  ok: boolean;
}

/** Every hiring requirement for a career, ticked or not — for the offers UI. */
export function hireChecklist(state: GameState, career: CareerDef): CheckItem[] {
  const items: CheckItem[] = [];
  for (const tag of career.hire.tags ?? []) {
    items.push({ label: (TAG_NAMES[tag] ?? tag).replace(/^an? /, ''), ok: state.tags.includes(tag) });
  }
  for (const tag of career.hire.forbidTags ?? []) {
    if (tag === 'has_record') items.push({ label: 'clean criminal record', ok: !state.tags.includes(tag) });
  }
  if (career.hire.minHygiene) {
    items.push({
      label: `hygiene ${career.hire.minHygiene}+ (you: ${state.needs.hygiene})`,
      ok: state.needs.hygiene >= career.hire.minHygiene,
    });
  }
  for (const [skill, lvl] of Object.entries(career.hire.minSkills ?? {})) {
    items.push({ label: `${SKILL_INFO[skill]?.name.toLowerCase() ?? skill} ${lvl}+ (you: ${skillLevel(state, skill)})`, ok: skillLevel(state, skill) >= lvl });
  }
  if (career.hire.maxAge) items.push({ label: `age ${career.hire.maxAge} or younger`, ok: ageOn(state, state.day) <= career.hire.maxAge });
  return items;
}

/** Odds an interview goes well, so it's never a hidden dice roll. */
export function interviewChance(state: GameState, careerId?: string): number {
  let chance = 0.35 + state.needs.hygiene / 250 + state.needs.mood / 400;
  // Someone put in a word for you.
  if (careerId && state.leads.some((l) => l.careerId === careerId && l.source === 'referral')) chance += 0.2;
  // A contact said they'd vouch for you (family, a job fair, a stranger you helped).
  else if (state.tags.includes('has_referral')) chance += 0.15;
  // References from your last job follow you around for a while.
  if (state.day - (state.counters.ref_good ?? -9999) < 365) chance += 0.1;
  if (state.day - (state.counters.ref_bad ?? -9999) < 180) chance -= 0.1;
  // A record makes employers hesitate, unless you did the reentry program.
  if (state.tags.includes('has_record') && !state.tags.includes('reentry')) chance -= 0.1;
  // Looks matter a little, unfairly.
  chance += ((state.counters.looks ?? 50) - 50) / 1000;
  // The family name: respected opens doors, infamous closes them.
  if (state.tags.includes('family_respected')) chance += 0.05;
  if (state.tags.includes('family_infamous')) chance -= 0.05;
  if (state.tags.includes('trait_smooth_talker')) chance += 0.2;
  if (state.tags.includes('worn_clothes')) chance -= 0.15;
  chance += worldMod(state, 'hire');
  return Math.max(0.05, Math.min(0.95, chance));
}

/** What moves your interview odds, in plain words. */
export function interviewTips(state: GameState): string[] {
  const tips: string[] = [];
  if (state.day - (state.counters.ref_bad ?? -9999) < 180) tips.push('time (a bad reference fades)');
  if (state.tags.includes('has_record') && !state.tags.includes('reentry')) tips.push('a reentry program (Crime app)');
  if (state.needs.hygiene < 80) tips.push('wash first');
  if (state.needs.mood < 50) tips.push('better mood');
  if (state.tags.includes('worn_clothes')) tips.push('new clothes');
  return tips;
}

/** Picks `count` random employers you don't already work for or have a lead at. */
function drawLeads(state: GameState, rng: Rng, count: number, source: string): Lead[] {
  // Automated careers hire less as the decades go by (era.ts).
  const pool = CAREERS.filter(
    (c) =>
      c.id !== state.job?.careerId &&
      !state.leads.some((l) => l.careerId === c.id) &&
      rng.chance(1 - automation(state, c.id) * 0.8),
  );
  const picked: Lead[] = [];
  // Usually lead with a job you qualify for, so a homeless start isn't a wall of ✗.
  const doable = pool.filter((c) => hireBlocker(state, c) === null);
  if (doable.length > 0 && rng.chance(0.7)) {
    const career = doable[rng.int(0, doable.length - 1)];
    pool.splice(pool.indexOf(career), 1);
    picked.push({ careerId: career.id, expiresDay: state.day + LEAD_DAYS - 1, source });
  }
  while (picked.length < count && pool.length > 0) {
    const [career] = pool.splice(rng.int(0, pool.length - 1), 1);
    picked.push({ careerId: career.id, expiresDay: state.day + LEAD_DAYS - 1, source });
  }
  return picked;
}

function describeLeads(leads: Lead[]): string {
  return leads
    .map((l) => {
      const c = getCareer(l.careerId)!;
      const title = c.levels[0].title.toLowerCase();
      const article = /^[aeiou]/.test(title) ? 'an' : 'a';
      return `${c.employer} wants ${article} ${title} ($${c.levels[0].payPerShift}/shift)`;
    })
    .join('; ');
}

interface SearchMethod {
  id: string;
  icon: string;
  label: string;
  hint: string;
  count: number;
  cost: number;
  blocker: (s: GameState) => string | null;
  intro: string;
}

// Better ways to search show more offers: the phone is the reward for
// getting your life a bit more together.
const SEARCH_METHODS: SearchMethod[] = [
  {
    id: 'board',
    icon: '📌',
    label: 'Check the supermarket notice board',
    hint: 'Free · 1 job offer · once a day',
    count: 1,
    cost: 0,
    blocker: (s) => (s.hour < 8 || s.hour >= APPLY_UNTIL ? `The notice board is inside ValueMart, open 8:00–${APPLY_UNTIL}:00.` : null),
    intro: 'Between lost cats and guitar lessons, one card catches your eye:',
  },
  {
    id: 'newspaper',
    icon: '📰',
    label: 'Buy a newspaper ($2)',
    hint: '2 job offers · once a day',
    count: 2,
    cost: 2,
    blocker: (s) => {
      if (s.hour < 6 || s.hour >= 20) return 'The kiosk is open 6:00–20:00.';
      if (s.money < 2) return 'You need $2.';
      return null;
    },
    intro: 'You circle two ads in the classifieds:',
  },
  {
    id: 'phone',
    icon: '📱',
    label: 'Browse job sites',
    hint: 'Free with a phone · 3 job offers · once a day',
    count: 3,
    cost: 0,
    blocker: (s) => (s.tags.includes('has_phone') ? null : 'You need a phone.'),
    intro: 'You scroll the job sites and save three listings:',
  },
];

function searchActions(): ActionDef[] {
  return SEARCH_METHODS.map((m) => ({
    id: `search_${m.id}`,
    category: 'work' as const,
    icon: m.icon,
    label: m.label,
    hint: m.hint,
    // v0.15: you apply straight from the job list on your phone (ui/JobBrowser).
    // Searching for leads is retired; the code stays for old tests and saves.
    hidden: () => true,
    unavailableReason: (s: GameState) => {
      if (s.lastJobSearch[m.id] === s.day) return 'Nothing new until tomorrow.';
      return m.blocker(s);
    },
    resolve: (state: GameState, rng: Rng): ActionOutcome => {
      const leads = drawLeads(state, rng, m.count, m.id);
      return {
        hours: 1,
        mode: 'awake',
        effects: { money: -m.cost, addLeads: leads, markJobSearch: m.id },
        text:
          leads.length === 0
            ? 'Nothing new today.'
            : `${m.intro} ${describeLeads(leads)}. Apply today, before ${APPLY_UNTIL}:00.`,
      };
    },
  }));
}

// ---------- Applying (from the job list) ----------

/** Applications you can send per week. */
export const APPLICATIONS_PER_WEEK = 3;
const weekOf = (day: number) => Math.floor((day - 1) / 7);
/** Applications left this week. */
export const applicationsLeft = (s: GameState) =>
  APPLICATIONS_PER_WEEK - ((s.counters.apps_week ?? -1) === weekOf(s.day) ? (s.counters.apps_used ?? 0) : 0);
/** Counter changes for using one application this week. */
const spendApplication = (s: GameState) => {
  const week = weekOf(s.day);
  const same = (s.counters.apps_week ?? -1) === week;
  return { apps_week: week - (s.counters.apps_week ?? 0), apps_used: same ? 1 : 1 - (s.counters.apps_used ?? 0) };
};

/** Why you can't apply here right now (null = go ahead). */
export function applyBlocker(s: GameState, career: CareerDef): string | null {
  if (s.job?.careerId === career.id) return 'You already work here.';
  const blocker = hireBlocker(s, career);
  if (blocker) return blocker.charAt(0).toUpperCase() + blocker.slice(1) + '.';
  if (applicationsLeft(s) <= 0) return 'No applications left this week. New ones on Monday.';
  if (s.hour < APPLY_FROM || s.hour >= APPLY_UNTIL) return `Employers take applications ${APPLY_FROM}:00–${APPLY_UNTIL}:00.`;
  return null;
}

/** What a career pays per year at its first and its top level (5 shifts a week). */
export const yearlyPay = (perShift: number) => perShift * 5 * 52;

function applyActions(): ActionDef[] {
  return CAREERS.map((career) => {
    return {
      id: `apply_${career.id}`,
      category: 'work' as const,
      icon: career.icon,
      label: `Apply at ${career.employer}`,
      hint: `2 hours · ${career.levels[0].title.toLowerCase()}, $${career.levels[0].payPerShift}/shift`,
      // Not hidden: the job list (ui/JobBrowser) calls it; ActionList skips apply_* cards.
      unavailableReason: (s: GameState) => {
        if (s.job?.careerId === career.id) return 'You already work here.';
        if (applicationsLeft(s) <= 0) return 'No applications left this week. New ones on Monday.';
        if (s.hour < APPLY_FROM || s.hour >= APPLY_UNTIL) return `Employers take applications ${APPLY_FROM}:00–${APPLY_UNTIL}:00.`;
        const blocker = hireBlocker(s, career);
        return blocker ? `Can't apply yet: ${blocker}.` : null;
      },
      resolve: (state: GameState, rng: Rng): ActionOutcome => {
        if (!rng.chance(interviewChance(state, career.id))) {
          return {
            hours: 2,
            mode: 'awake',
            effects: { removeLeads: [career.id], needs: { mood: -6 }, counters: spendApplication(state) },
            text: `The interview at ${career.employer} goes nowhere. "We'll keep your CV on file."`,
          };
        }
        const level = rehireLevel(state, career);
        const job: Job = {
          careerId: career.id,
          level,
          performance: 50,
          startedLevelDay: state.day,
          lastShiftDay: state.day - 1,
          hiredDay: state.day, // hire day doesn't count as a no-show
          missedShifts: 0,
          unpaidWages: 0,
          // Broke on day one? Pay is weekly, so they front you some of it.
          advance: !state.job && state.money < 100 ? 60 : 0,
        };
        // Already employed? You switch: last wages paid out, old job ends.
        const old = state.job ? getCareer(state.job.careerId) : undefined;
        const switchText = old ? ` You hand in your notice at ${old.employer} and get your last $${state.job!.unpaidWages}.` : '';
        return {
          hours: 2,
          mode: 'awake',
          effects: {
            setJob: job,
            money: (job.advance ?? 0) + (old ? state.job!.unpaidWages : 0),
            addTags: [career.jobTag],
            removeTags: [...(old ? [old.jobTag] : []), 'has_referral', 'retired'], // the referral is used up; back to work
            removeLeads: [career.id],
            needs: { mood: 20 },
            // One application used; switching jobs counts as leaving on decent terms
            // (one level lower if you ever return).
            counters: { ...spendApplication(state), ...(old ? rememberLevel(state, old.id, Math.max(0, state.job!.level - 1)) : {}) },
          },
          text: `${level > 0 ? `${career.employer} remembers you. Welcome back, ` : `${career.employer} hires you as `}${career.levels[level].title.toLowerCase()}. Shifts start at ${career.shift.onTimeBy}:00, Monday to Friday. Pay is weekly, on Friday night.${job.advance ? ` Your manager sees you're broke and gives you a $${job.advance} advance on your first pay.` : ''}${switchText}`,
        };
      },
    };
  });
}

// ---------- Working ----------

const workShift: ActionDef = {
  id: 'work_shift',
  category: 'work',
  icon: '⏱️',
  label: 'Work your shift',
  hint: 'Mon–Fri · be on time · paid Friday night',
  hidden: (s) => !s.job,
  unavailableReason: (s) => {
    if (!s.job) return "You don't have a job.";
    const { shift } = getCareer(s.job.careerId)!;
    if (!isWorkday(s.day)) return 'No shift today. It is the weekend.';
    if (s.job.lastShiftDay === s.day) return "You've already worked today.";
    if (s.hour < shift.earliestStart) return `Your shift starts at ${shift.onTimeBy}:00 (doors open ${shift.earliestStart}:00).`;
    if (s.hour > shift.latestStart) {
      return s.job.hiredDay === s.day
        ? `You start on the next workday at ${shift.onTimeBy}:00.`
        : 'Too late, your shift has started without you.';
    }
    if (s.needs.energy < 20) return 'You are too exhausted to work (energy 20+).';
    // An 8-hour shift on an empty stomach with low health can kill you.
    if (s.needs.health < 25) return 'You are too sick to work. Eat, rest and get your health above 25.';
    if (onLeave(s, s.day)) return s.day - (s.counters.vacation_day ?? -999) < 7 ? "You're on leave this week. Enjoy it." : 'On sick leave while your injury heals.';
    if (s.needs.food < 20 && s.needs.health < 50) return 'You are too weak to work. Eat something first.';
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
    if (career.physical && state.tags.includes('trait_strong_back')) delta += 1;
    if (state.tags.includes('trait_hard_worker')) delta += 1;
    if (state.tags.includes('burnout')) delta -= 2; // going through the motions
    if (state.tags.includes('trait_night_owl')) delta += career.shift.onTimeBy >= 12 ? 1 : career.shift.onTimeBy <= 8 ? -1 : 0;
    if (state.tags.includes('worn_clothes') && !career.physical) delta -= 1;
    // Getting from 50 to 70 is easy; staying at 90 takes near-perfect days.
    if (delta > 0) delta = Math.round(delta * ((110 - job.performance) / 60));
    let performance = Math.max(0, Math.min(100, job.performance + delta));

    const skillXp = { ...career.skillsPerShift };
    if (career.skillsFromLevel && job.level >= career.skillsFromLevel.level) {
      for (const [k, v] of Object.entries(career.skillsFromLevel.skills)) skillXp[k] = (skillXp[k] ?? 0) + v;
    }

    // You're at work from the moment you clock in, so a shift that runs
    // past midnight (the diner) doesn't count as a no-show.
    const before: Effects = { jobChange: { lastShiftDay: state.day, missedShifts: 0 } };

    if (performance < FIRE_BELOW_PERFORMANCE) {
      const finalPay = job.unpaidWages + payFor(level.payPerShift, state.day, state);
      return {
        before,
        hours: career.shift.hours,
        mode: 'working',
        effects: { money: finalPay, setJob: null, removeTags: [career.jobTag], addSkillXp: skillXp },
        text: `You work your shift as ${level.title.toLowerCase()}. Afterwards your manager calls you in: your work hasn't been good enough. You're fired. Final pay: $${finalPay}.`,
      };
    }

    const pay = payFor(level.payPerShift, state.day, state);
    const change: NonNullable<Effects['jobChange']> = { performance, addWages: pay };

    // Friday review: the only moment a promotion can happen.
    if (isFriday(state.day)) {
      const next = career.levels[job.level + 1];
      const skillsAfter = { ...state.skills };
      for (const [k, v] of Object.entries(skillXp)) skillsAfter[k] = (skillsAfter[k] ?? 0) + v;
      const blockers = promotionBlockers({ ...state, job: { ...job, performance }, skills: skillsAfter });
      if (next && blockers && blockers.length === 0) {
        if (rng.chance(promotionChance(state))) {
          performance = Math.max(50, performance - 10); // new role, prove yourself again
          Object.assign(change, { level: job.level + 1, startedLevelDay: state.day + 1, performance, reviewsWaited: 0 });
          notes.push(`🎉 Promotion! You're the new ${next.title.toLowerCase()}: $${payFor(next.payPerShift, state.day, state)}/shift.`);
        } else {
          const waited = (job.reviewsWaited ?? 0) + 1;
          change.reviewsWaited = waited;
          const odds = Math.round(promotionChance({ ...state, job: { ...job, reviewsWaited: waited } }) * 100);
          notes.push(`Friday review: you qualify for ${next.title.toLowerCase()}, but no spot opened this week. Next week's odds: ${odds}%.`);
        }
      }
    }

    return {
      before,
      hours: career.shift.hours,
      mode: 'working',
      effects: { jobChange: change, addSkillXp: skillXp },
      text: [
        `You work your shift as ${level.title.toLowerCase()}. $${pay} added to this week's pay.`,
        ...notes,
      ].join(' '),
    };
  },
};

const quitJob: ActionDef = {
  id: 'quit_job',
  category: 'work',
  icon: '🚪',
  label: 'Quit your job',
  hint: 'You get paid for the shifts you worked',
  hidden: (s) => !s.job,
  confirm: (s) => [
    `You leave ${getCareer(s.job!.careerId)?.employer ?? 'your job'} and your title (${getCareer(s.job!.careerId)?.levels[s.job!.level]?.title ?? 'your position'}).`,
    s.job!.performance >= 70 && s.day - (s.job!.hiredDay ?? s.job!.startedLevelDay) >= 60
      ? 'You leave on good terms: come back later and they\'ll take you back at the same level.'
      : 'If you come back later, they\'ll take you back one level lower.',
  ],
  unavailableReason: (s) => (s.job ? null : "You don't have a job."),
  resolve: (state) => {
    const career = getCareer(state.job!.careerId)!;
    const good = state.job!.performance >= 70 && state.day - (state.job!.hiredDay ?? state.job!.startedLevelDay) >= 60;
    return {
      hours: 1,
      mode: 'awake',
      effects: {
        money: state.job!.unpaidWages,
        setJob: null,
        removeTags: [career.jobTag],
        // Leaving on good terms after a solid run gets you a reference letter.
        ...(good ? { markDay: ['ref_good'] } : {}),
        // They remember you: same level after a good run, otherwise one lower.
        counters: rememberLevel(state, career.id, good ? state.job!.level : Math.max(0, state.job!.level - 1)),
      },
      text: `You hand in your notice at ${career.employer}.${good ? ' Your manager writes you a glowing reference.' : ''}`,
    };
  },
};

/** Career branches: a side door into another ladder at your current level. */
function branchActions(): ActionDef[] {
  return CAREERS.flatMap((career) =>
    (career.branches ?? []).map((b): ActionDef => {
      const target = getCareer(b.to)!;
      return {
        id: `branch_${career.id}_${b.to}`,
        category: 'work',
        icon: target.icon,
        label: b.label,
        hint: `Switch to ${target.employer} as ${target.levels[b.toLevel].title.toLowerCase()} ($${target.levels[b.toLevel].payPerShift}/shift) · skills and experience come with you`,
        hidden: (s) => s.job?.careerId !== career.id || s.job.level < b.atLevel,
        unavailableReason: (s) => {
          const missing = [...(b.requiresTags ?? []), ...(target.hire.tags ?? [])].find((t) => !s.tags.includes(t));
          if (missing) return `You need ${TAG_NAMES[missing] ?? missing}.`;
          if ((target.hire.forbidTags ?? []).some((t) => s.tags.includes(t))) return 'Your record rules this out.';
          if (s.job!.performance < 60) return 'Your manager won\'t recommend you (performance 60+).';
          return null;
        },
        resolve: (s) => ({
          hours: 2,
          mode: 'awake',
          effects: {
            setJob: {
              careerId: target.id, level: b.toLevel, performance: 60, startedLevelDay: s.day,
              lastShiftDay: s.day - 1, hiredDay: s.day, missedShifts: 0, unpaidWages: 0,
            },
            money: s.job!.unpaidWages,
            removeTags: [career.jobTag],
            addTags: [target.jobTag],
          },
          text: `You move from ${career.employer} to ${target.employer} as ${target.levels[b.toLevel].title.toLowerCase()}. Last week's $${s.job!.unpaidWages} is paid out. New ladder, same you.`,
        }),
      };
    }),
  );
}

export const CAREER_ACTIONS: ActionDef[] = [workShift, ...applyActions(), ...searchActions(), ...branchActions(), quitJob];
