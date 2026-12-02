// The heart of the game: tick(state, actionId) => new state.
// It's a pure function (no React, no globals), which means we can test it,
// replay it with a seed, and later run it on a server if we ever add
// leaderboards.

import { getAction } from './actions';
import { isJailed } from './crime';
import { afterBusinessAction } from './business';
import { addPerson } from './people';
import { conditionsPass } from './conditions';
import { getItem, getStorylet, STORYLETS } from './content';
import { addNeeds, killPlayer, passHours } from './needs';
import { Rng } from './rng';
import type { ChoiceDef, Effects, GameState, LogEntry, NeedKey } from './types';

const LOW_NEED_WARNING = 20;

export const NEED_WARNINGS: Record<NeedKey, string> = {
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

  const boughtDays: Record<string, number> = {};
  for (const id of effects.addItems ?? []) {
    inventory.push(id);
    boughtDays[`bought_${id}`] = state.day; // for wear and tear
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

  // Quick learner trait: every bit of skill xp counts 25% more.
  const learnRate = state.tags.includes('trait_quick_learner') ? 1.25 : 1;
  const skills = { ...state.skills };
  for (const [skill, xp] of Object.entries(effects.addSkillXp ?? {})) {
    skills[skill] = (skills[skill] ?? 0) + Math.round(xp * learnRate);
  }

  const counters = { ...state.counters, ...boughtDays };
  for (const [key, delta] of Object.entries(effects.counters ?? {})) {
    counters[key] = Math.max(0, (counters[key] ?? 0) + delta);
    if (key.startsWith('fame_')) counters[key] = Math.min(100, counters[key]);
  }

  const next: GameState = {
    ...state,
    money: Math.max(0, state.money + (effects.money ?? 0)),
    needs: addNeeds(state.needs, effects.needs ?? {}),
    tags,
    inventory,
    bills,
    skills,
    counters,
    job: applyJobEffects(state, effects),
    lastJobSearch: effects.markJobSearch
      ? { ...state.lastJobSearch, [effects.markJobSearch]: state.day }
      : state.lastJobSearch,
    leads: [
      ...state.leads.filter((l) => !(effects.removeLeads ?? []).includes(l.careerId)),
      ...(effects.addLeads ?? []),
    ],
  };
  let result = next;
  if (effects.closeness) {
    const { roles, delta } = effects.closeness;
    result = {
      ...result,
      people: result.people.map((p) =>
        roles.includes(p.role) ? { ...p, closeness: Math.max(0, Math.min(100, p.closeness + delta)), lastSeenDay: state.day } : p,
      ),
    };
  }
  return effects.addPerson ? addPerson(result, effects.addPerson) : result;
}

function applyJobEffects(state: GameState, effects: Effects): GameState['job'] {
  let job = effects.setJob !== undefined ? effects.setJob : state.job;
  if (job && effects.jobChange) {
    const { addWages, ...fields } = effects.jobChange;
    job = { ...job, ...fields, unpaidWages: job.unpaidWages + (addWages ?? 0) };
  }
  if (job && effects.performanceDelta) {
    job = { ...job, performance: Math.max(0, Math.min(100, job.performance + effects.performanceDelta)) };
  }
  return job;
}

/** Fires at most one storylet per action, so events stay readable.
 *  Storylets with choices pause the game until you answer. */
function rollStorylet(state: GameState, actionId: string, rng: Rng): GameState {
  // Start at a random point so no storylet always gets the first chance.
  const offset = rng.int(0, STORYLETS.length - 1);
  for (let k = 0; k < STORYLETS.length; k++) {
    const storylet = STORYLETS[(offset + k) % STORYLETS.length];
    const seenTag = `seen_${storylet.id}`;
    if (storylet.once && state.tags.includes(seenTag)) continue;
    const lastSeen = state.counters[`seen_day_${storylet.id}`];
    const cooldown = storylet.cooldownDays ?? (storylet.choices ? 30 : 0);
    if (lastSeen !== undefined && state.day - lastSeen < cooldown) continue;
    if (!conditionsPass(state, storylet.when, actionId)) continue;
    if (!rng.chance(storylet.chance)) continue;

    // Never pause on a choice you can't answer: at least one option must be open.
    if (storylet.choices && storylet.choices.every((c) => choiceBlocker(state, c) !== null)) continue;

    const seen = { ...state, counters: { ...state.counters, [`seen_day_${storylet.id}`]: state.day } };
    const marked = storylet.once ? { ...seen, tags: [...seen.tags, seenTag] } : seen;
    if (storylet.choices) {
      return { ...addLog(marked, fillNames(marked, storylet.text), 'choice'), pendingChoice: storylet.id };
    }

    let s = addLog(marked, fillNames(marked, storylet.text), 'event');
    s = applyEffects(s, storylet.effects);
    if (storylet.loseMoneyFraction) {
      s = { ...s, money: Math.floor(s.money * (1 - storylet.loseMoneyFraction)) };
    }
    return s;
  }
  return state;
}

/** Puts real names into event text: {partner}, {child}, {friend}, {pet}. */
export function fillNames(s: GameState, text: string): string {
  const pick = (roles: string[]) =>
    [...s.people].sort((a, b) => b.closeness - a.closeness).find((p) => roles.includes(p.role))?.name;
  return text
    .replaceAll('{partner}', pick(['spouse', 'partner', 'dating']) ?? 'your partner')
    .replaceAll('{child}', pick(['child']) ?? 'your kid')
    .replaceAll('{friend}', pick(['friend']) ?? 'a friend')
    .replaceAll('{pet}', s.tags.includes('has_dog') ? 'Biscuit' : s.tags.includes('has_cat') ? 'Smoke' : 'Nugget');
}

/** Why a choice option is locked, or null if you can pick it. */
export function choiceBlocker(state: GameState, choice: ChoiceDef): string | null {
  if (choice.requires && !conditionsPass(state, choice.requires)) return choice.requiresText ?? 'Not possible right now.';
  return null;
}

/** Answers the pending choice event. Risky options roll for success. */
export function resolveChoice(state: GameState, index: number): GameState {
  if (!state.alive || !state.pendingChoice) return state;
  const storylet = getStorylet(state.pendingChoice);
  const choice = storylet?.choices?.[index];
  if (!choice || choiceBlocker(state, choice) !== null) return state;

  const rng = new Rng(state.rngState);
  const ok = choice.chance === undefined || rng.chance(choice.chance);
  const outcome = ok || !choice.fail ? choice.success : choice.fail;

  let s: GameState = { ...state, pendingChoice: null };
  s = addLog(s, fillNames(s, `→ ${choice.label}. ${outcome.text}`), 'action');
  s = applyEffects(s, outcome.effects);
  if (s.needs.health === 0) s = killPlayer(s, 'Your body finally gave out.');
  return { ...s, log: capLog(s.log), rngState: rng.state };
}

/** Saves stay small over a long life: keep only the recent story. */
const LOG_LIMIT = 300;
function capLog(log: LogEntry[]): LogEntry[] {
  return log.length > LOG_LIMIT ? log.slice(-LOG_LIMIT) : log;
}

export function tick(state: GameState, actionId: string): GameState {
  return tickDetailed(state, actionId).state;
}

/** Like tick(), but also reports how much money the action itself made or
 *  cost (separate from bills, paydays and events that happened meanwhile).
 *  Used by skip summaries so players can see where their money went. */
export function tickDetailed(state: GameState, actionId: string): { state: GameState; actionMoney: number } {
  const unchanged = { state, actionMoney: 0 };
  if (!state.alive) return unchanged;
  // A choice event is waiting: nothing else happens until you answer it.
  if (state.pendingChoice) return unchanged;

  const action = getAction(actionId);
  if (!action) return unchanged;
  // Re-check here, not only in the UI: the engine is the source of truth.
  // Hidden actions (no lead, not enrolled, no pet...) can't be done either.
  if (action.hidden?.(state) || action.unavailableReason(state) !== null) return unchanged;
  // In jail, the only thing you can do is serve your time.
  if (isJailed(state) && actionId !== 'serve_time') return unchanged;

  const rng = new Rng(state.rngState);
  const before = state.needs;
  const outcome = action.resolve(state, rng);

  let s = addLog(state, outcome.text, 'action');
  if (outcome.before) s = applyEffects(s, outcome.before);
  s = passHours(s, outcome.hours, outcome.mode);

  let actionMoney = 0;
  if (s.alive) {
    const moneyBefore = s.money;
    s = applyEffects(s, outcome.effects);
    s = afterBusinessAction(s, actionId);
    actionMoney = s.money - moneyBefore;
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
    // Health warnings come early and say why, so death never comes out of nowhere.
    for (const level of [50, 30]) {
      if (before.health >= level && s.needs.health < level) {
        const cause =
          s.needs.food === 0 ? 'Food is at 0: you lose health every hour until you eat.'
          : s.needs.energy === 0 ? 'Energy is at 0: you lose health every hour until you sleep.'
          : 'Rest, eat well, or see a doctor.';
        s = addLog(s, `⚠️ Health ${level === 30 ? 'critical' : 'falling'} (${s.needs.health}). ${cause}`, 'warning');
      }
    }
  }

  return { state: { ...s, log: capLog(s.log), rngState: rng.state }, actionMoney };
}
