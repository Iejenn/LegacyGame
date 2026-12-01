// The heart of the game: tick(state, actionId) => new state.
// It's a pure function (no React, no globals), which means we can test it,
// replay it with a seed, and later run it on a server if we ever add
// leaderboards.

import { getAction } from './actions';
import { conditionsPass } from './conditions';
import { getItem, STORYLETS } from './content';
import { addNeeds, killPlayer, passHours } from './needs';
import { Rng } from './rng';
import type { Effects, GameState, LogEntry, NeedKey } from './types';

const LOW_NEED_WARNING = 20;

const NEED_WARNINGS: Record<NeedKey, string> = {
  food: 'You are starving. Find food soon.',
  energy: 'You are exhausted. You need sleep.',
  hygiene: 'You smell. People are keeping their distance.',
  health: 'You feel seriously ill.',
  mood: 'You feel hopeless.',
};

function addLog(state: GameState, text: string, kind: LogEntry['kind']): GameState {
  return { ...state, log: [...state.log, { day: state.day, hour: state.hour, text, kind }] };
}

/** Applies money/needs/tags/items. Items automatically grant their tags. */
export function applyEffects(state: GameState, effects: Effects): GameState {
  let tags = [...state.tags];
  let inventory = [...state.inventory];

  for (const id of effects.addItems ?? []) {
    inventory.push(id);
    for (const tag of getItem(id)?.grants ?? []) if (!tags.includes(tag)) tags.push(tag);
  }
  for (const id of effects.removeItems ?? []) {
    inventory = inventory.filter((i) => i !== id);
    const granted = getItem(id)?.grants ?? [];
    tags = tags.filter((t) => !granted.includes(t));
  }
  for (const tag of effects.addTags ?? []) if (!tags.includes(tag)) tags.push(tag);
  tags = tags.filter((t) => !(effects.removeTags ?? []).includes(t));

  const bills = [
    ...state.bills.filter((b) => !(effects.removeBills ?? []).includes(b.id)),
    ...(effects.addBills ?? []),
  ];

  const skills = { ...state.skills };
  for (const [skill, xp] of Object.entries(effects.addSkillXp ?? {})) {
    skills[skill] = (skills[skill] ?? 0) + xp;
  }

  return {
    ...state,
    money: Math.max(0, state.money + (effects.money ?? 0)),
    needs: addNeeds(state.needs, effects.needs ?? {}),
    tags,
    inventory,
    bills,
    skills,
    job: applyJobEffects(state, effects),
    lastJobSearch: effects.markJobSearch
      ? { ...state.lastJobSearch, [effects.markJobSearch]: state.day }
      : state.lastJobSearch,
    leads: [
      ...state.leads.filter((l) => !(effects.removeLeads ?? []).includes(l.careerId)),
      ...(effects.addLeads ?? []),
    ],
  };
}

function applyJobEffects(state: GameState, effects: Effects): GameState['job'] {
  let job = effects.setJob !== undefined ? effects.setJob : state.job;
  if (job && effects.jobChange) {
    const { addWages, ...fields } = effects.jobChange;
    job = { ...job, ...fields, unpaidWages: job.unpaidWages + (addWages ?? 0) };
  }
  return job;
}

/** Fires at most one storylet per action, so events stay readable. */
function rollStorylet(state: GameState, actionId: string, rng: Rng): GameState {
  for (const storylet of STORYLETS) {
    if (!conditionsPass(state, storylet.when, actionId)) continue;
    if (!rng.chance(storylet.chance)) continue;

    let s = addLog(state, storylet.text, 'event');
    s = applyEffects(s, storylet.effects);
    if (storylet.loseMoneyFraction) {
      s = { ...s, money: Math.floor(s.money * (1 - storylet.loseMoneyFraction)) };
    }
    return s;
  }
  return state;
}

export function tick(state: GameState, actionId: string): GameState {
  if (!state.alive) return state;

  const action = getAction(actionId);
  if (!action) return state;
  // Re-check here, not only in the UI: the engine is the source of truth.
  if (action.unavailableReason(state) !== null) return state;

  const rng = new Rng(state.rngState);
  const before = state.needs;
  const outcome = action.resolve(state, rng);

  let s = addLog(state, outcome.text, 'action');
  if (outcome.before) s = applyEffects(s, outcome.before);
  s = passHours(s, outcome.hours, outcome.mode);

  if (s.alive) {
    s = applyEffects(s, outcome.effects);
    s = rollStorylet(s, actionId, rng);
    if (s.needs.health === 0) s = killPlayer(s, 'Your body finally gave out.');
  }

  // Warn only when a need *drops past* the threshold, so the log isn't spam.
  if (s.alive) {
    for (const key of Object.keys(NEED_WARNINGS) as NeedKey[]) {
      if (before[key] >= LOW_NEED_WARNING && s.needs[key] < LOW_NEED_WARNING) {
        s = addLog(s, NEED_WARNINGS[key], 'warning');
      }
    }
  }

  return { ...s, rngState: rng.state };
}
