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
import { Rng } from './rng';
import type { ActionDef } from './actions';
import type { Bill, Effects, GameState, LogEntry, Person, PersonRole } from './types';

const NAMES = [
  'Maya', 'Leon', 'Sofia', 'Noah', 'Ava', 'Elias', 'Zoe', 'Marco', 'Lena', 'Omar', 'Iris', 'Daan',
  'Nadia', 'Felix', 'Rosa', 'Theo', 'Amara', 'Luca', 'Jade', 'Sami', 'Nina', 'Ruben', 'Yara', 'Milo',
];
const CHILD_NAMES = ['Lily', 'Finn', 'Emma', 'Sam', 'Mila', 'Jesse', 'Noor', 'Levi', 'Sara', 'Max', 'Eva', 'Ben'];

const log = (s: GameState, text: string, kind: LogEntry['kind'] = 'event'): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

export const personAge = (s: GameState, p: Person) => Math.max(0, Math.floor((s.day - p.bornDay) / 365));
const isRomantic = (p: Person) => p.role === 'dating' || p.role === 'partner' || p.role === 'spouse';
export const partnerOf = (s: GameState) => s.people.find((p) => p.role === 'partner' || p.role === 'spouse');

/** Adds a person. Used by Effects.addPerson and by meeting actions. */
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
    livesWithYou: false,
    // Most adults you meet have some income they'd share if you lived together.
    weeklyIncome: spec.role === 'child' ? 0 : incomeRoll < 0.3 ? 0 : Math.round(150 + incomeRoll * 450),
    metAt: spec.metAt,
  };
  return { ...s, people: [...s.people, person], counters: { ...s.counters, next_person: id } };
}

/** A random new name you don't already know. */
function newName(s: GameState, rng: Rng, list = NAMES): string {
  const known = new Set(s.people.map((p) => p.name));
  const free = list.filter((n) => !known.has(n) && n !== s.name.split(' ')[0]);
  return free.length ? free[rng.int(0, free.length - 1)] : list[rng.int(0, list.length - 1)];
}

// ---------- Meeting people (regular actions) ----------

export const MEET_ACTIONS: ActionDef[] = [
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
      const met = rng.chance(0.45);
      const name = newName(s, rng);
      return {
        hours: 3,
        mode: 'awake',
        effects: {
          money: -15,
          needs: { mood: 8, energy: -5 },
          ...(met ? { addPerson: { name, role: 'friend' as PersonRole, closeness: 20, metAt: 'a bar' } } : {}),
        },
        text: met
          ? `You end up talking to ${name} until closing time. You swap numbers. (People tab)`
          : 'You nurse a beer and watch the room. Nice to be out, at least.',
      };
    },
  },
  {
    id: 'dating_app',
    category: 'people',
    icon: '💘',
    label: 'Swipe on a dating app',
    hint: '1 hour · needs a phone · a match starts closer than a stranger',
    unavailableReason: (s) => {
      if (!s.tags.includes('has_phone')) return 'You need a phone.';
      if ((s.counters.app_day ?? 0) === s.day) return "You've swiped enough for today.";
      return null;
    },
    resolve: (s, rng) => {
      // Being housed and employed makes your profile a lot more appealing.
      const chance = 0.2 + (s.tags.includes('has_address') ? 0.15 : 0) + (s.job ? 0.1 : 0);
      const match = rng.chance(chance);
      const name = newName(s, rng);
      return {
        hours: 1,
        mode: 'awake',
        effects: {
          counters: { app_day: s.day - (s.counters.app_day ?? 0) },
          needs: { mood: match ? 6 : -2 },
          ...(match ? { addPerson: { name, role: 'friend' as PersonRole, closeness: 35, metAt: 'a dating app' } } : {}),
        },
        text: match ? `It's a match: ${name}. You've been messaging for an hour. (People tab)` : 'Nobody swipes back. Their loss.',
      };
    },
  },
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
  | 'reconnect';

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
    label: (p) => (p.role === 'child' ? 'Spend time together' : 'Hang out ($10)'),
    applies: (_s, p) => p.role !== 'ex',
    blocker: (s, p) => {
      if (p.lastSeenDay === s.day && p.role !== 'child' && !p.livesWithYou) return 'Already saw them today.';
      if (p.role !== 'child' && s.money < 10) return 'You need $10.';
      return null;
    },
    run: (s, p) => {
      // Diminishing: the closer you are, the slower it grows.
      const gain = Math.max(2, Math.round(10 * (1 - p.closeness / 130)));
      let st = update(s, p.id, { closeness: closer(p, gain), lastSeenDay: s.day });
      st = { ...st, money: st.money - (p.role === 'child' ? 0 : 10), needs: addNeeds(st.needs, { mood: 8 }) };
      const lines: Record<PersonRole, string> = {
        friend: `You and ${p.name} grab food and talk for hours.`,
        dating: `A long evening with ${p.name}. You forget to check the time.`,
        partner: `You and ${p.name} cook dinner together and argue about music.`,
        spouse: `A quiet evening with ${p.name}. It's the best part of the week.`,
        child: `You and ${p.name} spend the afternoon at the park.`,
        ex: '',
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
    run: (s, p) => ({ s: update(s, p.id, { role: 'partner', closeness: closer(p, 5) }), text: `You and ${p.name} are officially together.` }),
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
    run: (s, p) => ({
      s: update(s, p.id, { livesWithYou: true, closeness: closer(p, 5) }),
      text: `${p.name} moves in with three boxes and a plant.${p.weeklyIncome ? ` They'll chip in $${p.weeklyIncome} a week.` : ''}`,
    }),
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
      if (rng.chance(0.8)) {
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
    applies: (_s, p) => p.role !== 'child' && p.role !== 'ex',
    blocker: () => null,
    run: (s, p) => {
      const divorce = p.role === 'spouse';
      let st = update(s, p.id, { role: 'ex', livesWithYou: false, closeness: 5 });
      if (p.role === 'friend') st = { ...st, people: st.people.filter((x) => x.id !== p.id) };
      // Divorce splits what you have.
      if (divorce) st = { ...st, money: Math.floor(st.money / 2) };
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
];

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
  return { ...log(s, text, 'action'), rngState: rng.state };
}

// ---------- Weekly and daily life ----------

const CHILDCARE = 80;

/** Midnight: births, weekly closeness decay, household money. */
export function processPeopleAtMidnight(state: GameState): GameState {
  let s = state;

  // A baby is born.
  if ((s.counters.baby_due ?? 0) === s.day) {
    const parent = s.people.find((p) => p.id === s.counters.baby_parent);
    const idx = (s.counters.next_person ?? 0) % CHILD_NAMES.length;
    const name = CHILD_NAMES[idx];
    s = addPerson(s, { name, role: 'child', closeness: 70, metAt: 'birth', age: 0 });
    s = update(s, s.counters.next_person, { bornDay: s.day, livesWithYou: true });
    const bill: Bill = {
      id: `childcare_${s.counters.next_person}`,
      label: `Childcare (${name})`,
      amount: CHILDCARE,
      everyDays: 7,
      nextDueDay: s.day + 7,
      missed: 0,
      graceDays: 7,
      remainingPayments: 18 * 52,
      keepOnDefault: true,
      onDefaultAddTags: ['bad_credit'],
      onDefaultRemoveTags: [],
      onDefaultText: `You're behind on ${name}'s childcare. The debt piles up.`,
    };
    s = { ...s, bills: [...s.bills, bill], needs: addNeeds(s.needs, { mood: 30 }) };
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
    const kept: Person[] = [];
    for (const p of s.people) {
      if (p.role === 'child' || p.role === 'ex') {
        kept.push(p);
        continue;
      }
      const neglected = s.day - p.lastSeenDay > 7 && !p.livesWithYou;
      const together = p.livesWithYou ? -1 : 0; // even living together needs attention
      const closeness = Math.max(0, p.closeness + (neglected ? -4 : together));
      if (p.role === 'friend' && closeness <= 0) {
        s = log(s, `You and ${p.name} have drifted apart.`, 'action');
        continue;
      }
      if (isRomantic(p) && closeness < 20) {
        s = log(s, `💔 ${p.name} leaves you. "You're never really here." ${p.role === 'spouse' ? 'The divorce takes half your savings.' : ''}`, 'warning');
        if (p.role === 'spouse') s = { ...s, money: Math.floor(s.money / 2) };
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
