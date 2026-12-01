// One shared condition checker. Storylets use it now; careers and
// locations will use the same one later, so every system speaks the
// same "language" of requirements.

import type { Conditions, GameState, NeedKey } from './types';

export function conditionsPass(state: GameState, when: Conditions, actionId?: string): boolean {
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
      if (state.needs[key as NeedKey] <= (limit as number)) return false;
    }
  }
  if (when.hasTags && !when.hasTags.every((t) => state.tags.includes(t))) return false;
  if (when.lacksTags && when.lacksTags.some((t) => state.tags.includes(t))) return false;
  return true;
}
