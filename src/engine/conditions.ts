// One shared condition checker. Storylets use it now; careers and
// locations will use the same one later, so every system speaks the
// same "language" of requirements.

import { ageOn } from './age';
import { isJailed } from './crime';
import { dayOfMonth, monthOf, yearOf } from './calendar';
import { personAge } from './people';
import { currentWorldEvent } from './world';
import type { Conditions, GameState, NeedKey } from './types';

export function conditionsPass(state: GameState, when: Conditions, actionId?: string): boolean {
  // Jail is its own world: only jail events inside, never jail events outside.
  if (isJailed(state) !== !!when.inJail) return false;
  if (when.months && !when.months.includes(monthOf(state.day))) return false;
  if (when.monthDays && (dayOfMonth(state.day) < when.monthDays[0] || dayOfMonth(state.day) > when.monthDays[1])) return false;
  if (when.minYear && yearOf(state.day) < when.minYear) return false;
  if (
    when.partnerIs &&
    !state.people.some((p) => ['dating', 'partner', 'spouse'].includes(p.role) && p.personality && when.partnerIs!.includes(p.personality))
  )
    return false;
  if (when.employed !== undefined && !!state.job !== when.employed) return false;
  if (when.minCounter) {
    for (const [counter, min] of Object.entries(when.minCounter)) if ((state.counters[counter] ?? 0) < min) return false;
  }
  if (when.daysSince) {
    for (const [counter, days] of Object.entries(when.daysSince)) {
      const at = state.counters[counter];
      if (at === undefined || state.day - at < days) return false;
    }
  }
  if (when.minHour !== undefined && state.hour < when.minHour) return false;
  if (when.maxHour !== undefined && state.hour > when.maxHour) return false;
  if (when.afterAction && (!actionId || !when.afterAction.includes(actionId))) return false;
  if (when.minMoney !== undefined && state.money < when.minMoney) return false;

  if (when.needsBelow) {
    for (const [key, limit] of Object.entries(when.needsBelow)) {
      if (state.needs[key as NeedKey] >= (limit as number)) return false;
    }
  }
  if (when.needsAbove) {
    for (const [key, limit] of Object.entries(when.needsAbove)) {
      // "Energy 30+" means 30 is enough, so this is inclusive.
      if (state.needs[key as NeedKey] < (limit as number)) return false;
    }
  }
  if (when.hasTags && !when.hasTags.every((t) => state.tags.includes(t))) return false;
  if (when.lacksTags && when.lacksTags.some((t) => state.tags.includes(t))) return false;
  if (when.hasRole && !state.people.some((p) => when.hasRole!.includes(p.role))) return false;
  if (
    when.minCloseness !== undefined &&
    !state.people.some((p) => (when.hasRole ?? ['friend']).includes(p.role) && p.closeness >= when.minCloseness!)
  )
    return false;
  if (when.lacksRole && state.people.some((p) => when.lacksRole!.includes(p.role))) return false;
  if (when.minAge !== undefined && ageOn(state, state.day) < when.minAge) return false;
  if (when.maxAge !== undefined && ageOn(state, state.day) > when.maxAge) return false;
  if (when.worldEvent && currentWorldEvent(state)?.id !== when.worldEvent) return false;
  if (when.childAge) {
    const [min, max] = when.childAge;
    const ok = state.people.some((p) => p.role === 'child' && personAge(state, p) >= min && personAge(state, p) <= max);
    if (!ok) return false;
  }
  return true;
}
