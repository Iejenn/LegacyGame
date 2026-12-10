// An estate held by your surviving parent (legacy.ts): when they die, your
// share of the money, and the family house, finally come to you.

import { estateTax } from './legacy';
import { HOUSE_TAGS } from './purchases';
import type { Bill, GameState } from './types';

const log = (s: GameState, text: string): GameState => ({ ...s, log: [...s.log, { day: s.day, hour: s.hour, text, kind: 'warning' }] });

/** Lives from v0.14 started before the parent helped out (on the street with
 *  nothing): move them back home and give them their start, once. */
function startHelp(s: GameState, name: string): GameState {
  const money = s.counters.estate_money ?? 0;
  const gift = money > 0 ? Math.round(Math.min(money, Math.max(10_000, money * 0.1))) : 0;
  const home = (s.counters.estate_house_value ?? 0) > 0 && !s.tags.includes('has_address');
  const tags = home ? [...new Set([...s.tags, 'has_address', 'has_bed', 'has_shower', 'has_kitchen', 'has_power_outlet', 'lives_with_parent'])] : s.tags;
  const st: GameState = { ...s, tags, money: s.money + gift, counters: { ...s.counters, estate_start: 1, estate_money: money - gift } };
  return log(st, `🏠 ${name} calls: "${home ? 'Come home. ' : ''}${gift ? `I'm sending you $${gift.toLocaleString()} to get started.` : ''}"`);
}

/** Midnight (after family.ts): did the parent holding the estate pass away? */
export function processEstateAtMidnight(s: GameState): GameState {
  const holder = s.counters.estate_held_by;
  if (!holder) return s;
  const parent = s.people.find((p) => p.id === holder);
  if (parent) return s.counters.estate_start ? s : startHelp(s, parent.name.split(' ')[0]);

  const gross = s.counters.estate_money ?? 0;
  const tax = estateTax(gross);
  const houseValue = s.counters.estate_house_value ?? 0;
  const counters = { ...s.counters, estate_held_by: 0, estate_money: 0, estate_house_value: 0, estate_home_tier: 0 };
  let st: GameState = { ...s, money: s.money + gross - tax, counters };
  let houseText = '';
  if (houseValue > 0) {
    if (st.tags.includes('owns_house')) {
      // You already have a house: the family home is sold, your share goes to you.
      const sale = Math.round(houseValue * 0.95);
      st = { ...st, money: st.money + sale };
      houseText = ` The family house is sold: +$${sale.toLocaleString()}.`;
    } else {
      const propertyTax: Bill = {
        id: 'property_tax',
        label: 'Property tax',
        amount: Math.max(250, Math.round((houseValue * 0.0045) / 10) * 10),
        everyDays: 30,
        nextDueDay: st.day + 30,
        missed: 0,
        graceDays: 10,
        keepOnDefault: true,
        onDefaultAddTags: ['bad_credit'],
        onDefaultRemoveTags: [],
        onDefaultText: 'Unpaid property tax: the city adds penalties and your credit takes a hit.',
      };
      st = {
        ...st,
        // Your own house now, not your parent's.
        tags: [...new Set([...st.tags, ...HOUSE_TAGS])].filter((t) => t !== 'lives_with_parent'),
        bills: [...st.bills.filter((b) => !b.id.startsWith('rent') && b.id !== 'board' && b.id !== 'property_tax'), propertyTax],
        counters: { ...st.counters, house_value: houseValue, home_tier: s.counters.estate_home_tier ?? 0 },
      };
      houseText = ' The family house is yours now.';
    }
  }
  return log(st, `📜 The will is read. Your share: $${(gross - tax).toLocaleString()}${tax ? ` after $${tax.toLocaleString()} inheritance tax` : ''}.${houseText}`);
}
