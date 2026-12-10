// The heart of the game: tick(state, actionId) => new state.
// It's a pure function (no React, no globals), which means we can test it,
// replay it with a seed, and later run it on a server if we ever add
// leaderboards.

import { addMessage, eventPerson } from './wazzapp';

/** The most a thief can take in one go. */
export const STOLEN_MAX = 400;
import { getAction } from './actions';
import { isJailed, JAIL_ACTION_IDS } from './crime';
import { SLEEP_IN, sleepHours } from './housing';
import { checkMilestones } from './goals';
import { applyHabits } from './health';
import { afterBusinessAction } from './business';
import { addChild, addPerson } from './people';
import { freshFirstName } from './family';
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
  for (const key of effects.markDay ?? []) counters[key] = state.day;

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
  let withPeople = effects.addPerson ? addPerson(result, effects.addPerson) : result;
  if (effects.addChild) {
    const name = freshFirstName(withPeople, new Rng(state.day * 131 + withPeople.people.length));
    withPeople = addChild(withPeople, name, effects.addChild.age, effects.addChild.metAt, 45);
  }
  return withPeople;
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

const CHOICE_GAP_DAYS = 6;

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
    // Even small flavour events wait two weeks, so the same line doesn't repeat.
    const cooldown = storylet.cooldownDays ?? (storylet.choices ? 30 : 14);
    if (lastSeen !== undefined && state.day - lastSeen < cooldown) continue;
    if (!conditionsPass(state, storylet.when, actionId)) continue;
    if (!rng.chance(storylet.chance)) continue;

    // At most one decision every few days, so skipping time stays smooth and
    // each choice feels like a moment rather than paperwork.
    if (storylet.choices && state.day - (state.counters.last_choice_day ?? -99) < CHOICE_GAP_DAYS) continue;
    // Never pause on a choice you can't answer: at least one option must be open.
    if (storylet.choices && storylet.choices.every((c) => choiceBlocker(state, c) !== null)) continue;

    const seen = {
      ...state,
      counters: {
        ...state.counters,
        [`seen_day_${storylet.id}`]: state.day,
        ...(storylet.choices ? { last_choice_day: state.day } : {}),
      },
    };
    const marked = storylet.once ? { ...seen, tags: [...seen.tags, seenTag] } : seen;
    // Events about someone you know also land in your Wazzapp chat with them.
    const who = eventPerson(marked, storylet.text);
    const chatted = who
      ? addMessage(marked, { personId: who.id, from: 'note', text: fillNames(marked, storylet.text) })
      : marked;
    if (storylet.choices) {
      return { ...addLog(chatted, fillNames(chatted, storylet.text), 'choice'), pendingChoice: storylet.id };
    }

    let s = addLog(chatted, fillNames(chatted, storylet.text), 'event');
    s = applyEffects(s, storylet.effects);
    if (storylet.loseMoneyFraction) {
      // Thieves get what's in your pocket or cash tin, never your whole fortune:
      // at most STOLEN_MAX (the rest is in the bank).
      const stolen = Math.min(Math.floor(s.money * storylet.loseMoneyFraction), storylet.loseMoneyMax ?? STOLEN_MAX);
      // (The skip summary shows the amount next to the event itself.)
      s = { ...s, money: s.money - stolen };
    }
    return s;
  }
  return state;
}

/** Puts real names into event text: {partner}, {child}, {friend}, {pet}. */
export function fillNames(s: GameState, text: string): string {
  const pick = (roles: string[]) =>
    [...s.people].sort((a, b) => b.closeness - a.closeness).find((p) => roles.includes(p.role))?.name;
  const first = (name: string | undefined) => name?.split(' ')[0];
  return text
    .replaceAll('{parent}', first(pick(['parent'])) ?? 'your mother')
    .replaceAll('{sibling}', first(pick(['sibling'])) ?? 'your brother')
    .replaceAll('{grandparent}', first(pick(['grandparent'])) ?? 'your grandmother')
    .replaceAll('{roommate}', first(pick(['roommate'])) ?? 'your roommate')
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
  // Your answer goes in their chat (if the event was about someone).
  const who = storylet ? eventPerson(state, storylet.text) : undefined;
  if (who) {
    s = addMessage(s, { personId: who.id, from: 'me', text: fillNames(s, choice.label) });
    s = addMessage(s, { personId: who.id, from: 'note', text: fillNames(s, outcome.text) });
  }
  s = applyEffects(s, outcome.effects);
  if (s.needs.health === 0) s = killPlayer(s, 'Your body finally gave out.');
  if (s.alive) s = checkMilestones(s);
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
  // In jail, only the jail actions work (serve time, work out, join a crew, escape).
  if (isJailed(state) && !JAIL_ACTION_IDS.includes(actionId)) return unchanged;

  const rng = new Rng(state.rngState);
  const before = state.needs;
  const resolved = action.resolve(state, rng);
  // The alarm clock cuts any sleep short.
  // A real bed (home, shelter, motel, a friend's couch): sleep until the alarm or morning (housing.ts).
  const hours = resolved.mode === 'sleeping' ? sleepHours(state, resolved.hours, SLEEP_IN.includes(actionId)) : resolved.hours;
  const outcome =
    hours === resolved.hours ? resolved : { ...resolved, hours, text: `${resolved.text} Your alarm wakes you at ${(state.hour + hours) % 24}:00.` };

  let s = addLog(state, outcome.text, 'action');
  if (outcome.before) s = applyEffects(s, outcome.before);
  s = passHours(s, outcome.hours, outcome.mode);
  s = applyHabits(s, actionId); // smoking, drinking, junk food, exercise, shifts

  let actionMoney = 0;
  if (s.alive) {
    const moneyBefore = s.money;
    s = applyEffects(s, outcome.effects);
    s = afterBusinessAction(s, actionId);
    actionMoney = s.money - moneyBefore;
    s = rollStorylet(s, actionId, rng);
    if (s.needs.health === 0) s = killPlayer(s, 'Your body finally gave out.');
    if (s.alive) s = checkMilestones(s);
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
        // Name every empty need, not just the first one.
        const empty = [s.needs.food === 0 && 'Food', s.needs.energy === 0 && 'Energy'].filter(Boolean);
        const fix = [s.needs.food === 0 && 'eat', s.needs.energy === 0 && 'sleep'].filter(Boolean).join(' and ');
        const cause = empty.length
          ? `${empty.join(' and ')} ${empty.length > 1 ? 'are' : 'is'} at 0: you lose health every hour until you ${fix}.`
          : 'Rest, eat well, or see a doctor.';
        s = addLog(s, `⚠️ Health ${level === 30 ? 'critical' : 'falling'} (${s.needs.health}). ${cause}`, 'warning');
      }
    }
  }

  return { state: { ...s, log: capLog(s.log), rngState: rng.state }, actionMoney };
}
