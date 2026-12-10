// Businesses: buy one, run it, and it pays (or costs) you every week.
// Content in businesses.json.
//
// Weekly profit = revenue × reputation × size × staff × price × marketing
//                 × world economy × luck − costs (see businessWeek).
// Reputation rises when you work there (2+ days a week) or have a manager,
// and falls when you neglect it. A manager costs money but lets you skip
// ahead without the business sliding. If a bad week leaves you unable to
// cover the loss, the business goes bankrupt (and so does your credit).

import { TAG_NAMES } from './careers';
import { skillLevel } from './careers';
import { needsSkillText } from './skills';
import { BUSINESSES } from './content';
import { dayRoll } from './rng';
import { worldMod } from './world';
import type { ActionDef } from './actions';
import type { BusinessDef, GameState, LogEntry, OwnedBusiness } from './types';

const BUSINESS_TAX = 0.2;
/** A manager alone gets reputation this far; the last stretch needs you. */
export const MANAGER_CAP = 75;

export const owned = (s: GameState, id: string) => s.businesses.find((b) => b.id === id);

/** Revenue multiplier: 0.75 at zero reputation, 1.0 at 100. A business that's
 *  looked after makes a little money from the start and more as word spreads;
 *  a neglected one loses customers (see NEGLECT) and bleeds money. */
const repFactor = (rep: number) => 0.75 + rep / 400;
/** Nobody running it this week: customers notice right away. */
const NEGLECT = 0.85;

export function businessValue(def: BusinessDef, b: OwnedBusiness): number {
  // Bigger businesses (and more rentals) are worth more: what you put in, times reputation.
  const invested = def.price * (isRental(def) ? (b.units ?? 1) : 1) + ((b.size ?? 1) >= 2 ? growCost(def, 2) : 0) + ((b.size ?? 1) >= 3 ? growCost(def, 3) : 0);
  return Math.round(invested * (0.4 + (b.reputation / 100) * 0.8));
}

// ---------- Growing a business ----------

export const isRental = (def: BusinessDef) => def.id.startsWith('rental');
/** Size 1 → 2 → 3: revenue and costs grow, with a bit of scale advantage. */
const SIZE_REVENUE = [1, 1, 2.3, 5.5];
const SIZE_COSTS = [1, 1, 2.25, 5.3];
export const SIZE_NAMES = ['', 'one location', 'a second location', 'a chain'];
/** What growing to this size costs. */
export const growCost = (def: BusinessDef, size: number) => Math.round(def.price * (size === 2 ? 10 : 40));
/** Employees needed to run each size. */
export const STAFF_NEEDED = [0, 0, 2, 5];
export const MAX_STAFF = 10;
export const MAX_UNITS = 10;
/** Each employee: a slice of revenue in, a wage out. */
const staffWage = (def: BusinessDef) => Math.round(def.revenue * 0.06);
const PRICE_REVENUE = { cheap: 0.9, normal: 1, premium: 1.2 } as const;
const MARKETING_REVENUE = [1, 1.08, 1.18];
const marketingCost = (def: BusinessDef, level: number) => Math.round(def.revenue * [0, 0.03, 0.08][level]);

/** One week of a business on paper (luck aside). */
export function businessWeek(s: GameState, def: BusinessDef, b: OwnedBusiness, luck = 1) {
  const size = b.size ?? 1;
  const units = isRental(def) ? (b.units ?? 1) : 1;
  const staff = b.staff ?? 0;
  const marketing = b.marketing ?? 0;
  const price = b.price ?? 'normal';
  const cared = b.manager || b.daysWorked >= 2 || isRental(def) && staff > 0;
  const effort = b.manager ? 1 : 1 + Math.min(b.daysWorked, 5) * 0.02;
  // Short-staffed for its size? Customers wait, revenue drops.
  const understaffed = staff < STAFF_NEEDED[size] ? 0.8 : 1;
  const revenue =
    def.revenue * units * SIZE_REVENUE[size] * repFactor(b.reputation) * (1 + Math.min(staff, MAX_STAFF) * 0.05) *
    PRICE_REVENUE[price] * MARKETING_REVENUE[marketing] * understaffed * worldMod(s, 'business') * luck * effort * (cared ? 1 : NEGLECT);
  const costs =
    def.costs * units * SIZE_COSTS[size] + (b.manager ? def.managerCost * units * size : 0) + staff * staffWage(def) + marketingCost(def, marketing) * size;
  return { revenue: Math.round(revenue), costs: Math.round(costs), profit: Math.round(revenue - costs), cared };
}

/** Expected weekly profit at the current reputation (no luck), for the UI. */
export function expectedProfit(s: GameState, def: BusinessDef, b: OwnedBusiness): number {
  return businessWeek(s, def, { ...b, daysWorked: Math.max(b.daysWorked, b.manager ? 0 : 2) }).profit;
}

function buyBlocker(s: GameState, def: BusinessDef): string | null {
  if (owned(s, def.id)) return 'You already own one.';
  const tagsOk = (def.requiresTags ?? []).every((t) => s.tags.includes(t));
  const skillsOk = Object.entries(def.requiresSkills ?? {}).every(([k, v]) => skillLevel(s, k) >= v);
  const anyOk =
    !def.requiresAnySkill || Object.entries(def.requiresAnySkill).some(([k, v]) => skillLevel(s, k) >= v);
  // Name only what's missing (not the things you already have).
  if (!tagsOk) {
    const missing = (def.requiresTags ?? []).filter((t) => !s.tags.includes(t)).map((t) => TAG_NAMES[t] ?? t.replace('has_', 'a '));
    return `Needs ${missing.join(' and ')}.`;
  }
  for (const [k, v] of Object.entries(def.requiresSkills ?? {})) {
    if (skillLevel(s, k) < v) return needsSkillText(s, k, v);
  }
  if (!anyOk) return def.requiresText;
  if (!skillsOk) return def.requiresText;
  if (s.money < def.price) return `You need $${def.price.toLocaleString()}.`;
  if (s.tags.includes('bad_credit') && def.price >= 25000) return 'No supplier will deal with your credit history.';
  return null;
}

const log = (s: GameState, text: string, kind: LogEntry['kind']): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

const update = (s: GameState, id: string, change: Partial<OwnedBusiness>): GameState => ({
  ...s,
  businesses: s.businesses.map((b) => (b.id === id ? { ...b, ...change } : b)),
});

function actionsFor(def: BusinessDef): ActionDef[] {
  return [
    {
      id: `biz_buy_${def.id}`,
      category: 'business',
      icon: def.icon,
      label: `Start a ${def.name.toLowerCase()} ($${def.price.toLocaleString()})`,
      hint: `Up to $${(def.revenue - def.costs).toLocaleString()}/week once it has a great reputation · ${def.requiresText}`,
      hidden: (s) => !!owned(s, def.id),
      unavailableReason: (s) => buyBlocker(s, def),
      // The business itself is added to your list by afterBusinessAction.
      resolve: () => ({
        hours: 4,
        mode: 'awake',
        effects: { money: -def.price, needs: { mood: 20 } },
        text: `You sign the papers. You own a ${def.name.toLowerCase()}. Work there or hire a manager, or it will slide.`,
      }),
    },
    {
      id: `biz_work_${def.id}`,
      category: 'business',
      icon: '🛠️',
      // Rentals: you don't "work at" a flat, you fix it up for the tenants.
      label: def.id.startsWith('rental') ? `Fix up your ${def.name.toLowerCase()}` : `Work at your ${def.name.toLowerCase()}`,
      hint: def.id.startsWith('rental')
        ? '8 hours · repairs and tenant visits · keeps tenants happy'
        : '8 hours · reputation up · work 2+ days a week to keep it growing',
      hidden: (s) => !owned(s, def.id),
      unavailableReason: (s) => {
        const b = owned(s, def.id);
        if (!b) return "You don't own one.";
        if (b.lastWorkedDay === s.day) return 'Already worked there today.';
        if (s.hour < 7 || s.hour > 14) return 'Start between 7:00 and 14:00.';
        if (s.needs.energy < 25) return 'Too tired.';
        return null;
      },
      resolve: () => ({
        hours: 8,
        mode: 'working',
        effects: { addSkillXp: { [def.skill]: 8, leadership: 3 } },
        text: def.workText,
      }),
    },
    {
      id: `biz_manager_${def.id}`,
      category: 'business',
      icon: '🧑‍💼',
      label: `Hire a manager for the ${def.name.toLowerCase()}`,
      hint: `$${def.managerCost.toLocaleString()}/week · runs it while you're away and builds its reputation to ${MANAGER_CAP}`,
      hidden: (s) => !owned(s, def.id) || !!owned(s, def.id)?.manager,
      unavailableReason: () => null,
      resolve: () => ({ hours: 2, mode: 'awake', effects: {}, text: `You hire a manager for the ${def.name.toLowerCase()}.` }),
    },
    {
      id: `biz_fire_manager_${def.id}`,
      category: 'business',
      icon: '👋',
      label: `Let the ${def.name.toLowerCase()} manager go`,
      hint: `Save $${def.managerCost.toLocaleString()}/week · you'll have to work there yourself`,
      hidden: (s) => !owned(s, def.id)?.manager,
      unavailableReason: () => null,
      resolve: () => ({ hours: 1, mode: 'awake', effects: {}, text: 'You let the manager go. It is all on you now.' }),
    },
    // ---- Growing: a bigger place, more staff, prices and marketing ----
    ...(isRental(def)
      ? [
          {
            id: `biz_more_${def.id}`,
            category: 'business' as const,
            icon: '🏘️',
            label: `Buy another ${def.name.toLowerCase().replace(/^buy-to-let |^rental /, '')} ($${def.price.toLocaleString()})`,
            hint: 'More rent every week · the manager and repairs cover all of them',
            hidden: (s: GameState) => !owned(s, def.id),
            unavailableReason: (s: GameState) => {
              const b = owned(s, def.id);
              if ((b?.units ?? 1) >= MAX_UNITS) return `${MAX_UNITS} is enough for one landlord.`;
              return s.money < def.price ? `You need $${def.price.toLocaleString()}.` : null;
            },
            resolve: () => ({ hours: 4, mode: 'awake' as const, effects: { money: -def.price }, text: `You buy another one. The tenants move in next week.` }),
          },
        ]
      : [
          {
            id: `biz_grow_${def.id}`,
            category: 'business' as const,
            icon: '📈',
            label: `Grow your ${def.name.toLowerCase()}`,
            hint: 'A second location, then a chain · much more revenue, more staff needed',
            hidden: (s: GameState) => !owned(s, def.id) || (owned(s, def.id)?.size ?? 1) >= 3,
            unavailableReason: (s: GameState) => {
              const b = owned(s, def.id)!;
              const next = (b.size ?? 1) + 1;
              if (b.reputation < 60) return 'Build its reputation to 60 first.';
              if (s.money < growCost(def, next)) return `${SIZE_NAMES[next]} costs $${growCost(def, next).toLocaleString()}.`;
              return null;
            },
            confirm: (s: GameState) => {
              const next = (owned(s, def.id)?.size ?? 1) + 1;
              return [`It costs $${growCost(def, next).toLocaleString()}.`, `You'll need ${STAFF_NEEDED[next]}+ employees to run ${SIZE_NAMES[next]}, or customers wait and revenue drops.`];
            },
            resolve: (s: GameState) => {
              const next = (owned(s, def.id)?.size ?? 1) + 1;
              return {
                hours: 8,
                mode: 'awake' as const,
                effects: { money: -growCost(def, next), needs: { mood: 20 } },
                text: next === 2 ? `You open a second ${def.name.toLowerCase()} across town. Twice the work, more than twice the money.` : `It's a chain now: your ${def.name.toLowerCase()} name is on signs all over the city.`,
              };
            },
          },
          {
            id: `biz_hire_${def.id}`,
            category: 'business' as const,
            icon: '🧑‍🔧',
            label: `Hire an employee ($${staffWage(def).toLocaleString()}/week)`,
            hint: 'More customers served: +5% revenue each · keeps things going when nobody else is there',
            hidden: (s: GameState) => !owned(s, def.id) || (owned(s, def.id)?.staff ?? 0) >= MAX_STAFF,
            unavailableReason: () => null,
            resolve: () => ({ hours: 2, mode: 'awake' as const, effects: {}, text: 'You interview five people and hire the one who smiled at the customers.' }),
          },
          {
            id: `biz_fire_staff_${def.id}`,
            category: 'business' as const,
            icon: '👋',
            label: 'Let an employee go',
            hint: `Save $${staffWage(def).toLocaleString()}/week`,
            hidden: (s: GameState) => !(owned(s, def.id)?.staff ?? 0),
            unavailableReason: () => null,
            resolve: () => ({ hours: 1, mode: 'awake' as const, effects: {}, text: 'A hard conversation. They take it better than you do.' }),
          },
          ...(['cheap', 'normal', 'premium'] as const).map((p) => ({
            id: `biz_price_${p}_${def.id}`,
            category: 'business' as const,
            icon: p === 'cheap' ? '🏷️' : p === 'normal' ? '⚖️' : '💎',
            label: `Prices: ${p}`,
            hint:
              p === 'cheap'
                ? '−10% revenue, but customers love you: reputation grows faster'
                : p === 'normal'
                  ? 'The usual'
                  : '+20% revenue · below 70 reputation people feel ripped off',
            hidden: (s: GameState) => !owned(s, def.id) || (owned(s, def.id)?.price ?? 'normal') === p,
            unavailableReason: () => null,
            resolve: () => ({ hours: 1, mode: 'awake' as const, effects: {}, text: `New price list printed: ${p}.` }),
          })),
          ...[0, 1, 2].map((m) => ({
            id: `biz_mkt_${m}_${def.id}`,
            category: 'business' as const,
            icon: m === 0 ? '🔕' : '📣',
            label: m === 0 ? 'Stop advertising' : m === 1 ? `Local ads ($${marketingCost(def, 1).toLocaleString()}/week)` : `Big campaign ($${marketingCost(def, 2).toLocaleString()}/week)`,
            hint: m === 0 ? 'Save the money' : m === 1 ? '+8% revenue, reputation +1 a week' : '+18% revenue, reputation +2 a week',
            hidden: (s: GameState) => !owned(s, def.id) || (owned(s, def.id)?.marketing ?? 0) === m,
            unavailableReason: () => null,
            resolve: () => ({ hours: 1, mode: 'awake' as const, effects: {}, text: m === 0 ? 'You cancel the ads.' : 'Posters, flyers and a jingle that gets stuck in people\'s heads.' }),
          })),
        ]),
    {
      id: `biz_sell_${def.id}`,
      category: 'business',
      icon: '🪧',
      label: `Sell the ${def.name.toLowerCase()}`,
      hint: 'Price depends on its reputation',
      confirm: (s) => [`You get $${businessValue(def, owned(s, def.id)!).toLocaleString()} for it, and it's gone for good.`],
      hidden: (s) => !owned(s, def.id),
      unavailableReason: () => null,
      resolve: (s) => {
        const value = businessValue(def, owned(s, def.id)!);
        return {
          hours: 3,
          mode: 'awake',
          effects: { money: value, needs: { mood: -5 } },
          text: `You sell the ${def.name.toLowerCase()} for $${value.toLocaleString()}.`,
        };
      },
    },
  ];
}

export const BUSINESS_ACTIONS: ActionDef[] = BUSINESSES.flatMap(actionsFor);

/** After an action resolves: apply the business-list changes it implies.
 *  (Kept out of Effects because the list holds structured records.) */
export function afterBusinessAction(s: GameState, actionId: string): GameState {
  const m = actionId.match(/^biz_(buy|work|manager|fire_manager|sell|more|grow|hire|fire_staff|price_cheap|price_normal|price_premium|mkt_0|mkt_1|mkt_2)_(.+)$/);
  if (!m) return s;
  const [, kind, id] = m;
  const b = owned(s, id);
  if (kind.startsWith('price_') && b) return update(s, id, { price: kind.slice(6) as OwnedBusiness['price'] });
  if (kind.startsWith('mkt_') && b) return update(s, id, { marketing: Number(kind.slice(4)) });
  switch (kind) {
    case 'more':
      return b ? update(s, id, { units: (b.units ?? 1) + 1 }) : s;
    case 'grow':
      return b ? update(s, id, { size: (b.size ?? 1) + 1 }) : s;
    case 'hire':
      return b ? update(s, id, { staff: (b.staff ?? 0) + 1 }) : s;
    case 'fire_staff':
      return b ? update(s, id, { staff: Math.max(0, (b.staff ?? 0) - 1) }) : s;
    case 'buy':
      return { ...s, businesses: [...s.businesses, { id, reputation: 40, boughtDay: s.day, manager: false, daysWorked: 0, lastWorkedDay: 0 }] };
    case 'work': {
      const b = owned(s, id)!;
      // Shifts start 7–14 and last 8 hours, so they always end the same day.
      // Every second day worked adds a point of reputation.
      const rep = b.daysWorked % 2 === 1 ? 1 : 0;
      return update(s, id, { daysWorked: b.daysWorked + 1, lastWorkedDay: s.day, reputation: Math.min(100, b.reputation + rep) });
    }
    case 'manager':
      return update(s, id, { manager: true });
    case 'fire_manager':
      return update(s, id, { manager: false });
    case 'sell':
      return { ...s, businesses: s.businesses.filter((b) => b.id !== id) };
  }
  return s;
}

// ---------- Things that happen ----------

/** About one week in ten, something happens at a business. */
function businessEvent(s: GameState, def: BusinessDef, b: OwnedBusiness): GameState {
  const roll = dayRoll(s.day, 600 + def.price % 113);
  if (roll > 0.1) return s;
  const pick = Math.floor(dayRoll(s.day, 601 + def.price % 89) * 6);
  const name = def.name.toLowerCase();
  const size = b.size ?? 1;
  const say = (st: GameState, text: string) => log(st, `${def.icon} ${text}`, 'event');
  const rep = (delta: number) => update(s, b.id, { reputation: Math.max(0, Math.min(100, b.reputation + delta)) });
  if (isRental(def)) {
    if (pick < 3) {
      const cost = def.costs * 2 * (b.units ?? 1);
      return say({ ...s, money: Math.max(0, s.money - cost) }, `A burst pipe at your ${name}. Plumber, water damage: −$${cost.toLocaleString()}.`);
    }
    return say(rep(3), `Your tenants at the ${name} renew for another year and send a thank-you card.`);
  }
  switch (pick) {
    case 0:
      return say(rep(8), `Someone posts about your ${name} and it goes viral. The queue is out the door.`);
    case 1:
      return say(rep((b.marketing ?? 0) > 0 ? -3 : -8), `A one-star review of your ${name} gets shared everywhere.${(b.marketing ?? 0) > 0 ? ' Your ads soften the blow.' : ''}`);
    case 2: {
      const cash = Math.round(def.revenue * 0.5 * size);
      return say({ ...s, money: s.money + cash }, `A huge one-off order for your ${name}: +$${cash.toLocaleString()}.`);
    }
    case 3:
      if ((b.price ?? 'normal') === 'cheap' && !b.manager) {
        const fine = Math.round(def.revenue * 0.2 * size);
        return say({ ...s, money: Math.max(0, s.money - fine) }, `An inspector finds corners cut at your ${name}. Fine: −$${fine.toLocaleString()}.`);
      }
      return say(rep(2), `An inspection at your ${name}: spotless. They put the certificate in the window.`);
    case 4:
      if ((b.staff ?? 0) > 0) {
        const lost = Math.round(def.revenue * 0.1 * size);
        return say({ ...s, money: Math.max(0, s.money - lost) }, `An employee at your ${name} was skimming the till: −$${lost.toLocaleString()}. You let them go.`);
      }
      return say(rep(3), `A regular at your ${name} brings all their friends.`);
    default:
      return say(rep((b.marketing ?? 0) > 0 ? -2 : -5), `A competitor opens across the street from your ${name}.${(b.marketing ?? 0) > 0 ? ' Your ads keep most customers loyal.' : ''}`);
  }
}

/** Monday midnight: the week's results. */
export function processBusinessesAtMidnight(s: GameState): GameState {
  if ((s.day - 1) % 7 !== 0 || s.businesses.length === 0) return s;
  let st = s;
  for (const b of s.businesses) {
    const def = BUSINESSES.find((d) => d.id === b.id);
    if (!def) continue;
    const luck = 0.8 + dayRoll(st.day, 400 + def.price % 97) * 0.4;
    const week = businessWeek(st, def, b, luck);
    const worked = b.daysWorked >= 2;
    const cared = week.cared;
    let profit = week.profit;
    if (profit > 0) profit -= Math.round(profit * BUSINESS_TAX);
    // Reputation: a manager builds it steadily up to 75; your own hands-on work
    // builds it faster and all the way to 100. Both together is best.
    const managerGain = b.manager ? Math.max(0, Math.min(2, MANAGER_CAP - b.reputation)) : 0;
    const ownerGain = worked ? 3 : 0;
    // Choices: cheap prices win fans, premium prices need a great name to keep them;
    // marketing spreads the word.
    const price = b.price ?? 'normal';
    const priceRep = price === 'cheap' ? 1 : price === 'premium' && b.reputation < 70 ? -1 : 0;
    const marketingRep = b.marketing ?? 0;
    const staffRep = (b.staff ?? 0) > 0 && !b.manager && !worked ? 1 : 0; // staff keep it going a little
    const reputation = Math.max(
      0,
      Math.min(100, b.reputation + (cared ? Math.max(managerGain + ownerGain, b.manager ? 0 : 1) + priceRep + marketingRep : -6 + staffRep)),
    );

    if (st.money + profit < 0) {
      st = log(
        { ...st, money: 0, businesses: st.businesses.filter((x) => x.id !== b.id), tags: [...new Set([...st.tags, 'bad_credit'])] },
        `💸 Your ${def.name.toLowerCase()} can't pay its bills. Bankrupt. The creditors take everything, and your credit with it.`,
        'warning',
      );
      continue;
    }
    st = update({ ...st, money: st.money + profit }, b.id, { reputation, daysWorked: 0 });
    st = businessEvent(st, def, owned(st, b.id)!);
    st = log(
      st,
      `${def.icon} ${def.name}: ${profit >= 0 ? `+$${profit.toLocaleString()}` : `−$${(-profit).toLocaleString()}`} this week (after tax).${!cared ? ' Nobody ran it properly: reputation slips.' : ''}`,
      profit < 0 ? 'warning' : 'action',
    );
  }
  return st;
}
