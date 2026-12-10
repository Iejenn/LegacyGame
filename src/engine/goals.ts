// Goals and milestones: something to aim for in the mid-game.
//
// Goals are suggestions worked out from where you are right now (never a
// checklist you must follow): the next 3 sensible steps, each with what it
// costs and what it unlocks. Milestones are recorded once per life, logged
// when you reach them and listed on the death screen.

import { CAR_PRICE, APT_RENT, HOUSE_PRICE } from './purchases';
import { ROOM_DEPOSIT, ROOM_RENT } from './housing';
import { netWorth } from './money';
import { promotionBlockers, promotionChance } from './careers';
import { getCareer, getItem } from './content';
import type { ActionCategory } from './actions';
import type { GameState, LogEntry } from './types';

export interface Goal {
  id: string;
  icon: string;
  title: string;
  /** What it unlocks: the reason to bother. */
  reward: string;
  /** 0..1 when there's a money target. */
  progress?: number;
  /** Tab where you act on it. */
  tab: ActionCategory;
}

const has = (s: GameState, tag: string) => s.tags.includes(tag);
const price = (id: string) => getItem(id)?.price ?? 0;
const toward = (s: GameState, target: number) => Math.max(0, Math.min(1, s.money / target));

/** Every possible goal, in the order they usually make sense. */
function candidates(s: GameState): (Goal | null)[] {
  const job = s.job;
  const career = job ? getCareer(job.careerId) : undefined;
  const next = career && job ? career.levels[job.level + 1] : undefined;
  const blockers = promotionBlockers(s);
  const room = ROOM_RENT + ROOM_DEPOSIT;
  const savings = s.counters.acct_savings ?? 0;

  return [
    !has(s, 'has_address')
      ? {
          id: 'room', icon: '🔑', title: `Save $${room} and rent a room`, tab: 'home', progress: toward(s, room),
          reward: 'An address opens most jobs, and a kitchen makes food cheap.',
        }
      : null,
    !job
      ? {
          id: 'job', icon: '💼', title: 'Get a steady job', tab: 'work',
          reward: 'Weekly pay. The Jobs app shows where you would be hired; the diner hires without an address.',
        }
      : null,
    // Living with your parents: the next step is a place of your own.
    has(s, 'lives_with_parent') && job
      ? {
          id: 'moveout', icon: '🔑', title: `Move out: save $${room} for a room`, tab: 'home', progress: toward(s, room),
          reward: 'Your own place: no board, more freedom, and later room for a partner.',
        }
      : null,
    next && blockers
      ? {
          id: 'promotion', icon: '📈', title: `Promotion to ${next.title.toLowerCase()}`, tab: 'work',
          reward: blockers.length
            ? `Needs ${blockers.join(', ')}.`
            : `You qualify: ${Math.round(promotionChance(s) * 100)}% at Friday's review, rising every week.`,
        }
      : null,
    has(s, 'has_address') && savings < 500 && s.money < 700
      ? {
          id: 'cushion', icon: '🛟', title: 'Build a $500 cushion', tab: 'money', progress: toward(s, 500),
          reward: "One bad week won't cost you the room. Savings earn interest in the Money app.",
        }
      : null,
    !has(s, 'has_vehicle')
      ? {
          id: 'bike', icon: '🚲', title: `Buy a bike ($${price('bike')})`, tab: 'shop', progress: toward(s, price('bike')),
          reward: 'Opens courier work and gets you around faster.',
        }
      : null,
    !has(s, 'has_diploma')
      ? {
          id: 'ged', icon: '🎓', title: 'Finish high school (night school)', tab: 'study',
          reward: 'A diploma: the way into college and better-paid careers.',
        }
      : null,
    !has(s, 'has_coding_cert') && has(s, 'has_address')
      ? {
          id: 'coding', icon: '💻', title: has(s, 'has_laptop') ? 'Coding bootcamp' : `Laptop ($${price('laptop')}), then coding bootcamp`,
          tab: has(s, 'has_laptop') ? 'study' : 'shop', progress: has(s, 'has_laptop') ? undefined : toward(s, price('laptop')),
          reward: 'Leads to the helpdesk job: $110 a shift, and up into developer.',
        }
      : null,
    has(s, 'has_address') && !has(s, 'has_apartment') && !has(s, 'owns_house')
      ? {
          id: 'apartment', icon: '🏢', title: `Save $${(APT_RENT * 2).toLocaleString()} for your own apartment`, tab: 'home',
          progress: toward(s, APT_RENT * 2),
          reward: 'Your own place: better sleep, better mood, room for a family. Needs a job.',
        }
      : null,
    !has(s, 'has_driving_license')
      ? {
          id: 'license', icon: '🪪', title: `Driving licence ($${price('driving_license')})`, tab: 'shop', progress: toward(s, price('driving_license')),
          reward: `Then a used car ($${CAR_PRICE.toLocaleString()}): more jobs within reach.`,
        }
      : null,
    !s.people.some((p) => ['partner', 'spouse'].includes(p.role)) && job
      ? {
          id: 'partner', icon: '❤️', title: 'Find a partner', tab: 'dating',
          reward: 'Someone to share life (and rent) with. Children carry on your legacy.',
        }
      : null,
    s.people.some((p) => ['partner', 'spouse'].includes(p.role)) && !s.people.some((p) => p.role === 'child')
      ? {
          id: 'family', icon: '👶', title: 'Start a family', tab: 'home',
          reward: 'Try for a baby with your partner (Wazzapp), or adopt (Home). Without children your line ends when you die. An heir inherits what you leave, minus inheritance tax above $100k.',
        }
      : null,
    !has(s, 'owns_house') && has(s, 'has_apartment')
      ? {
          id: 'house', icon: '🏡', title: `Buy a house ($${HOUSE_PRICE.toLocaleString()}, or a mortgage)`, tab: 'home',
          reward: 'A home that grows in value and passes to your heir.',
        }
      : null,
  ];
}

/** The next few sensible goals for this life. */
export function suggestedGoals(s: GameState, count = 3): Goal[] {
  return candidates(s).filter((g): g is Goal => g !== null).slice(0, count);
}

// ---------- Milestones ----------

export interface Milestone {
  id: string;
  icon: string;
  title: string;
  reached: (s: GameState) => boolean;
}

export const MILESTONES: Milestone[] = [
  { id: 'first_job', icon: '💼', title: 'First job', reached: (s) => !!s.job },
  // Your parents' place doesn't count: this is moving out for real.
  { id: 'first_room', icon: '🔑', title: 'A roof of your own', reached: (s) => has(s, 'has_address') && !has(s, 'lives_with_parent') },
  { id: 'promoted', icon: '📈', title: 'First promotion', reached: (s) => (s.job?.level ?? 0) > 0 },
  { id: 'worth_1k', icon: '💵', title: 'Worth $1,000', reached: (s) => netWorth(s) >= 1000 },
  { id: 'clean_100', icon: '😇', title: '100 days, clean record', reached: (s) => s.day - s.startDay >= 100 && !has(s, 'has_record') },
  { id: 'diploma', icon: '🎓', title: 'High school diploma', reached: (s) => has(s, 'has_diploma') },
  { id: 'apartment', icon: '🏢', title: 'Own apartment', reached: (s) => has(s, 'has_apartment') },
  { id: 'car', icon: '🚗', title: 'Your own car', reached: (s) => has(s, 'has_car') },
  { id: 'partner', icon: '❤️', title: 'In love', reached: (s) => s.people.some((p) => ['partner', 'spouse'].includes(p.role)) },
  { id: 'child', icon: '👶', title: 'A child', reached: (s) => s.people.some((p) => p.role === 'child') },
  { id: 'business', icon: '🏪', title: 'Business owner', reached: (s) => s.businesses.length > 0 },
  { id: 'homeowner', icon: '🏡', title: 'Homeowner', reached: (s) => has(s, 'owns_house') },
  { id: 'worth_100k', icon: '💰', title: 'Worth $100,000', reached: (s) => netWorth(s) >= 100_000 },
];

const key = (id: string) => `ms_${id}`;

/** Milestones reached this life, with the day each one happened. */
export function reachedMilestones(s: GameState): { milestone: Milestone; day: number }[] {
  return MILESTONES.filter((m) => s.counters[key(m.id)] !== undefined).map((m) => ({ milestone: m, day: s.counters[key(m.id)] }));
}

/** Records new milestones and logs them. Cheap: runs after every action. */
export function checkMilestones(s: GameState): GameState {
  let out = s;
  // Remember the job title, so the family tree can name it after you quit.
  if (s.job) {
    const career = getCareer(s.job.careerId);
    const title = career ? `${career.levels[s.job.level].title} at ${career.employer}` : undefined;
    if (title && title !== s.careerHigh) out = { ...out, careerHigh: title };
  }
  for (const m of MILESTONES) {
    if (out.counters[key(m.id)] !== undefined || !m.reached(out)) continue;
    const entry: LogEntry = { day: out.day, hour: out.hour, text: `🏆 Milestone: ${m.title}.`, kind: 'event' };
    out = { ...out, counters: { ...out.counters, [key(m.id)]: out.day }, log: [...out.log, entry] };
  }
  return out;
}
