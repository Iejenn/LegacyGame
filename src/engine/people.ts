// People: friends, dating, partners, marriage, children.
//
// Everyone has a closeness score (0–100). Spending time raises it; neglect
// lowers it every week. Friends drift away, partners leave. A partner who
// moves in (needs an apartment or house) brings in money; children cost
// money every week until they're 18 — and they're who you leave your
// legacy to.
//
// Interactions are not regular actions (they target a person), so they run
// through interact(state, personId, kind), a pure function like tick().

import { addNeeds, passHours } from './needs';
import { firstNameFor, freshFirstName, isFamily, rollOccupation } from './family';
import { getCareer } from './content';
import { carBonus } from './wealth';
import { hasIncome } from './money';
import { Rng } from './rng';
import { addMessage, markRead } from './wazzapp';
import type { ActionDef } from './actions';
import type { Personality } from './types';
import type { Bill, Effects, GameState, Gender, LogEntry, Person, PersonRole } from './types';


const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'event'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

/** One evening of quality time with a child, of a certain kind. */
function parenting(
  kind: InteractionKind,
  label: string,
  key: 'reading' | 'sport' | 'music',
  ages: [number, number],
  cost: number,
  hours: number,
  text: (name: string) => string,
): Interaction {
  return {
    kind,
    label: () => (cost ? `${label} ($${cost})` : label),
    applies: (s, p) => p.role === 'child' && personAge(s, p) >= ages[0] && personAge(s, p) <= ages[1],
    blocker: (s, p) => {
      if (p.lastSeenDay === s.day) return 'You already spent time together today.';
      if (s.money < cost) return `You need $${cost}.`;
      return null;
    },
    run: (s, p) => {
      const u = { ...(p.upbringing ?? {}) };
      u[key] = (u[key] ?? 0) + 1;
      const st = update(s, p.id, { upbringing: u, closeness: closer(p, 3), lastSeenDay: s.day });
      return {
        s: passHours({ ...st, money: st.money - cost, needs: addNeeds(st.needs, { mood: 5 }) }, hours, 'awake'),
        text: text(p.name),
      };
    },
  };
}

const LOAN_AMOUNT = 300;
const ADOPTION_FEE = 2500;
// Apartment rent is monthly; a roommate pays half of the weekly equivalent.
const APT_RENT_WEEKLY = (1100 * 12) / 52;

export const personAge = (s: GameState, p: Person) => Math.max(0, Math.floor((s.day - p.bornDay) / 365));
const isRomantic = (p: Person) => p.role === 'dating' || p.role === 'partner' || p.role === 'spouse';
export const partnerOf = (s: GameState) => s.people.find((p) => p.role === 'partner' || p.role === 'spouse');

/** Adds a person. Used by Effects.addPerson and by meeting actions. */
export const PERSONALITIES: Record<Personality, { name: string; what: string }> = {
  loyal: { name: 'Loyal', what: 'stays close even when you\'re busy' },
  generous: { name: 'Generous', what: 'more likely to help, and gives more' },
  jealous: { name: 'Jealous', what: 'hates it when you go out without them' },
  unreliable: { name: 'Unreliable', what: 'cancels plans, forgets favours' },
  ambitious: { name: 'Ambitious', what: 'well connected: job tips come sooner' },
  funny: { name: 'Funny', what: 'time together lifts your mood more' },
};

/** Everyone gets a character, spread evenly and the same on replay. */
/** Good looks open doors in dating: −10% to +15%. */
/** Looks, plus a nice car (wealth.ts): both help when meeting people. */
export const looksBonus = (s: GameState) => ((s.counters.looks ?? 50) - 50) / 270 + carBonus(s);

export function rollPersonality(seed: number): Personality {
  const all = Object.keys(PERSONALITIES) as Personality[];
  return all[Math.abs(Math.imul(seed, 2654435761) >>> 0) % all.length];
}

export function addPerson(s: GameState, spec: NonNullable<Effects['addPerson']>): GameState {
  if (s.people.some((p) => p.name === spec.name && p.role !== 'child')) return s; // already know them
  const id = (s.counters.next_person ?? 0) + 1;
  const age = spec.age ?? 18 + ((id * 7) % 15);
  // Deterministic spread of incomes, so replays stay identical.
  const incomeRoll = ((id * 37) % 100) / 100;
  const person: Person = {
    id,
    name: spec.name,
    bornDay: s.day - age * 365 - (id * 37) % 365,
    role: spec.role,
    closeness: spec.closeness,
    lastSeenDay: s.day,
    livesWithYou: spec.livesWithYou ?? false,
    // Most adults you meet have some income they'd share if you lived together.
    weeklyIncome: spec.weeklyIncome ?? (spec.role === 'child' ? 0 : incomeRoll < 0.3 ? 0 : Math.round(150 + incomeRoll * 450)),
    metAt: spec.metAt,
    // What they do: friends with a job can tip you off about openings there.
    occupation: spec.role === 'child' ? undefined : rollOccupation(new Rng(id * 2654435761 + s.day), age),
    personality: rollPersonality(id + s.day),
    ...(spec.gender ? { gender: spec.gender } : {}),
  };
  return { ...s, people: [...s.people, person], counters: { ...s.counters, next_person: id } };
}

/** A random new first name nobody in your life has. */
const newName = (s: GameState, rng: Rng): string => freshFirstName(s, rng);

// ---------- Meeting people (regular actions) ----------

export const MEET_ACTIONS: ActionDef[] = [
  {
    // Halves the apartment rent, at the cost of sharing your space.
    id: 'find_roommate',
    category: 'home',
    icon: '🛋️',
    label: 'Find a roommate',
    hint: 'They pay half the rent · less privacy · moves out if you never get along',
    hidden: (s) =>
      !s.tags.includes('has_apartment') ||
      s.people.some((p) => p.role === 'roommate' || ((p.role === 'partner' || p.role === 'spouse') && p.livesWithYou)),
    unavailableReason: (s) => (s.hour < 9 || s.hour > 21 ? 'Viewings are between 9:00 and 21:00.' : null),
    resolve: (s, rng) => {
      const name = newName(s, rng);
      const share = Math.round(APT_RENT_WEEKLY / 2);
      return {
        hours: 2,
        mode: 'awake',
        effects: { addPerson: { name, role: 'roommate', closeness: 40, metAt: 'a flat-share ad', livesWithYou: true, weeklyIncome: share } },
        text: `${name} moves into the spare room. They'll pay $${share} a week, and they label their food. (People tab)`,
      };
    },
  },
  {
    id: 'adopt_child',
    category: 'people',
    icon: '🧸',
    label: `Adopt a child ($${ADOPTION_FEE.toLocaleString()})`,
    hint: 'Months of paperwork · needs space, a job, a clean record, age 25+',
    hidden: (s) => !s.tags.includes('has_space'),
    unavailableReason: (s) => {
      if (!s.job) return 'The agency needs proof of steady income.';
      if (s.tags.includes('has_record')) return 'A criminal record rules you out.';
      if (Math.floor((s.day - s.startDay) / 365) + s.startAge < 25) return 'You need to be 25 or older.';
      if (s.people.filter((p) => p.role === 'child' && p.livesWithYou).length >= 3) return 'Your home is full.';
      if (s.money < ADOPTION_FEE) return `You need $${ADOPTION_FEE.toLocaleString()} for the fees.`;
      return null;
    },
    resolve: (_s, rng) => {
      const age = rng.int(1, 9);
      return {
        hours: 4,
        mode: 'awake',
        effects: { money: -ADOPTION_FEE, addChild: { age, metAt: 'adoption' }, needs: { mood: 25 } },
        text: `After months of forms and home visits, a social worker brings a ${age}-year-old to your door with one small suitcase. (People tab)`,
      };
    },
  },
  {
    id: 'go_out_bar',
    category: 'people',
    icon: '🍸',
    label: 'Go out for drinks ($15)',
    hint: '3 hours · evenings · mood +8 · you might meet someone',
    unavailableReason: (s) => {
      if (s.hour < 19 || s.hour > 23) return 'Bars get going from 19:00.';
      if (s.money < 15) return 'You need $15.';
      if (s.needs.hygiene < 35) return 'The bouncer shakes his head (hygiene 35+).';
      return null;
    },
    resolve: (s, rng) => {
      const met = rng.chance(0.45 + looksBonus(s));
      const name = newName(s, rng);
      return {
        hours: 3,
        mode: 'awake',
        effects: {
          money: -15,
          needs: { mood: 8, energy: -5 },
          addSkillXp: { people: 12 }, // talking to strangers trains Social
          markDay: ['bar_day'],
          ...(met ? { addPerson: { name, role: 'friend' as PersonRole, closeness: 20, metAt: 'a bar' } } : {}),
        },
        text: met
          ? `You end up talking to ${name} until closing time. You swap numbers. (People tab)`
          : 'You nurse a beer and watch the room. Nice to be out, at least.',
      };
    },
  },
  // Swipe for women, men or everyone: three cards behind one "Dating app" button (ui/groups.ts).
  ...([
    ['dating_app_women', 'Women', 'woman'],
    ['dating_app_men', 'Men', 'man'],
    ['dating_app', 'Everyone', null],
  ] as const).map(([id, who, gender]): ActionDef => ({
    id,
    category: 'people',
    icon: '💘',
    label: `Swipe: ${who}`,
    hint: '1 hour · needs a phone · a match starts closer than a stranger',
    unavailableReason: (s) => {
      if (!s.tags.includes('has_phone')) return 'You need a phone.';
      if ((s.counters.app_day ?? 0) === s.day) return "You've swiped enough for today.";
      return null;
    },
    resolve: (s, rng) => {
      // Being housed and employed makes your profile a lot more appealing.
      const chance = 0.2 + (s.tags.includes('has_address') ? 0.15 : 0) + (hasIncome(s) ? 0.1 : 0) + looksBonus(s);
      const match = rng.chance(chance);
      const theirs: Gender = gender ?? (rng.chance(0.08) ? 'nonbinary' : rng.chance(0.5) ? 'woman' : 'man');
      const name = firstNameFor(s, rng, theirs);
      return {
        hours: 1,
        mode: 'awake',
        effects: {
          counters: { app_day: s.day - (s.counters.app_day ?? 0) },
          needs: { mood: match ? 6 : -2 },
          addSkillXp: { people: 5 },
          ...(match ? { addPerson: { name, role: 'friend' as PersonRole, closeness: 35, metAt: 'a dating app', gender: theirs } } : {}),
        },
        text: match ? `It's a match: ${name}. You've been messaging for an hour. (People tab)` : 'Nobody swipes back. Their loss.',
      };
    },
  })),
  {
    id: 'coworker_drinks',
    category: 'people',
    icon: '🍻',
    label: 'Drinks with coworkers ($10)',
    hint: '2 hours · after work · make a friend at the job',
    hidden: (s) => !s.job,
    unavailableReason: (s) => {
      if (s.job?.lastShiftDay !== s.day) return 'Only after a shift.';
      if (s.money < 10) return 'You need $10.';
      return null;
    },
    resolve: (s, rng) => {
      const name = newName(s, rng);
      const met = rng.chance(0.5);
      return {
        hours: 2,
        mode: 'awake',
        effects: {
          money: -10,
          needs: { mood: 6 },
          addSkillXp: { people: 10 },
          performanceDelta: 1,
          ...(met ? { addPerson: { name, role: 'friend' as PersonRole, closeness: 30, metAt: 'work' } } : {}),
        },
        text: met ? `You and ${name} from work close out the bar complaining about the boss.` : 'A quiet round with the team. Good for morale.',
      };
    },
  },
];

// ---------- Interactions with a specific person ----------

export type InteractionKind =
  | 'hang_out'
  | 'ask_out'
  | 'commit'
  | 'move_in'
  | 'propose'
  | 'baby'
  | 'break_up'
  | 'reconnect'
  // Family and network
  | 'call'
  | 'ask_money'
  | 'stay_over'
  | 'job_tip'
  | 'ask_loan'
  | 'ask_leave'
  // Parenting: quality time shapes who your heir becomes.
  | 'read_together'
  | 'play_sport'
  | 'music_lessons';

interface Interaction {
  kind: InteractionKind;
  label: (p: Person) => string;
  /** Show the button at all for this person? */
  applies: (s: GameState, p: Person) => boolean;
  /** null = available, otherwise why not. */
  blocker: (s: GameState, p: Person) => string | null;
  run: (s: GameState, p: Person, rng: Rng) => { s: GameState; text: string };
}

const update = (s: GameState, id: number, change: Partial<Person>): GameState => ({
  ...s,
  people: s.people.map((p) => (p.id === id ? { ...p, ...change } : p)),
});

const closer = (p: Person, by: number) => Math.min(100, Math.max(0, p.closeness + by));
const RING_PRICE = 800;

export const INTERACTIONS: Interaction[] = [
  {
    kind: 'hang_out',
    label: (p) => (p.role === 'child' ? 'Spend time together' : isFamily(p) ? 'Visit ($10)' : 'Hang out ($10)'),
    applies: (_s, p) => p.role !== 'ex',
    blocker: (s, p) => {
      if (p.lastSeenDay === s.day && p.role !== 'child' && !p.livesWithYou) return 'Already saw them today.';
      if (p.role !== 'child' && s.money < 10) return 'You need $10.';
      return null;
    },
    run: (s, p, rng) => {
      // Diminishing: the closer you are, the slower it grows.
      const gain = Math.max(2, Math.round(10 * (1 - p.closeness / 130)));
      // Unreliable people bail sometimes; you still pay for your coffee.
      if (p.personality === 'unreliable' && rng.chance(0.3)) {
        return { s: { ...update(s, p.id, { lastSeenDay: s.day }), money: s.money - 10 }, text: `${p.name} cancels twenty minutes after you were supposed to meet. Again.` };
      }
      // Time with a child counts as warmth in their upbringing.
      const upbringing = p.role === 'child' ? { ...(p.upbringing ?? {}), warmth: (p.upbringing?.warmth ?? 0) + 1 } : p.upbringing;
      let st = update(s, p.id, { closeness: closer(p, gain), lastSeenDay: s.day, upbringing });
      const food = p.role === 'grandparent' ? 30 : 0; // nobody leaves grandma's hungry
      st = { ...st, money: st.money - (p.role === 'child' ? 0 : 10), needs: addNeeds(st.needs, { mood: p.personality === 'funny' ? 14 : 8, food }) };
      const lines: Record<PersonRole, string> = {
        friend: `You and ${p.name} grab food and talk for hours.`,
        dating: `A long evening with ${p.name}. You forget to check the time.`,
        partner: `You and ${p.name} cook dinner together and argue about music.`,
        spouse: `A quiet evening with ${p.name}. It's the best part of the week.`,
        child: `You and ${p.name} spend the afternoon at the park.`,
        ex: '',
        parent: `You visit ${p.name}. Coffee, small talk, and one real moment at the door.`,
        sibling: `You and ${p.name} end up laughing about things only the two of you remember.`,
        grandparent: `${p.name} makes far too much food and sends you home with leftovers.`,
        roommate: `You and ${p.name} order pizza and watch something terrible.`,
        rival: `You and ${p.name} have a stiff coffee. Neither of you mentions the promotion.`,
      };
      return { s: passHours(st, 2, 'awake'), text: lines[p.role] };
    },
  },
  {
    kind: 'ask_out',
    label: (p) => `Ask ${p.name} out`,
    applies: (_s, p) => p.role === 'friend',
    blocker: (s, p) => {
      if (s.people.some((x) => isRomantic(x))) return "You're already seeing someone.";
      if (personAge(s, p) < 18) return 'No.';
      if (p.closeness < 40) return 'Get to know them better first (closeness 40+).';
      return null;
    },
    run: (s, p, rng) => {
      let chance = 0.3 + p.closeness / 200 + s.needs.hygiene / 400;
      if (s.tags.includes('trait_smooth_talker')) chance += 0.1;
      if (rng.chance(chance)) {
        return { s: update(s, p.id, { role: 'dating', closeness: closer(p, 10), lastSeenDay: s.day }), text: `${p.name} smiles. "I was hoping you'd ask." You're dating.` };
      }
      return { s: update(s, p.id, { closeness: closer(p, -12) }), text: `${p.name} looks at the floor. "I like you... as a friend." It's awkward for a while.` };
    },
  },
  {
    kind: 'commit',
    label: () => 'Make it official',
    applies: (_s, p) => p.role === 'dating',
    blocker: (_s, p) => (p.closeness < 65 ? 'Too soon (closeness 65+).' : null),
    run: (s, p, rng) => {
      // Some partners come with a kid: a stepchild who moves in with them.
      const hasKid = personAge(s, p) >= 24 && rng.chance(0.25);
      const st = update(s, p.id, { role: 'partner', closeness: closer(p, 5) });
      return {
        s: hasKid ? { ...st, counters: { ...st.counters, [`stepkid_${p.id}`]: rng.int(3, 12) } } : st,
        text: `You and ${p.name} are officially together.${hasKid ? ` ${p.name} has a kid from before. You'll meet when you move in together.` : ''}`,
      };
    },
  },
  {
    kind: 'move_in',
    label: (p) => `Ask ${p.name} to move in`,
    applies: (_s, p) => (p.role === 'partner' || p.role === 'spouse') && !p.livesWithYou,
    blocker: (s, p) => {
      if (!s.tags.includes('has_space')) return 'Not enough space: you need an apartment or a house.';
      if (p.closeness < 70) return 'Not ready yet (closeness 70+).';
      return null;
    },
    run: (s, p, rng) => {
      let st = update(s, p.id, { livesWithYou: true, closeness: closer(p, 5) });
      // A roommate makes way for a partner.
      st = { ...st, people: st.people.filter((x) => x.role !== 'roommate') };
      const kidAge = s.counters[`stepkid_${p.id}`];
      let extra = '';
      if (kidAge) {
        const name = newName(st, rng);
        st = addChild(st, name, kidAge, `stepchild (via ${p.name})`, 30);
        extra = ` ${p.name}'s kid ${name} (${kidAge}) comes too, and eyes you suspiciously.`;
      }
      return {
        s: st,
        text: `${p.name} moves in with three boxes and a plant.${p.weeklyIncome ? ` They'll chip in $${p.weeklyIncome} a week.` : ''}${extra}`,
      };
    },
  },
  {
    kind: 'propose',
    label: () => `Propose ($${RING_PRICE} ring)`,
    applies: (_s, p) => p.role === 'partner',
    blocker: (s, p) => {
      if (s.money < RING_PRICE) return `You need $${RING_PRICE} for a ring.`;
      if (p.closeness < 80) return 'Not yet (closeness 80+).';
      return null;
    },
    run: (s, p, rng) => {
      const st = { ...s, money: s.money - RING_PRICE };
      if (rng.chance(s.tags.includes('has_ring') ? 0.95 : 0.8)) { // a ring helps
        return { s: { ...update(st, p.id, { role: 'spouse', closeness: closer(p, 10) }), needs: addNeeds(st.needs, { mood: 30 }) }, text: `💍 ${p.name} says yes. A small wedding at the town hall, cake from the supermarket. Perfect.` };
      }
      return { s: { ...update(st, p.id, { closeness: closer(p, -15) }), money: st.money + RING_PRICE / 2 }, text: `${p.name} says they're not ready. You sell the ring back for half.` };
    },
  },
  {
    kind: 'baby',
    label: () => 'Try for a baby',
    applies: (_s, p) => (p.role === 'partner' || p.role === 'spouse') && p.livesWithYou,
    blocker: (s, p) => {
      if ((s.counters.baby_due ?? 0) > s.day) return 'A baby is already on the way.';
      if (p.closeness < 75) return 'Your relationship needs to be stronger (closeness 75+).';
      if ((s.counters.baby_try_day ?? 0) > s.day - 30) return 'Give it some time (once a month).';
      return null;
    },
    run: (s, p, rng) => {
      const st = { ...s, counters: { ...s.counters, baby_try_day: s.day } };
      if (rng.chance(0.35)) {
        return { s: { ...st, counters: { ...st.counters, baby_due: s.day + 270, baby_parent: p.id } }, text: `You and ${p.name} stare at two pink lines. A baby is coming in about nine months.` };
      }
      return { s: st, text: 'Not this month.' };
    },
  },
  {
    kind: 'break_up',
    label: (p) => (p.role === 'spouse' ? 'Divorce' : p.role === 'friend' ? 'Cut contact' : 'Break up'),
    applies: (_s, p) => p.role === 'friend' || isRomantic(p),
    blocker: () => null,
    run: (s, p) => {
      const divorce = p.role === 'spouse';
      let st = update(s, p.id, { role: 'ex', livesWithYou: false, closeness: 5 });
      if (p.role === 'friend') st = { ...st, people: st.people.filter((x) => x.id !== p.id) };
      // Divorce splits what you have, and maybe the kids.
      if (divorce) st = splitFamily({ ...st, money: Math.floor(st.money / 2) }, p);
      st = { ...st, needs: addNeeds(st.needs, { mood: p.role === 'friend' ? -5 : -25 }) };
      return {
        s: st,
        text: divorce
          ? `The divorce takes months and half your savings. ${p.name} keeps the plant.`
          : p.role === 'friend'
            ? `You stop answering ${p.name}'s messages.`
            : `It's over with ${p.name}. The silence afterwards is loud.`,
      };
    },
  },
  {
    kind: 'reconnect',
    label: () => 'Reach out',
    applies: (_s, p) => p.role === 'ex',
    blocker: (s, p) => (s.day - p.lastSeenDay < 60 ? 'Too soon after the break-up.' : null),
    run: (s, p, rng) => {
      if (rng.chance(0.4)) return { s: update(s, p.id, { role: 'friend', closeness: 30, lastSeenDay: s.day }), text: `${p.name} agrees to coffee. It's strange, then nice. Friends again.` };
      return { s: update(s, p.id, { lastSeenDay: s.day }), text: `${p.name} reads your message and doesn't reply.` };
    },
  },
  {
    // Family: a free phone call keeps the bond alive.
    kind: 'call',
    label: () => 'Call',
    applies: (_s, p) => isFamily(p),
    blocker: (s, p) => (p.lastSeenDay === s.day ? 'You already talked today.' : null),
    run: (s, p) => ({
      s: { ...update(s, p.id, { closeness: closer(p, 3), lastSeenDay: s.day }), needs: addNeeds(s.needs, { mood: 3 }) },
      text: `A long call with ${p.name}.`,
    }),
  },
  {
    kind: 'ask_money',
    label: () => 'Ask for money',
    applies: (_s, p) => p.role === 'parent' || p.role === 'grandparent',
    blocker: (s, p) => favorBlocker(s, p, 50, 60),
    run: (s, p, rng) => {
      // Closer means more likely and more generous. Asking always costs a little.
      const generous = p.personality === 'generous';
      if (!rng.chance(0.35 + p.closeness / 150 + (generous ? 0.2 : 0))) {
        return { s: update(s, p.id, { closeness: closer(p, -6), lastFavorDay: s.day }), text: `${p.name} sighs. "We're stretched thin too." No money, and an awkward silence.` };
      }
      const amount = Math.round(((50 + p.closeness * 3) * (generous ? 1.5 : 1)) / 10) * 10;
      return {
        s: { ...update(s, p.id, { closeness: closer(p, -3), lastFavorDay: s.day }), money: s.money + amount },
        text: `${p.name} sends you $${amount}. "Don't tell the others."`,
      };
    },
  },
  {
    kind: 'stay_over',
    label: () => 'Ask to stay a while',
    applies: (s, p) => (p.role === 'parent' || p.role === 'grandparent' || p.role === 'sibling') && !s.tags.includes('has_address'),
    blocker: (s, p) => favorBlocker(s, p, 60, 90),
    run: (s, p) => ({
      // Reuses the couch: a safe bed for a couple of weeks.
      s: { ...update(s, p.id, { closeness: closer(p, -5), lastFavorDay: s.day }), counters: { ...s.counters, couch_nights: (s.counters.couch_nights ?? 0) + 14 } },
      text: `${p.name} makes up the spare bed. "Two weeks. Then we talk." (Home tab: sleep on the couch)`,
    }),
  },
  {
    // Your network: anyone who works somewhere can put in a word for you.
    kind: 'job_tip',
    label: (p) => `Ask about jobs at ${getCareer(p.occupation ?? '')?.employer ?? 'their work'}`,
    applies: (_s, p) => !!getCareer(p.occupation ?? '') && p.role !== 'child' && p.role !== 'ex',
    blocker: (s, p) => {
      if (s.job?.careerId === p.occupation) return 'You already work there.';
      return favorBlocker(s, p, p.personality === 'ambitious' ? 30 : 45, 30);
    },
    run: (s, p) => {
      const career = getCareer(p.occupation!)!;
      const lead = { careerId: career.id, expiresDay: s.day + 2, source: 'referral' };
      return {
        s: {
          ...update(s, p.id, { lastFavorDay: s.day }),
          leads: [...s.leads.filter((l) => l.careerId !== career.id), lead],
        },
        text: `${p.name} puts in a word at ${career.employer}. You can apply for the next 3 days, with a better shot at the interview. (Jobs app)`,
      };
    },
  },
  {
    kind: 'ask_loan',
    label: () => `Borrow $${LOAN_AMOUNT}`,
    applies: (_s, p) => p.role === 'friend' || p.role === 'sibling',
    blocker: (s, p) => favorBlocker(s, p, 60, 180),
    run: (s, p, rng) => {
      if (!rng.chance(0.3 + p.closeness / 140 + (p.personality === 'generous' ? 0.2 : 0) - (p.personality === 'unreliable' ? 0.2 : 0))) {
        return { s: update(s, p.id, { closeness: closer(p, -5), lastFavorDay: s.day }), text: `${p.name} winces. "I can't right now, sorry."` };
      }
      // Paid back weekly. Missing payments costs you the friendship, not a fee.
      const bill: Bill = {
        id: `loan_person_${p.id}`,
        label: `Loan from ${p.name}`,
        amount: Math.round(LOAN_AMOUNT / 10),
        everyDays: 7,
        nextDueDay: s.day + 7,
        missed: 0,
        graceDays: 3,
        remainingPayments: 10,
        keepOnDefault: true,
        onDefaultRemoveTags: [],
        onDefaultText: `You've missed paying ${p.name} back again. They stop asking, and stop calling.`,
      };
      return {
        s: { ...update(s, p.id, { lastFavorDay: s.day }), money: s.money + LOAN_AMOUNT, bills: [...s.bills, bill] },
        text: `${p.name} lends you $${LOAN_AMOUNT}. $${bill.amount} a week for 10 weeks, no interest. Don't make it weird.`,
      };
    },
  },
  {
    kind: 'ask_leave',
    label: () => 'Ask them to move out',
    applies: (_s, p) => p.role === 'roommate',
    blocker: () => null,
    run: (s, p) => ({
      s: { ...s, people: s.people.filter((x) => x.id !== p.id) },
      text: `${p.name} packs up by the weekend. The apartment is quiet, and the rent is all yours again.`,
    }),
  },
  parenting('read_together', 'Read together', 'reading', [1, 12], 0, 1, (n) => `You read to ${n} until they fall asleep halfway through a sentence.`),
  parenting('play_sport', 'Play sports', 'sport', [5, 17], 5, 2, (n) => `You kick a ball around with ${n} until the streetlights come on.`),
  parenting('music_lessons', 'Music lessons', 'music', [6, 17], 35, 1, (n) => `${n} has a music lesson. The practice at home is... a work in progress.`),
];



/** Favours need closeness and time between asks. */
function favorBlocker(s: GameState, p: Person, minCloseness: number, everyDays: number): string | null {
  if (p.closeness < minCloseness) return `You're not close enough (closeness ${minCloseness}+).`;
  const since = s.day - (p.lastFavorDay ?? -999);
  if (since < everyDays) return `They helped ${since === 0 ? 'today' : `${since} days ago`}. Give it ${everyDays - since} more days.`;
  return null;
}

/** A child joins the household (birth, adoption, stepchild). */
export function addChild(s: GameState, name: string, age: number, metAt: string, closeness: number): GameState {
  let st = addPerson(s, { name, role: 'child', closeness, metAt, age });
  const id = st.counters.next_person;
  st = update(st, id, { livesWithYou: true, ...(age === 0 ? { bornDay: s.day } : {}) });
  const bill: Bill = {
    id: `childcare_${id}`,
    label: `Childcare (${name})`,
    amount: CHILDCARE,
    everyDays: 7,
    nextDueDay: s.day + 7,
    missed: 0,
    graceDays: 7,
    remainingPayments: Math.max(1, (18 - age) * 52),
    keepOnDefault: true,
    onDefaultAddTags: ['bad_credit'],
    onDefaultRemoveTags: [],
    onDefaultText: `You're behind on ${name}'s childcare. The debt piles up.`,
  };
  return { ...st, bills: [...st.bills, bill] };
}

const CHILD_SUPPORT = 60;

/** Divorce or a partner leaving: each child at home may go with them.
 *  Kids who leave stop costing childcare but you pay child support. */
function splitFamily(s: GameState, ex: Person): GameState {
  let st = s;
  const rng = new Rng((s.day * 31) ^ ex.id);
  for (const kid of st.people.filter((p) => p.role === 'child' && p.livesWithYou)) {
    if (!rng.chance(0.5)) continue;
    const yearsLeft = Math.max(1, 18 - personAge(st, kid));
    st = update(st, kid.id, { livesWithYou: false, closeness: closer(kid, -10) });
    st = { ...st, bills: st.bills.filter((b) => b.id !== `childcare_${kid.id}`) };
    st = {
      ...st,
      bills: [
        ...st.bills,
        {
          id: `support_${kid.id}`,
          label: `Child support (${kid.name})`,
          amount: CHILD_SUPPORT,
          everyDays: 7,
          nextDueDay: st.day + 7,
          missed: 0,
          graceDays: 7,
          remainingPayments: yearsLeft * 52,
          keepOnDefault: true,
          onDefaultAddTags: ['bad_credit'],
          onDefaultRemoveTags: [],
          onDefaultText: `You're behind on child support for ${kid.name}. A letter from the court arrives.`,
        },
      ],
    };
    st = log(st, `${kid.name} goes to live with ${ex.name}. You'll see them on weekends, and pay $${CHILD_SUPPORT} a week in support.`, 'warning');
  }
  return st;
}

/** Interactions shown for one person, with why they're locked. */
export function interactionsFor(s: GameState, p: Person) {
  return INTERACTIONS.filter((i) => i.applies(s, p)).map((i) => ({
    kind: i.kind,
    label: i.label(p),
    blocker: i.blocker(s, p),
  }));
}

export function interact(state: GameState, personId: number, kind: InteractionKind): GameState {
  if (!state.alive || state.pendingChoice) return state;
  const person = state.people.find((p) => p.id === personId);
  const interaction = INTERACTIONS.find((i) => i.kind === kind);
  if (!person || !interaction || !interaction.applies(state, person)) return state;
  if (interaction.blocker(state, person) !== null) return state;
  const rng = new Rng(state.rngState);
  const { s, text } = interaction.run(state, person, rng);
  // Time with people trains Social a little, whatever you do together.
  const social = { ...s.skills, people: (s.skills.people ?? 0) + 6 };
  // What you did together also goes in your Wazzapp chat with them.
  const noted = addMessage(markRead({ ...s, skills: social }, personId), { personId, from: 'note', text });
  return { ...log(noted, text, 'action'), rngState: rng.state };
}

// ---------- Weekly and daily life ----------

const CHILDCARE = 80;

/** Midnight: births, weekly closeness decay, household money. */
export function processPeopleAtMidnight(state: GameState): GameState {
  let s = state;

  // A baby is born.
  if ((s.counters.baby_due ?? 0) === s.day) {
    const parent = s.people.find((p) => p.id === s.counters.baby_parent);
    const name = freshFirstName(s, new Rng(s.day * 977));
    s = addChild(s, name, 0, 'birth', 70);
    s = { ...s, needs: addNeeds(s.needs, { mood: 30 }) };
    s = log(s, `👶 ${name} is born${parent ? `, with ${parent.name}` : ''}. Tiny, loud and perfect.`, 'event');
  }

  // Living together: a little happiness every day from a good relationship.
  const partner = partnerOf(s);
  if (partner?.livesWithYou && partner.closeness > 50) s = { ...s, needs: addNeeds(s.needs, { mood: 2 }) };

  // Weekly (Monday): partner chips in; neglected relationships cool down.
  if ((s.day - 1) % 7 === 0) {
    if (partner?.livesWithYou && partner.weeklyIncome > 0) {
      s = { ...s, money: s.money + partner.weeklyIncome };
      s = log(s, `${partner.name} puts $${partner.weeklyIncome} into the household pot.`, 'action');
    }
    const roommate = s.people.find((p) => p.role === 'roommate');
    if (roommate) {
      s = { ...s, money: s.money + roommate.weeklyIncome };
      s = log(s, `${roommate.name} pays their half of the rent: $${roommate.weeklyIncome}.`, 'action');
    }
    const kept: Person[] = [];
    for (const p of s.people) {
      if (p.role === 'child' || p.role === 'ex') {
        kept.push(p);
        continue;
      }
      // Family is patient: it cools slowly and never just drifts away.
      if (isFamily(p)) {
        kept.push({ ...p, closeness: s.day - p.lastSeenDay > 30 ? Math.max(0, p.closeness - 1) : p.closeness });
        continue;
      }
      if (p.role === 'roommate' && p.closeness < 10) {
        s = log(s, `${p.name} moves out without much warning. The rent is all yours again.`, 'warning');
        continue;
      }
      // A rival only exists while you share a workplace.
      if (p.role === 'rival') {
        if (s.job?.careerId === p.occupation) kept.push(p);
        continue;
      }
      const neglected = s.day - p.lastSeenDay > 7 && !p.livesWithYou;
      const together = p.livesWithYou ? -1 : 0; // even living together needs attention
      const loss = p.personality === 'loyal' ? 2 : 4; // loyal people wait for you
      const closeness = Math.max(0, p.closeness + (neglected ? -loss : together));
      if (p.role === 'friend' && closeness <= 0) {
        s = log(s, `You and ${p.name} have drifted apart.`, 'action');
        continue;
      }
      if (isRomantic(p) && closeness < 20) {
        s = log(s, `💔 ${p.name} leaves you. "You're never really here." ${p.role === 'spouse' ? 'The divorce takes half your savings.' : ''}`, 'warning');
        if (p.role === 'spouse') s = splitFamily({ ...s, money: Math.floor(s.money / 2) }, p);
        s = { ...s, needs: addNeeds(s.needs, { mood: -25 }) };
        kept.push({ ...p, role: 'ex', livesWithYou: false, closeness: 5 });
        continue;
      }
      kept.push({ ...p, closeness });
    }
    s = { ...s, people: kept };
  }

  // Children grow up and move out at 18.
  for (const child of s.people.filter((p) => p.role === 'child' && p.livesWithYou)) {
    if (personAge(s, child) >= 18) {
      s = update(s, child.id, { livesWithYou: false });
      s = log(s, `${child.name} turns 18 and moves out. The house feels bigger and emptier.`, 'event');
    }
  }
  return s;
}
