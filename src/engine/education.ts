// Education: night school, bootcamp, culinary school, college.
// Content in education.json.
//
// Enrol (pay up front, or take a student loan if you have an address),
// then attend evening classes on weekdays. Each class is one session; when
// all sessions are done you graduate and get the diploma's tag, which
// unlocks jobs and the top of career ladders. Classes also build skills.

import { isWorkday } from './calendar';
import { TAG_NAMES } from './careers';
import { COURSES, getCareer } from './content';
import type { ActionDef } from './actions';
import type { Bill, CourseDef, GameState } from './types';

const enrolledTag = (c: CourseDef) => `enrolled_${c.id}`;
const progressKey = (c: CourseDef) => `edu_${c.id}`;
const isEnrolled = (s: GameState, c: CourseDef) => s.tags.includes(enrolledTag(c));
const graduated = (s: GameState, c: CourseDef) => c.grants.every((t) => s.tags.includes(t));

/** Scholarship: disciplined students (Discipline 4+) pay half for college. */
export function feeFor(s: GameState, c: CourseDef): number {
  const scholarship = c.cost >= 10000 && (s.skills.discipline ?? 0) >= 800;
  const fee = scholarship ? Math.round(c.cost / 2) : c.cost;
  // A college fund from your parent (wealth.ts) pays first.
  return Math.max(0, fee - (s.counters.college_fund ?? 0));
}

/** How much of this course the college fund covers. */
export const fundCovers = (s: GameState, c: CourseDef) => {
  const scholarship = c.cost >= 10000 && (s.skills.discipline ?? 0) >= 800;
  return Math.min(s.counters.college_fund ?? 0, scholarship ? Math.round(c.cost / 2) : c.cost);
};

/** Weekly payment for a student loan: 20% interest, at least $25/week. */
export function loanPayment(c: CourseDef): { amount: number; payments: number } {
  const amount = Math.max(25, Math.round(c.cost / 100));
  return { amount, payments: Math.ceil((c.cost * 1.2) / amount) };
}

function enrolBlocker(s: GameState, c: CourseDef): string | null {
  if (graduated(s, c)) return 'You already have this.';
  if (isEnrolled(s, c)) return "You're already enrolled.";
  for (const tag of c.requiresTags ?? []) {
    if (!s.tags.includes(tag)) return `Needs ${TAG_NAMES[tag] ?? tag}.`;
  }
  if (!isWorkday(s.day) || s.hour < 9 || s.hour >= 17) return 'The admissions office is open Mon–Fri, 9:00–17:00.';
  // Evening classes (18:00–21:00) don't fit around a late shift; say so up front.
  const shift = s.job ? getCareer(s.job.careerId)?.shift : undefined;
  if (shift && shift.onTimeBy < 21 && shift.onTimeBy + shift.hours > 18) {
    return `Classes are weekdays 18:00–21:00, but your shift runs ${shift.onTimeBy}:00–${(shift.onTimeBy + shift.hours) % 24}:00.`;
  }
  return null;
}

function courseActions(c: CourseDef): ActionDef[] {
  const loan = loanPayment(c);
  return [
    {
      id: `enrol_${c.id}`,
      category: 'study',
      icon: c.icon,
      label: `${c.name} ($${c.cost.toLocaleString()})`,
      hint: `${c.sessions} evening classes · ${c.description}`,
      hidden: (s) => isEnrolled(s, c) || graduated(s, c),
      unavailableReason: (s) => enrolBlocker(s, c) ?? (s.money < feeFor(s, c) ? `You need $${feeFor(s, c).toLocaleString()}, or take the loan.` : null),
      resolve: (s) => ({
        hours: 1,
        mode: 'awake',
        effects: { money: -feeFor(s, c), addTags: [enrolledTag(c)], needs: { mood: 10 }, counters: { college_fund: -fundCovers(s, c) } },
        text: `You enrol at ${c.school} and pay ${fundCovers(s, c) > 0 ? `$${feeFor(s, c).toLocaleString()} (the college fund covers $${fundCovers(s, c).toLocaleString()})` : feeFor(s, c) < c.cost ? `$${feeFor(s, c).toLocaleString()} (half: a scholarship for your discipline!)` : 'in full'}. Classes are weekday evenings, 18:00. Skipping time takes you there automatically.`,
      }),
    },
    {
      id: `loan_${c.id}`,
      category: 'study',
      icon: '🏦',
      label: `${c.name} with a student loan`,
      hint: `$${loan.amount}/week for ${loan.payments} weeks · needs an address and decent credit`,
      hidden: (s) => isEnrolled(s, c) || graduated(s, c) || s.money >= feeFor(s, c),
      unavailableReason: (s) => {
        const blocker = enrolBlocker(s, c);
        if (blocker) return blocker;
        if (!s.tags.includes('has_address')) return 'Banks need a home address.';
        if (s.tags.includes('bad_credit')) return 'Your credit is too bad for a loan.';
        return null;
      },
      resolve: (s) => {
        const bill: Bill = {
          id: `loan_${c.id}`,
          label: `Student loan (${c.name})`,
          amount: loan.amount,
          everyDays: 7,
          nextDueDay: s.day + 7,
          missed: 0,
          graceDays: 3,
          remainingPayments: loan.payments,
          keepOnDefault: true,
          onDefaultAddTags: ['bad_credit'],
          onDefaultRemoveTags: [],
          onDefaultText: 'You missed your student loan payment. It goes to collections, with a late fee. Your credit is ruined.',
        };
        return {
          hours: 1,
          mode: 'awake',
          effects: { addTags: [enrolledTag(c)], addBills: [bill], needs: { mood: 6 } },
          text: `You sign a stack of loan papers and enrol at ${c.school}. Classes are weekday evenings, 18:00. Skipping time takes you there automatically.`,
        };
      },
    },
    {
      id: `class_${c.id}`,
      category: 'study',
      icon: '📝',
      label: `Attend class: ${c.name}`,
      hint: 'Weekdays 18:00–21:00 · skip a day or a week and you go to class by yourself',
      hidden: (s) => !isEnrolled(s, c),
      unavailableReason: (s) => {
        if (!isEnrolled(s, c)) return "You're not enrolled.";
        if (!isWorkday(s.day)) return 'No classes at the weekend.';
        if (s.hour < 17 || s.hour > 18) return 'Class starts at 18:00 (doors open 17:00).';
        if ((s.counters[`class_day_${c.id}`] ?? 0) === s.day) return 'Already in class today.';
        if (s.needs.energy < 15) return 'Too tired to learn anything.';
        return null;
      },
      resolve: (s) => {
        const done = (s.counters[progressKey(c)] ?? 0) + 1;
        const finished = done >= c.sessions;
        return {
          hours: 3,
          mode: 'awake',
          effects: {
            counters: {
              [progressKey(c)]: 1,
              [`class_day_${c.id}`]: s.day - (s.counters[`class_day_${c.id}`] ?? 0),
            },
            addSkillXp: c.skillsPerSession,
            // There's a sandwich at the break, since class runs through dinner.
            needs: { mood: finished ? 35 : 1, food: 15 },
            ...(finished ? { addTags: c.grants, removeTags: [enrolledTag(c)] } : {}),
          },
          text: finished
            ? `🎓 Graduation day. You walk across a stage at ${c.school} and someone hands you a ${c.name.toLowerCase()}. It's real.`
            : `Class ${done}/${c.sessions} at ${c.school}.`,
        };
      },
    },
  ];
}

export const EDUCATION_ACTIONS: ActionDef[] = COURSES.flatMap(courseActions);

/** For the Study tab panel. */
export function studyProgress(s: GameState) {
  return COURSES.filter((c) => isEnrolled(s, c) || graduated(s, c)).map((c) => ({
    course: c,
    done: graduated(s, c) ? c.sessions : (s.counters[progressKey(c)] ?? 0),
    graduated: graduated(s, c),
  }));
}
