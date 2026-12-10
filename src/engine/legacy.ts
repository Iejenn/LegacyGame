// Legacy: death isn't game over if you have children. Pick an heir and
// continue as them, with what you leave behind:
//
//   - your money minus inheritance tax (estateTax: the first $100k is free)
//   - the house, if you own it (and its mortgage, if any)
//   - your things (car, laptop, guitar...)
//   - 20% of your skills, the way kids pick things up from their parents
//
// Your heir starts their own life: new traits, no job, their own story.
// A child under 18 is raised by relatives and takes over at 18.

import { withPhone } from './wazzapp';
import { ageOn } from './age';
import { getItem, getTrait } from './content';
import { familyReputation, recordLife, refusesToInherit, upbringingGifts } from './dynasty';
import { applyStart, rollTraits } from './newGame';
import { personAge } from './people';
import { HOUSE_TAGS } from './purchases';
import { Rng } from './rng';
import { SKILL_INFO } from './skills';
import type { GameState, Person, TraitDef } from './types';

/** Inheritance tax on money and investments: the first $100k is tax-free,
 *  20% on the part up to $1M, 40% above that. The family home, the car and a
 *  trust fund (wealth.ts) pass on tax-free. */
export function estateTax(estate: number): number {
  const band = (from: number, to: number, rate: number) => Math.max(0, Math.min(estate, to) - from) * rate;
  return Math.round(band(100_000, 1_000_000, 0.2) + band(1_000_000, Infinity, 0.4));
}

/** Everything financial is split equally between all your children; each
 *  child's share is taxed on its own (so each gets the $100k allowance). */
export const childCount = (s: GameState) => Math.max(1, s.people.filter((p) => p.role === 'child').length);

const estateOf = (s: GameState) =>
  Math.max(0, s.money) + ['acct_savings', 'acct_index', 'acct_crypto'].reduce((sum, k) => sum + Math.max(0, s.counters[k] ?? 0), 0);

/** Fraction of the parent's money and investments that reaches one heir: their share, after tax. */
function keptShare(s: GameState): number {
  const share = estateOf(s) / childCount(s);
  return share > 0 ? (share - estateTax(share)) / share / childCount(s) : 1 / childCount(s);
}
/** Skills don't pass on: you learn your own. Only your strongest talent "runs in
 *  the family" (a small head start), plus what you did together (dynasty.ts). */
const FAMILY_TALENT = 0.1;

/** Children who'll carry on. Someone who barely knew you won't. */
export function heirs(s: GameState): Person[] {
  return s.people.filter((p) => p.role === 'child' && !refusesToInherit(p));
}

export function inheritanceSummary(s: GameState) {
  const accounts = ['acct_savings', 'acct_index', 'acct_crypto'].reduce((sum, k) => sum + (s.counters[k] ?? 0), 0);
  const kids = childCount(s);
  // A surviving husband or wife inherits first; the kids get their share
  // (and the house) only when they die too. Trust funds still pay out at 18.
  const spouse = s.people.find((p) => p.role === 'spouse');
  if (spouse) {
    return {
      money: 0,
      investments: 0,
      tax: 0,
      kids,
      house: false,
      items: s.inventory.map((id) => getItem(id)?.name ?? id),
      car: s.tags.includes('has_car'),
      trust: Math.floor((s.counters.trust_fund ?? 0) / kids),
      heldBy: spouse,
      heldMoney: Math.floor(estateOf(s) / kids),
      heldHouse: s.tags.includes('owns_house'),
    };
  }
  const kept = keptShare(s);
  return {
    heldBy: undefined as Person | undefined,
    heldMoney: 0,
    heldHouse: false,
    // Per heir: their equal share after their own inheritance tax.
    money: Math.floor(s.money * kept),
    investments: Math.floor(accounts * kept),
    tax: estateTax(estateOf(s) / kids),
    kids,
    house: s.tags.includes('owns_house'),
    items: s.inventory.map((id) => getItem(id)?.name ?? id),
    car: s.tags.includes('has_car'),
    trust: Math.floor((s.counters.trust_fund ?? 0) / kids),
  };
}

/** Upbringing traits first, then inherited/random ones that don't clash. Max 2. */
function mergeTraits(first: TraitDef[], rest: TraitDef[]): TraitDef[] {
  const out: TraitDef[] = [];
  for (const t of [...first, ...rest]) {
    if (out.length >= 2) break;
    if (out.some((o) => o.id === t.id || o.excludes?.includes(t.id) || t.excludes?.includes(o.id))) continue;
    out.push(t);
  }
  return out;
}

/** An heir takes after the parent: often one of their traits, plus one of
 *  their own. So family lines drift but keep a resemblance. */
function inheritTraits(parent: GameState, rng: Rng): TraitDef[] {
  const fresh = rollTraits(rng);
  const fromParent = parent.traitIds.map((id) => getTrait(id)).filter((t): t is TraitDef => !!t);
  if (fromParent.length === 0 || !rng.chance(0.6)) return fresh;
  const kept = fromParent[rng.int(0, fromParent.length - 1)];
  const other = fresh.find((t) => t.id !== kept.id && !t.excludes?.includes(kept.id) && !kept.excludes?.includes(t.id));
  return other ? [kept, other] : [kept];
}

export function continueAsHeir(parent: GameState, childId: number): GameState {
  const child = parent.people.find((p) => p.id === childId && p.role === 'child');
  if (parent.alive || !child || refusesToInherit(child)) return parent; // they won't take it on

  const rng = new Rng(parent.rngState ^ (childId * 2654435761));
  // Childhood first: what you did together decides a lot.
  const gifts = upbringingGifts(child);
  const raised = gifts.traitIds.map((id) => getTrait(id)).filter((t): t is TraitDef => !!t);
  const traits = mergeTraits(raised, inheritTraits(parent, rng));
  const lineage = [...(parent.lineage ?? []), recordLife(parent)];
  const reputation = familyReputation(lineage);
  const childAge = personAge(parent, child);
  // Too young to live alone: relatives raise them, and the story resumes at 18.
  const yearsLater = Math.max(0, 18 - childAge);
  const day = parent.day + yearsLater * 365;
  const age = childAge + yearsLater;
  const familyName = parent.name.split(' ').slice(1).join(' ') || parent.name;
  const inherit = inheritanceSummary(parent);
  const inheritedAccounts = Object.fromEntries(
    ['acct_savings', 'acct_index', 'acct_crypto']
      .filter((k) => parent.counters[k])
      .filter(() => !inherit.heldBy) // the surviving spouse keeps the accounts for now
      .map((k) => [k, Math.floor(parent.counters[k] * keptShare(parent))]),
  );

  // What carries over.
  // A surviving parent looks after you: you live in the family home (no rent)
  // and they give you a start, about a tenth of your share (at least $10k).
  const startGift = inherit.heldBy && inherit.heldMoney > 0 ? Math.round(Math.min(inherit.heldMoney, Math.max(10_000, inherit.heldMoney * 0.1))) : 0;
  const livesAtHome = !!inherit.heldBy && inherit.heldHouse;
  const keepTags = new Set<string>([
    ...(livesAtHome ? ['has_address', 'has_bed', 'has_shower', 'has_kitchen', 'has_power_outlet', 'lives_with_parent'] : []),
    ...(livesAtHome && parent.tags.includes('hood_nice') ? ['hood_nice'] : []),
    ...(inherit.house ? HOUSE_TAGS : []),
    ...(inherit.car ? ['has_car', 'has_vehicle'] : []),
    ...gifts.tags,
  ]);
  for (const id of parent.inventory) for (const t of getItem(id)?.grants ?? []) keepTags.add(t);
  const bills = parent.bills.filter((b) =>
    inherit.house ? ['property_tax', 'mortgage'].includes(b.id) || (inherit.car && b.id === 'car_insurance') : inherit.car && b.id === 'car_insurance',
  );
  const skills: Record<string, number> = {};
  const [familySkill, familyXp] = Object.entries(parent.skills).sort((a, b) => b[1] - a[1])[0] ?? [];
  if (familySkill && familyXp) skills[familySkill] = Math.floor(familyXp * FAMILY_TALENT);
  for (const [k, v] of Object.entries(gifts.skills)) skills[k] = (skills[k] ?? 0) + v;

  // Family: siblings and the other parent stay in your life, as family.
  const otherParent = inherit.heldBy ?? parent.people.find((p) => p.id === parent.counters.baby_parent) ??
    parent.people.find((p) => p.role === 'spouse' || p.role === 'partner');
  const people: Person[] = [
    ...parent.people
      .filter((p) => p.role === 'child' && p.id !== childId)
      .map((p) => ({ ...p, role: 'sibling' as const, closeness: 55, metAt: 'home', livesWithYou: false, lastSeenDay: day })),
    ...(otherParent
      ? [{ ...otherParent, role: 'parent' as const, closeness: 60, metAt: 'home', livesWithYou: false, weeklyIncome: 0, lastSeenDay: day }]
      : []),
  ];

  const firstName = child.name;
  let state: GameState = {
    ...parent,
    name: `${firstName} ${familyName}`,
    day,
    hour: 9,
    // A trust fund passes on in full (wealth.ts), with no inheritance tax.
    money: inherit.money + inherit.trust + startGift,
    needs: { food: 70, energy: 80, hygiene: 80, health: 95, mood: 35 },
    tags: [
      ...keepTags,
      ...traits.map((t) => `trait_${t.id}`),
      // The family name opens some doors and closes others.
      ...(reputation === 'infamous' ? ['family_infamous', 'knows_dealer'] : []),
      ...(reputation === 'respected' ? ['family_respected'] : []),
    ],
    inventory: [...parent.inventory],
    bills: bills.map((b) => ({ ...b, nextDueDay: day + (b.everyDays ?? 7), missed: 0 })),
    skills,
    job: null,
    leads: [],
    lastJobSearch: {},
    // Inherited things keep their age, so they still wear out on time.
    counters: {
      next_person: parent.counters.next_person ?? 0,
      clothes_day: day,
      // Takes after the parent, give or take.
      looks: Math.max(15, Math.min(95, (parent.counters.looks ?? 50) + rng.int(-15, 15))),
      ...inheritedAccounts,
      ...(inherit.house ? { house_value: parent.counters.house_value ?? 0, home_tier: parent.counters.home_tier ?? 0 } : {}),
      ...(inherit.car ? { car_tier: parent.counters.car_tier ?? 0 } : {}),
      // Held by the surviving parent until they die (family.ts pays it out).
      ...(inherit.heldBy
        ? {
            estate_held_by: inherit.heldBy.id,
            estate_money: inherit.heldMoney - startGift,
            estate_start: 1,
            ...(inherit.heldHouse ? { estate_house_value: parent.counters.house_value ?? 0, estate_home_tier: parent.counters.home_tier ?? 0 } : {}),
          }
        : {}),
      // The college fund is for this generation's studies (education.ts).
      ...(parent.counters.college_fund ? { college_fund: parent.counters.college_fund } : {}),
      ...Object.fromEntries(Object.entries(parent.counters).filter(([k]) => k.startsWith('bought_'))),
    },
    backgroundId: 'heir',
    gender: (['woman', 'man', 'nonbinary'] as const)[rng.int(0, 99) < 48 ? 0 : rng.int(0, 99) < 96 ? 1 : 2],
    traitIds: traits.map((t) => t.id),
    startAge: age,
    startDay: day,
    // Birthday: the day of year the child was born.
    birthdayDoy: ((child.bornDay - 1 + 59) % 365 + 365) % 365,
    pendingChoice: null,
    people,
    generation: parent.generation + 1,
    lineage,
    careerHigh: undefined,
    history: [],
    // The family business carries on.
    businesses: parent.businesses.map((b) => ({ ...b, daysWorked: 0, lastWorkedDay: 0 })),
    log: [],
    alive: true,
    causeOfDeath: null,
    rngState: rng.state,
  };
  for (const t of traits) state = applyStart(state, t.start);

  const parentAge = ageOn(parent, parent.day);
  // Newest line shows first in the compact log, so the inheritance goes last.
  const lines = [
    ...gifts.lines,
    ...(familySkill && familyXp ? [`${SKILL_INFO[familySkill]?.icon ?? '✨'} ${SKILL_INFO[familySkill]?.name ?? familySkill} runs in the family: you have a small head start.`] : []),
    ...(reputation === 'infamous' ? ['People know the family name, and not in a good way. Some doors open; most close.'] : []),
    ...(reputation === 'respected' ? ['The family name carries weight around here. People return your calls.'] : []),
    `Your traits: ${traits.map((t) => t.name).join(' and ')}.${traits.some((t) => parent.traitIds.includes(t.id)) ? ` (${traits.find((t) => parent.traitIds.includes(t.id))!.name} runs in the family.)` : ''}`,
    `${parent.name} died at ${parentAge}.${yearsLater ? ' Relatives raised you until you turned 18.' : ''} You are ${state.name}, ${age}. Generation ${state.generation} begins.`,
    ...(inherit.trust ? [`💼 The trust fund pays out: $${inherit.trust.toLocaleString()}${inherit.kids > 1 ? ' (your share)' : ', all of it yours'}, tax-free.`] : []),
    ...(inherit.heldBy
      ? [
          `🏠 ${inherit.heldBy.name.split(' ')[0]} keeps the house and the money for now. When they pass away, the rest of your share comes to you${inherit.heldHouse ? ', with the family house' : ''}.`,
          ...(livesAtHome ? [`You still live at home with ${inherit.heldBy.name.split(' ')[0]}: no rent, a bed, a kitchen.`] : []),
          ...(startGift ? [`💸 ${inherit.heldBy.name.split(' ')[0]} gives you $${startGift.toLocaleString()} to start your own life.`] : []),
        ]
      : []),
    ...(inherit.kids > 1 && !inherit.heldBy ? [`👪 The estate is split equally between ${inherit.kids} children. Your brothers and sisters got the same.`] : []),
    ...(parent.counters.college_fund ? [`🎓 There's $${parent.counters.college_fund.toLocaleString()} in a college fund for your studies (School app).`] : []),
    ...(inherit.tax ? [`🏛️ Inheritance tax on your share: $${inherit.tax.toLocaleString()}.`] : []),
    `You inherit $${inherit.money.toLocaleString()}${inherit.investments ? ` plus $${inherit.investments.toLocaleString()} in savings and investments` : ''}${inherit.house ? ', the family house' : ''}${inherit.car ? ', the car' : ''}${inherit.items.length ? ' and their things' : ''}.`,
  ];
  // Heirs keep their phone too (all your apps live on it). Chats start fresh.
  return { ...withPhone({ ...state, messages: [] }), log: lines.map((text) => ({ day, hour: 9, text, kind: 'event' as const })) };
}
