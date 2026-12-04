// Names and family: who you are and who you come from.
//
// Every life gets a random first + last name (60 × 60 combinations) and a
// family: parents, maybe siblings and a grandparent. How close you are to
// them depends on your background and traits. Family is a safety net you
// can lean on (money, a bed, a job tip), but they get older, need things
// from you, and eventually die, sometimes leaving you something.

import { CAREERS } from './content';
import { Rng } from './rng';
import { weekday } from './calendar';
import type { GameState, Gender, LogEntry, Person, PersonRole } from './types';

export const FIRST_NAMES = [
  'Alex', 'Sam', 'Jordan', 'Casey', 'Riley', 'Jamie', 'Taylor', 'Drew', 'Morgan', 'Quinn', 'Avery', 'Rowan',
  'Mia', 'Noah', 'Lucas', 'Emma', 'Liam', 'Sara', 'Daniel', 'Fatima', 'Mateo', 'Chloe', 'Elijah', 'Aisha',
  'Jonas', 'Hannah', 'Yusuf', 'Grace', 'Mason', 'Lea', 'Kofi', 'Ruby', 'Hugo', 'Isla', 'Omar', 'Nora',
  'Tariq', 'Elena', 'Dev', 'Priya', 'Bram', 'Sanne', 'Kai', 'Leila', 'Owen', 'Zara', 'Ivan', 'Maria',
  'Tom', 'Julia', 'Ben', 'Amira', 'Finn', 'Lotte', 'Malik', 'Ines', 'Victor', 'Anouk', 'Jay', 'Rosa',
];
// Which first names read as which gender (the first row are unisex names).
const WOMEN_NAMES = ['Mia', 'Emma', 'Sara', 'Fatima', 'Chloe', 'Aisha', 'Hannah', 'Grace', 'Lea', 'Ruby', 'Isla', 'Nora', 'Elena', 'Priya', 'Sanne', 'Leila', 'Zara', 'Maria', 'Julia', 'Amira', 'Lotte', 'Ines', 'Anouk', 'Rosa'];
const UNISEX_NAMES = FIRST_NAMES.slice(0, 12);

/** A person's gender: stored for newer people, otherwise read from the name.
 *  Unisex names get a stable mix from their id. */
export function genderOf(p: Person): Gender {
  if (p.gender) return p.gender;
  const first = firstNameOf(p.name);
  if (UNISEX_NAMES.includes(first)) return (['woman', 'man', 'nonbinary'] as const)[p.id % 7 === 0 ? 2 : p.id % 2];
  return WOMEN_NAMES.includes(first) ? 'woman' : 'man';
}

export const GENDER_ICON: Record<Gender, string> = { woman: '♀️', man: '♂️', nonbinary: '⚧️' };

/** A free first name for someone of this gender (unisex names fit anyone). */
export function firstNameFor(s: GameState, rng: Rng, gender: Gender): string {
  const taken = new Set([firstNameOf(s.name), ...s.people.map((p) => firstNameOf(p.name))]);
  const fits = (n: string) =>
    gender === 'nonbinary' ? UNISEX_NAMES.includes(n) : UNISEX_NAMES.includes(n) || WOMEN_NAMES.includes(n) === (gender === 'woman');
  const pool = FIRST_NAMES.filter((n) => fits(n) && !taken.has(n));
  const list = pool.length ? pool : FIRST_NAMES.filter(fits);
  return list[rng.int(0, list.length - 1)];
}

export const LAST_NAMES = [
  'Morgan', 'Rivera', 'Blake', 'Novak', 'Quinn', 'Cole', 'Reed', 'Harper', 'de Vries', 'Jansen', 'Okafor', 'Kowalski',
  'Nguyen', 'Haddad', 'Silva', 'Brennan', 'Yilmaz', 'Bakker', 'Mensah', 'Fischer', 'Romano', 'Patel', 'Lindqvist', 'Moreau',
  'Duarte', 'Visser', 'Abbott', 'Castillo', 'Hughes', 'Kaya', 'Osei', 'Petrov', 'Walsh', 'Sato', 'Hendriks', 'Bauer',
  'Ortega', 'Mulder', 'Grant', 'El Amrani', 'Sullivan', 'Kim', 'Dijkstra', 'Ferreira', 'Shaw', 'Adeyemi', 'Lund', 'Costa',
  'Meijer', 'Wright', 'Rossi', 'Bos', 'Carter', 'Hassan', 'Vos', 'Doyle', 'Smit', 'Ellis', 'Ward', 'Bianchi',
];

export const FAMILY_ROLES: PersonRole[] = ['parent', 'sibling', 'grandparent'];
export const isFamily = (p: Person) => FAMILY_ROLES.includes(p.role);

export const surnameOf = (fullName: string) => fullName.split(' ').slice(1).join(' ') || fullName;
export const firstNameOf = (fullName: string) => fullName.split(' ')[0];

export function randomFullName(rng: Rng): string {
  return `${FIRST_NAMES[rng.int(0, FIRST_NAMES.length - 1)]} ${LAST_NAMES[rng.int(0, LAST_NAMES.length - 1)]}`;
}

/** A first name nobody in your life already has. */
export function freshFirstName(s: GameState, rng: Rng): string {
  const taken = new Set([firstNameOf(s.name), ...s.people.map((p) => firstNameOf(p.name))]);
  const free = FIRST_NAMES.filter((n) => !taken.has(n));
  const pool = free.length ? free : FIRST_NAMES;
  return pool[rng.int(0, pool.length - 1)];
}

/** Something people do for a living. Career ids double as job-tip sources. */
const OTHER_JOBS = ['retired', 'unemployed', 'nurse', 'teacher', 'bus driver', 'plumber', 'accountant', 'shop owner'];
export function rollOccupation(rng: Rng, age: number): string {
  if (age >= 67) return 'retired';
  if (rng.chance(0.55)) return CAREERS[rng.int(0, CAREERS.length - 1)].id;
  return OTHER_JOBS[rng.int(1, OTHER_JOBS.length - 1)];
}

/** "warehouse" → "works at Dock Street Logistics"; free text stays as is. */
export function occupationLabel(occupation: string | undefined): string | null {
  if (!occupation) return null;
  const career = CAREERS.find((c) => c.id === occupation);
  if (career) return `works at ${career.employer}`;
  return occupation === 'retired' || occupation === 'unemployed' ? occupation : `${occupation}`;
}

interface Relative {
  role: PersonRole;
  age: number;
  closeness: number;
  metAt: string;
}

/** The family you start with. Kicked out means your parents aren't warm,
 *  but someone usually still cares: a sibling, a grandparent. */
function familyPlan(s: GameState, rng: Rng, age: number): Relative[] {
  const estranged = s.tags.includes('trait_estranged');
  // Foster kids have no parents to call, maybe a foster sibling.
  if (s.backgroundId === 'foster_kid') {
    return rng.chance(0.6) ? [{ role: 'sibling', age: Math.max(16, age + rng.int(-4, 4)), closeness: rng.int(40, 70), metAt: 'foster care' }] : [];
  }
  const big = s.tags.includes('trait_big_family');
  const warm = big ? 15 : 0;
  const plan: Relative[] = [];

  // Parents: one may be out of the picture.
  const parents = rng.chance(0.25) ? 1 : 2;
  for (let i = 0; i < parents; i++) {
    plan.push({
      role: 'parent',
      age: age + rng.int(22, 36),
      // The one who locked the door, and the one who didn't stop them.
      closeness: estranged ? 0 : i === 0 ? rng.int(5, 25) + warm : rng.int(15, 45) + warm,
      metAt: 'home',
    });
  }
  const siblings = big ? rng.int(2, 4) : rng.int(0, 2);
  for (let i = 0; i < siblings; i++) {
    plan.push({ role: 'sibling', age: Math.max(14, age + rng.int(-8, 8)), closeness: rng.int(25, 65) + warm, metAt: 'home' });
  }
  if (rng.chance(big ? 0.8 : 0.5)) {
    plan.push({ role: 'grandparent', age: age + rng.int(45, 62), closeness: estranged ? rng.int(10, 30) : rng.int(45, 80), metAt: 'home' });
  }
  return plan;
}

/** Adds a starting family to a fresh life. */
export function addStartingFamily(state: GameState, rng: Rng, age: number): GameState {
  const surname = surnameOf(state.name);
  let s = state;
  for (const r of familyPlan(state, rng, age)) {
    const id = (s.counters.next_person ?? 0) + 1;
    // Grandparents on the other side of the family may have another surname.
    const otherSide = (r.role === 'grandparent' && rng.chance(0.5)) || r.metAt === 'foster care';
    const last = otherSide ? LAST_NAMES[rng.int(0, LAST_NAMES.length - 1)] : surname;
    const person: Person = {
      id,
      name: `${freshFirstName(s, rng)} ${last}`,
      bornDay: s.day - r.age * 365 - rng.int(0, 364),
      role: r.role,
      closeness: Math.min(100, r.closeness),
      lastSeenDay: s.day - 7, // you haven't talked since you left: you can call today
      livesWithYou: false,
      weeklyIncome: 0,
      metAt: r.metAt,
      occupation: rollOccupation(rng, r.age),
    };
    s = { ...s, people: [...s.people, person], counters: { ...s.counters, next_person: id } };
  }
  return s;
}

const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'event'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

/** Yearly odds an older relative dies, by age. */
function deathOddsPerDay(age: number): number {
  const yearly = age < 60 ? 0.003 : age < 70 ? 0.015 : age < 80 ? 0.05 : age < 90 ? 0.14 : 0.3;
  return yearly / 365;
}

/** Midnight: relatives age and, one day, pass away. Close ones may leave
 *  you something; it's never a sure thing. */
export function processFamilyAtMidnight(state: GameState): GameState {
  let s = state;
  // Good schools: in Parkside (or your own house) kids learn a bit every week.
  if (weekday(s.day) === 0 && (s.tags.includes('hood_nice') || s.tags.includes('owns_house'))) {
    s = {
      ...s,
      people: s.people.map((p) => {
        const age = Math.floor((s.day - p.bornDay) / 365);
        return p.role === 'child' && age >= 5 && age <= 17
          ? { ...p, upbringing: { ...(p.upbringing ?? {}), reading: (p.upbringing?.reading ?? 0) + 1 } }
          : p;
      }),
    };
  }
  for (const p of s.people.filter((x) => x.role === 'parent' || x.role === 'grandparent')) {
    const age = Math.floor((s.day - p.bornDay) / 365);
    const rng = new Rng((s.day * 7919) ^ (p.id * 104729));
    if (!rng.chance(deathOddsPerDay(age))) continue;
    s = { ...s, people: s.people.filter((x) => x.id !== p.id) };
    const who = p.role === 'parent' ? 'your parent' : 'your grandparent';
    let text = `🕯️ ${p.name}, ${who}, has died at ${age}.`;
    // An inheritance only if you stayed close, and only some of the time.
    if (p.closeness >= 40 && rng.chance(0.6)) {
      const amount = p.role === 'grandparent' ? rng.int(5, 40) * 100 : rng.int(10, 120) * 100;
      s = { ...s, money: s.money + amount };
      text += ` They left you $${amount.toLocaleString()}.`;
    } else if (p.closeness < 20) {
      text += ' You hear about it a week later. The will doesn\'t mention you.';
    }
    s = { ...s, needs: { ...s.needs, mood: Math.max(0, s.needs.mood - (p.closeness >= 40 ? 25 : 8)) } };
    s = log(s, text, p.closeness >= 40 ? 'warning' : 'event');
  }
  return s;
}
