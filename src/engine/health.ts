// Health and habits: living long is something you earn.
//
// Habits (0–100) build up from what you do and fade slowly when you stop:
// smoking, drinking, junk food, exercise. Kept up for years, they turn into
// lasting conditions that lower your maximum health, or (exercise) raise it.
// Working too much for weeks in a row burns you out; injuries put you on
// sick leave.

import { ageOn } from './age';
import { weekday } from './calendar';
import type { ActionDef } from './actions';
import type { GameState, LogEntry } from './types';

export type Habit = 'smoke' | 'drink' | 'junk' | 'fit';

export const HABITS: Record<Habit, { name: string; icon: string; good: boolean }> = {
  smoke: { name: 'Smoking', icon: '🚬', good: false },
  drink: { name: 'Drinking', icon: '🍺', good: false },
  junk: { name: 'Junk food', icon: '🍔', good: false },
  fit: { name: 'Exercise', icon: '🏃', good: true },
};

/** Lasting conditions and what they do to your maximum health. */
export const CONDITIONS: Record<string, { name: string; maxHealth: number; tip: string }> = {
  cond_lungs: { name: 'Smoker\'s lungs', maxHealth: -15, tip: 'Years of smoking. Quitting stops it getting worse.' },
  cond_liver: { name: 'Damaged liver', maxHealth: -15, tip: 'Years of heavy drinking.' },
  cond_overweight: { name: 'Overweight', maxHealth: -10, tip: 'Lots of fast food. Half a year of regular exercise fixes it.' },
  cond_fit: { name: 'In great shape', maxHealth: 10, tip: 'Months of regular exercise. Keep it up or it fades.' },
  burnout: { name: 'Burned out', maxHealth: 0, tip: 'Too many long weeks. Take a week off or a trip (Fun app), or work fewer shifts.' },
};

export const habit = (s: GameState, h: Habit) => s.counters[`habit_${h}`] ?? 0;

/** What each action does to your habits. */
const ACTION_HABITS: Record<string, Partial<Record<Habit, number>>> = {
  eat_cheap: { junk: 3 },
  cook_home: { junk: -1 },
  go_out_bar: { drink: 5 },
  drink_at_home: { drink: 4 },
  smoke: { smoke: 4 },
  go_running: { fit: 5 },
  gym_session: { fit: 6 },
};

/** Called after every action. */
export function applyHabits(s: GameState, actionId: string): GameState {
  const deltas = ACTION_HABITS[actionId];
  const counters = { ...s.counters };
  if (deltas) {
    for (const [h, d] of Object.entries(deltas)) counters[`habit_${h}`] = Math.max(0, Math.min(100, (counters[`habit_${h}`] ?? 0) + d!));
  }
  if (actionId === 'work_shift') counters.shifts_week = (counters.shifts_week ?? 0) + 1;
  if (actionId === 'smoke') counters.smoked_day = s.day;
  if (actionId === 'go_running' || actionId === 'gym_session') counters.ran_day = s.day;
  return deltas || actionId === 'work_shift' ? { ...s, counters } : s;
}

/** Maximum health: age, minus conditions, plus fitness. */
export function maxHealthFor(s: GameState): number {
  const age = ageOn(s, s.day);
  const base = age < 45 ? 100 : Math.max(30, Math.round(100 - (age - 45) * 1.4));
  const mods = Object.entries(CONDITIONS).reduce((sum, [tag, c]) => sum + (s.tags.includes(tag) ? c.maxHealth : 0), 0);
  // Fitness can't push you past 100, but it does slow the decline of age.
  return Math.max(20, Math.min(100, base + mods));
}

const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'warning'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

const addTag = (s: GameState, tag: string) => (s.tags.includes(tag) ? s : { ...s, tags: [...s.tags, tag] });
const dropTag = (s: GameState, tag: string) => ({ ...s, tags: s.tags.filter((t) => t !== tag) });

/** Weeks a habit has stayed high, and the condition it turns into. */
const BUILDUP: { habit: Habit; min: number; weeks: number; tag: string; text: string }[] = [
  { habit: 'smoke', min: 40, weeks: 260, tag: 'cond_lungs', text: 'The doctor listens to your chest for a long time. "Your lungs are older than you are." Max health −15.' },
  { habit: 'drink', min: 45, weeks: 156, tag: 'cond_liver', text: 'Your blood test comes back bad. "Your liver is struggling." Max health −15.' },
  { habit: 'junk', min: 50, weeks: 104, tag: 'cond_overweight', text: 'Your jeans don\'t fit and the stairs feel steeper. You\'re overweight now. Max health −10.' },
  { habit: 'fit', min: 40, weeks: 16, tag: 'cond_fit', text: '💪 Months of exercise paid off: you\'re in great shape. Max health +10.' },
];

/** Midnight: cravings daily; habits, conditions and burnout weekly (Monday). */
export function processHealthAtMidnight(state: GameState): GameState {
  let s = state;

  // Cravings: a heavy smoker who didn't smoke yesterday is miserable.
  if (habit(s, 'smoke') >= 40 && s.day - (s.counters.smoked_day ?? -99) > 1 && !s.tags.includes('quitting')) {
    s = { ...s, needs: { ...s.needs, mood: Math.max(0, s.needs.mood - 6) } };
  }

  // The rest happens once a week, on Monday.
  if (weekday(s.day) !== 0) return s;

  const counters = { ...s.counters };
  for (const b of BUILDUP) {
    const key = `weeks_${b.habit}`;
    const high = habit(s, b.habit) >= b.min;
    counters[key] = high ? (counters[key] ?? 0) + 1 : Math.max(0, (counters[key] ?? 0) - (b.habit === 'fit' ? 2 : 0));
  }
  // Habits fade a little every week you don't feed them.
  for (const h of Object.keys(HABITS)) counters[`habit_${h}`] = Math.max(0, (counters[`habit_${h}`] ?? 0) - (h === 'fit' ? 6 : 3));
  // Burnout: three heavy weeks in a row (6+ shifts, or mood on the floor).
  const heavy = (counters.shifts_week ?? 0) >= 6 || ((counters.shifts_week ?? 0) >= 5 && s.needs.mood < 15);
  counters.heavy_weeks = heavy ? (counters.heavy_weeks ?? 0) + 1 : 0;
  const lightWeek = (counters.shifts_week ?? 0) <= 3;
  counters.shifts_week = 0;
  s = { ...s, counters };

  for (const b of BUILDUP) {
    if (!s.tags.includes(b.tag) && (counters[`weeks_${b.habit}`] ?? 0) >= b.weeks) s = log(addTag(s, b.tag), b.text, b.habit === 'fit' ? 'event' : 'warning');
  }
  // Fitness fades without exercise; overweight goes away with it.
  if (s.tags.includes('cond_fit') && (counters.weeks_fit ?? 0) === 0) s = log(dropTag(s, 'cond_fit'), 'You\'ve stopped exercising, and you can feel it. "In great shape" is gone.', 'event');
  if (s.tags.includes('cond_overweight') && (counters.weeks_fit ?? 0) >= 26) {
    // Start the junk-food count over, or you'd be "overweight" again next Monday.
    s = { ...s, counters: { ...s.counters, weeks_junk: 0 } };
    s = log(dropTag(s, 'cond_overweight'), '💪 Six months of exercise later, you\'re back to a healthy weight.', 'event');
  }
  if (!s.tags.includes('burnout') && (counters.heavy_weeks ?? 0) >= 3) {
    s = log(addTag(s, 'burnout'), '🔥 Burned out. You stare at your screen and feel nothing. Work suffers until you rest (a vacation, or a few light weeks).');
  } else if (s.tags.includes('burnout') && lightWeek && s.needs.mood > 40) {
    s = log(dropTag(s, 'burnout'), 'A quieter week. The fog lifts: you\'re not burned out anymore.', 'event');
  }
  if (s.tags.includes('quitting') && s.day - (s.counters.quit_day ?? 0) >= 30) {
    s = log(dropTag(s, 'quitting'), '🚭 A month without a cigarette. The cravings are mostly gone.', 'event');
  }
  return s;
}

// ---------- Actions ----------

export const HEALTH_ACTIONS: ActionDef[] = [
  {
    id: 'go_running',
    category: 'activities',
    icon: '🏃',
    label: 'Go for a run',
    hint: '1 hour · free · fitness, and a healthier you over time',
    unavailableReason: (s) => {
      if (s.needs.energy < 30) return 'Too tired to run (energy 30+).';
      if (s.hour < 5 || s.hour > 21) return 'Too dark to run safely (5:00–21:00).';
      return null;
    },
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { needs: { energy: -15, hygiene: -15, mood: 6, food: -5 }, addSkillXp: { fitness: 15 } },
      text: 'You run until your lungs burn, then a bit further.',
    }),
  },
  {
    id: 'gym_session',
    category: 'activities',
    icon: '🏋️',
    label: 'Gym session ($10)',
    hint: '2 hours · fitness faster than running · showers included',
    unavailableReason: (s) => {
      if (s.money < 10) return 'You need $10.';
      if (s.needs.energy < 30) return 'Too tired (energy 30+).';
      if (s.hour < 6 || s.hour > 21) return 'The gym is open 6:00–22:00.';
      return null;
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { money: -10, needs: { energy: -20, mood: 8, hygiene: 20 }, addSkillXp: { fitness: 30 } },
      text: 'Weights, a treadmill and a hot shower. You feel twice as alive.',
    }),
  },
  {
    id: 'smoke',
    category: 'care',
    icon: '🚬',
    label: 'Have a cigarette ($1)',
    hint: 'Calms you down · very easy to get hooked · bad for your lungs over the years',
    hidden: (s) => s.tags.includes('quitting'),
    unavailableReason: (s) => (s.money < 1 ? 'You need $1.' : null),
    resolve: (s) => ({
      hours: 0,
      mode: 'awake',
      effects: { money: -1, needs: { mood: habit(s, 'smoke') >= 40 ? 6 : 3 } },
      text: habit(s, 'smoke') >= 40 ? 'The craving finally stops. For now.' : 'A cigarette in the cold. It takes the edge off.',
    }),
  },
  {
    id: 'quit_smoking',
    category: 'care',
    icon: '🚭',
    label: 'Quit smoking ($40 patches)',
    hint: 'A month of nicotine patches · cravings stop hurting',
    hidden: (s) => habit(s, 'smoke') < 20 || s.tags.includes('quitting'),
    unavailableReason: (s) => (s.money < 40 ? 'You need $40.' : null),
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { money: -40, addTags: ['quitting'], markDay: ['quit_day'], counters: { habit_smoke: -100 } },
      text: 'You throw the last pack in the bin and stick on a patch. Day one.',
    }),
  },
  {
    id: 'drink_at_home',
    category: 'care',
    icon: '🍺',
    label: 'Have a few beers ($5)',
    hint: 'Evening · mood up · a habit that builds',
    unavailableReason: (s) => {
      if (s.hour < 17) return 'A bit early for that (17:00+).';
      if (s.money < 5) return 'You need $5.';
      return null;
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { money: -5, needs: { mood: 7, energy: -5 } },
      text: 'A few cold ones and something on TV.',
    }),
  },
  {
    // Rest that work respects: booked leave, so no missed shifts.
    id: 'take_vacation',
    category: 'activities',
    icon: '🏖️',
    label: 'Take a week off ($300)',
    hint: 'A week away · booked leave, no missed shifts · cures burnout · mood way up',
    unavailableReason: (s) => {
      if (s.money < 300) return 'You need $300.';
      if (s.day - (s.counters.vacation_day ?? -999) < 90) return 'You had time off recently. Every 3 months.';
      return null;
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { money: -300, removeTags: ['burnout'], markDay: ['vacation_day'], needs: { mood: 35, energy: 20, health: 10 } },
      text: 'You book a week off and a cheap cabin by the sea. No shifts for 7 days: sleep late, walk, forget your inbox.',
    }),
  },
];

/** Burned-out or injured you is worse at work (careers.ts uses this). */
export const onLeave = (s: GameState, day: number) =>
  day - (s.counters.vacation_day ?? -999) < 7 || day - (s.counters.injured_day ?? -999) < 10;
