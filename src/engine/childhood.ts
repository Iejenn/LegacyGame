// Playable childhood: the years before 18, one tap per year.
//
// The adult you'll play is already set up (an heir, or a new life about to be
// kicked out at 18). `state.childhood` is an overlay on top of it: every year
// you pick a focus and answer one moment from that age, and the results
// (skills, family closeness, traits, a diploma, a record, a best friend) are
// written straight onto that future adult. At 18 the overlay goes away and
// the normal game starts.

import { addPerson } from './people';
import { freshFirstName } from './family';
import { Rng } from './rng';
import { START_MONEY } from './newGame';
import type { GameState } from './types';

export interface ChildhoodState {
  age: number;
  /** How the years were spent, for the summary and the gifts at 18. */
  focus: Record<string, number>;
  /** One line per year, shown as the childhood story. */
  story: string[];
  /** The moment waiting for an answer this year, if any. */
  moment?: string;
  /** A brand-new life (not an heir): pocket money becomes your start money. */
  fresh?: boolean;
}

export interface Focus {
  id: string;
  icon: string;
  label: string;
  minAge: number;
  skills: Record<string, number>;
  text: string;
}

export const FOCUSES: Focus[] = [
  { id: 'play', icon: '🧸', label: 'Play', minAge: 0, skills: { people: 20 }, text: 'A year of games, scraped knees and imaginary friends.' },
  { id: 'study', icon: '📚', label: 'Study hard', minAge: 5, skills: { writing: 25, tech: 15, discipline: 25 }, text: 'Homework first, always. Your report cards glow.' },
  { id: 'sport', icon: '⚽', label: 'Sports', minAge: 5, skills: { fitness: 45, discipline: 10 }, text: 'Practice three times a week and matches on Saturday.' },
  { id: 'music', icon: '🎸', label: 'Music', minAge: 6, skills: { guitar: 40, singing: 15 }, text: 'Lessons, practice, and one very loud school concert.' },
  { id: 'friends', icon: '🫶', label: 'Friends', minAge: 4, skills: { people: 40 }, text: 'Sleepovers, group chats and a gang you\'d do anything for.' },
  { id: 'trouble', icon: '😈', label: 'Trouble', minAge: 10, skills: { stealth: 35 }, text: 'Shoplifting sweets, sneaking out, climbing where you shouldn\'t.' },
];

export interface Moment {
  id: string;
  ages: [number, number];
  text: string;
  options: { label: string; text: string; effect: (s: GameState) => GameState }[];
}

const skill = (s: GameState, k: string, xp: number): GameState => ({ ...s, skills: { ...s.skills, [k]: (s.skills[k] ?? 0) + xp } });
const family = (s: GameState, delta: number): GameState => ({
  ...s,
  people: s.people.map((p) => (p.role === 'parent' || p.role === 'grandparent' || p.role === 'sibling' ? { ...p, closeness: Math.max(0, Math.min(100, p.closeness + delta)) } : p)),
});
const tag = (s: GameState, t: string): GameState => (s.tags.includes(t) ? s : { ...s, tags: [...s.tags, t] });
const money = (s: GameState, d: number): GameState => ({ ...s, money: Math.max(0, s.money + d) });

export const MOMENTS: Moment[] = [
  { id: 'first_word', ages: [0, 1], text: 'Your first word.', options: [
    { label: '"Mama"', text: 'Everyone cries a little.', effect: (s) => family(s, 4) },
    { label: '"No!"', text: 'It becomes your favourite word for years.', effect: (s) => skill(s, 'discipline', -10) },
  ] },
  { id: 'toddler', ages: [2, 3], text: 'You find a permanent marker and a white wall.', options: [
    { label: 'Draw a masterpiece', text: 'Your parents scream, then secretly take a photo.', effect: (s) => skill(s, 'painting', 40) },
    { label: 'Put the cap back on', text: 'A remarkably sensible toddler.', effect: (s) => skill(s, 'discipline', 15) },
  ] },
  { id: 'first_day', ages: [4, 5], text: 'Your first day of school. A kid in a dinosaur shirt sits next to you.', options: [
    { label: 'Say hi', text: 'Best friends by lunchtime.', effect: (s) => addPerson(s, { name: freshFirstName(s, new Rng(s.day + 5)), role: 'friend', closeness: 55, metAt: 'primary school', age: 18 }) },
    { label: 'Cry for your parents', text: 'You survive. Barely.', effect: (s) => family(s, 3) },
  ] },
  { id: 'bully', ages: [7, 10], text: 'An older kid takes your lunch money every day.', options: [
    { label: 'Tell a teacher', text: 'It stops. Some kids call you a snitch.', effect: (s) => skill(s, 'discipline', 15) },
    { label: 'Fight back', text: 'You get a black eye and a reputation.', effect: (s) => skill(s, 'fitness', 25) },
    { label: 'Pay up', text: 'You learn something about the world.', effect: (s) => skill(s, 'people', 10) },
  ] },
  { id: 'talent_show', ages: [8, 12], text: 'The school talent show. Sign up?', options: [
    { label: 'Sing', text: 'Your voice cracks, the crowd cheers anyway.', effect: (s) => skill(s, 'singing', 40) },
    { label: 'Tell jokes', text: 'One joke lands. One is enough.', effect: (s) => skill(s, 'people', 30) },
    { label: 'Watch from the back', text: 'Next year, maybe.', effect: (s) => s },
  ] },
  { id: 'caught', ages: [11, 14], text: 'You and a friend get caught stealing from the corner shop.', options: [
    { label: 'Own up', text: 'Grounded for a month. The shop owner respects it.', effect: (s) => family(s, 4) },
    { label: 'Blame your friend', text: 'It works. The friendship doesn\'t survive.', effect: (s) => skill(s, 'stealth', 20) },
  ] },
  { id: 'crush', ages: [12, 15], text: 'You have a huge crush on someone in your class.', options: [
    { label: 'Write them a note', text: 'They write back: "Maybe." You frame it.', effect: (s) => skill(s, 'people', 25) },
    { label: 'Admire from afar', text: 'Years of poetry nobody will ever read.', effect: (s) => skill(s, 'writing', 30) },
  ] },
  { id: 'divorce', ages: [6, 15], text: 'Your parents are fighting every night. Through the wall you hear everything.', options: [
    { label: 'Try to keep the peace', text: 'You grow up a little too fast.', effect: (s) => skill(family(s, 5), 'discipline', 20) },
    { label: 'Stay out of the house', text: 'You find other places to be.', effect: (s) => skill(family(s, -10), 'stealth', 15) },
  ] },
  { id: 'job_16', ages: [15, 16], text: 'The café down the street needs a weekend helper.', options: [
    { label: 'Take the job', text: 'You save every cent. $300 by your birthday.', effect: (s) => skill(money(s, 300), 'cooking', 40) },
    { label: 'Enjoy your weekends', text: 'You only get to be sixteen once.', effect: (s) => family(s, 3) },
  ] },
  { id: 'driving', ages: [16, 17], text: 'Driving lessons cost money, but your uncle offers to teach you.', options: [
    { label: 'Learn and take the test', text: 'You pass on the second try.', effect: (s) => tag({ ...s, inventory: s.inventory.includes('driving_license') ? s.inventory : [...s.inventory, 'driving_license'] }, 'has_driving_license') },
    { label: 'Maybe later', text: 'The bus is fine. The bus is always fine.', effect: (s) => s },
  ] },
  { id: 'party', ages: [15, 17], text: 'Big party at a house whose parents are away. Everyone is going.', options: [
    { label: 'Go', text: 'Best night of the year, until the police arrive.', effect: (s) => skill(s, 'people', 30) },
    { label: 'Stay home and study', text: 'You hear about it for weeks.', effect: (s) => skill(s, 'discipline', 20) },
  ] },
];

export const fromBirthAvailable = (s: GameState) => !s.childhood;

/** Begin the childhood overlay at a given age. */
export function startChildhood(s: GameState, age: number): GameState {
  // A new life played from birth starts with nothing: what you leave home
  // with is what you saved as a kid. Heirs keep their inheritance.
  const fresh = s.generation === 1 && s.backgroundId !== 'heir';
  return { ...s, money: fresh ? 0 : s.money, childhood: { age, focus: {}, story: [], fresh } };
}

const momentFor = (age: number, seed: number) => {
  const options = MOMENTS.filter((m) => age >= m.ages[0] && age <= m.ages[1]);
  if (options.length === 0) return undefined;
  return options[Math.abs(seed) % options.length];
};

/** Live a year with this focus. Returns the state, maybe with a moment to answer. */
export function liveYear(s: GameState, focusId: string): GameState {
  const c = s.childhood;
  if (!c || c.moment) return s;
  const focus = FOCUSES.find((f) => f.id === focusId && c.age >= f.minAge) ?? FOCUSES[0];
  let out = s;
  for (const [k, xp] of Object.entries(focus.skills)) out = skill(out, k, xp);
  // Trouble can catch up with you.
  if (focus.id === 'trouble' && new Rng(s.day * 31 + c.age).chance(0.2)) {
    out = tag(family(out, -10), 'has_record');
  }
  const seen = new Set(c.story.map((line) => line.split('|')[0]));
  const m = momentFor(c.age, s.day + c.age * 7);
  const moment = m && !seen.has(m.id) ? m.id : undefined;
  const nextFocus = { ...c.focus, [focus.id]: (c.focus[focus.id] ?? 0) + 1 };
  return {
    ...out,
    childhood: { ...c, focus: nextFocus, story: [...c.story, `${focus.id}|Age ${c.age}: ${focus.text}`], moment },
  };
}

/** Answer this year's moment, then the year is done. */
export function answerMoment(s: GameState, index: number): GameState {
  const c = s.childhood;
  const m = c?.moment ? MOMENTS.find((x) => x.id === c.moment) : undefined;
  if (!c || !m) return s;
  const option = m.options[index] ?? m.options[0];
  const out = option.effect(s);
  return { ...out, childhood: { ...c, moment: undefined, story: [...c.story, `${m.id}|   ${m.text} ${option.label}: ${option.text}`] } };
}

/** Next birthday. At 18 the childhood ends and real life begins. */
export function nextYear(s: GameState): GameState {
  const c = s.childhood;
  if (!c || c.moment) return s;
  // Childhood ends at the age this life starts (18 for an heir, 18–26 for a new life).
  // Pocket money from age 6: what you don't spend, you keep.
  const pocket = c.age >= 6 ? 15 : 0;
  if (c.age + 1 < s.startAge) return { ...s, money: s.money + pocket, childhood: { ...c, age: c.age + 1 } };
  return finishChildhood(s);
}

/** End the childhood. Skipping it gives a new life the normal $250 start. */
export function finishChildhood(s: GameState, skipped = false): GameState {
  const c = s.childhood;
  if (!c) return s;
  let out: GameState = { ...s, childhood: undefined };
  if (c.fresh && skipped) out = { ...out, money: START_MONEY };
  // Rags to riches: whatever you saved, you leave home with nothing.
  if (s.challenge === 'broke') out = { ...out, money: 0 };
  const most = Object.entries(c.focus).sort((a, b) => b[1] - a[1])[0];
  // Years of studying hard get you through high school.
  if ((c.focus.study ?? 0) >= 6) out = tag(out, 'has_diploma');
  const lines = [
    ...(c.fresh ? [`At ${s.startAge} you're out the door with $${out.money}: everything you saved growing up.`] : []),
    most ? `Looking back, your childhood was mostly ${FOCUSES.find((f) => f.id === most[0])?.label.toLowerCase()}.` : 'Your childhood went by in a blur.',
    ...((c.focus.study ?? 0) >= 6 ? ['All that studying paid off: you have your high school diploma. 🎓'] : []),
  ];
  // The intro said "You have $250"; make it match what you actually have.
  const log = out.log.map((e) => (e.text.startsWith('You have $') ? { ...e, text: e.text.replace(/\$\d[\d,]*/, `$${out.money}`) } : e));
  return { ...out, log: [...log, ...lines.map((text) => ({ day: out.day, hour: out.hour, text, kind: 'event' as const }))] };
}
