// Businesses: buy one, run it, and it pays (or costs) you every week.
// Content in businesses.json.
//
// Weekly profit = revenue × reputation × world economy × luck − costs.
// Reputation rises when you work there (2+ days a week) or have a manager,
// and falls when you neglect it. A manager costs money but lets you skip
// ahead without the business sliding. If a bad week leaves you unable to
// cover the loss, the business goes bankrupt (and so does your credit).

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
  return Math.round(def.price * (0.4 + (b.reputation / 100) * 0.8));
}

/** Expected weekly profit at the current reputation (no luck), for the UI. */
export function expectedProfit(s: GameState, def: BusinessDef, b: OwnedBusiness): number {
  const revenue = def.revenue * repFactor(b.reputation) * worldMod(s, 'business');
  return Math.round(revenue - def.costs - (b.manager ? def.managerCost : 0));
}

function buyBlocker(s: GameState, def: BusinessDef): string | null {
  if (owned(s, def.id)) return 'You already own one.';
  const tagsOk = (def.requiresTags ?? []).every((t) => s.tags.includes(t));
  const skillsOk = Object.entries(def.requiresSkills ?? {}).every(([k, v]) => skillLevel(s, k) >= v);
  const anyOk =
    !def.requiresAnySkill || Object.entries(def.requiresAnySkill).some(([k, v]) => skillLevel(s, k) >= v);
  if (!tagsOk) return def.requiresText;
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
      category: 'money',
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
      category: 'money',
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
      category: 'money',
      icon: '🧑‍💼',
      label: `Hire a manager for the ${def.name.toLowerCase()}`,
      hint: `$${def.managerCost.toLocaleString()}/week · runs it while you're away and builds its reputation to ${MANAGER_CAP}`,
      hidden: (s) => !owned(s, def.id) || !!owned(s, def.id)?.manager,
      unavailableReason: () => null,
      resolve: () => ({ hours: 2, mode: 'awake', effects: {}, text: `You hire a manager for the ${def.name.toLowerCase()}.` }),
    },
    {
      id: `biz_fire_manager_${def.id}`,
      category: 'money',
      icon: '👋',
      label: `Let the ${def.name.toLowerCase()} manager go`,
      hint: `Save $${def.managerCost.toLocaleString()}/week · you'll have to work there yourself`,
      hidden: (s) => !owned(s, def.id)?.manager,
      unavailableReason: () => null,
      resolve: () => ({ hours: 1, mode: 'awake', effects: {}, text: 'You let the manager go. It is all on you now.' }),
    },
    {
      id: `biz_sell_${def.id}`,
      category: 'money',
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
  const m = actionId.match(/^biz_(buy|work|manager|fire_manager|sell)_(.+)$/);
  if (!m) return s;
  const [, kind, id] = m;
  switch (kind) {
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

/** Monday midnight: the week's results. */
export function processBusinessesAtMidnight(s: GameState): GameState {
  if ((s.day - 1) % 7 !== 0 || s.businesses.length === 0) return s;
  let st = s;
  for (const b of s.businesses) {
    const def = BUSINESSES.find((d) => d.id === b.id);
    if (!def) continue;
    const luck = 0.8 + dayRoll(st.day, 400 + def.price % 97) * 0.4;
    const effort = b.manager ? 1 : 1 + Math.min(b.daysWorked, 5) * 0.02;
    const worked = b.daysWorked >= 2;
    const cared = b.manager || worked;
    const revenue = def.revenue * repFactor(b.reputation) * worldMod(st, 'business') * luck * effort * (cared ? 1 : NEGLECT);
    const costs = def.costs + (b.manager ? def.managerCost : 0);
    let profit = Math.round(revenue - costs);
    if (profit > 0) profit -= Math.round(profit * BUSINESS_TAX);
    // Reputation: a manager builds it steadily up to 75; your own hands-on work
    // builds it faster and all the way to 100. Both together is best.
    const managerGain = b.manager ? Math.max(0, Math.min(2, MANAGER_CAP - b.reputation)) : 0;
    const ownerGain = worked ? 3 : 0;
    const reputation = Math.max(0, Math.min(100, b.reputation + (cared ? Math.max(managerGain + ownerGain, b.manager ? 0 : 1) : -6)));

    if (st.money + profit < 0) {
      st = log(
        { ...st, money: 0, businesses: st.businesses.filter((x) => x.id !== b.id), tags: [...new Set([...st.tags, 'bad_credit'])] },
        `💸 Your ${def.name.toLowerCase()} can't pay its bills. Bankrupt. The creditors take everything, and your credit with it.`,
        'warning',
      );
      continue;
    }
    st = update({ ...st, money: st.money + profit }, b.id, { reputation, daysWorked: 0 });
    st = log(
      st,
      `${def.icon} ${def.name}: ${profit >= 0 ? `+$${profit.toLocaleString()}` : `−$${(-profit).toLocaleString()}`} this week (after tax).${!cared ? ' Nobody ran it properly: reputation slips.' : ''}`,
      profit < 0 ? 'warning' : 'action',
    );
  }
  return st;
}
