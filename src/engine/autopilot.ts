// Skipping time: Next day / Next week / Next month.
//
// The game still simulates every hour, but a *routine* picks your actions:
// eat when hungry, work your shifts, wash, sleep in the best place you can
// afford. It stops (pauses) the moment something needs you: a choice event,
// a warning (overdue rent, no-show, getting fired), a promotion, a need
// going critical, or death.
//
// Trade-off by design: the routine never searches for jobs, applies,
// shops or takes risks. Skipping is fast, but you miss opportunities.

import { getAction } from './actions';
import { focusTalent } from './talents';
import { isWorkday } from './calendar';
import { COURSES, getCareer, getStorylet, TALENTS } from './content';
import { isJailed } from './crime';
import { weeklyLivingCosts } from './economy';
import { MOTEL_PRICE, ROOM_DEPOSIT, ROOM_RENT } from './housing';

// Homeless: keep this much aside for a room before spending on motels.
const ROOM_SAVINGS = ROOM_RENT + ROOM_DEPOSIT + 300;
import { balance, moveMoney } from './money';
import { NEED_WARNINGS, choiceBlocker, resolveChoice, tickDetailed } from './tick';
import type { GameState, LogEntry, SkipReport } from './types';

export type SkipLength = 'day' | 'week' | 'month' | 'year';

const SKIP_DAYS: Record<SkipLength, number> = { day: 1, week: 7, month: 30, year: 365 };
const WAKE_HOUR = 6;

const can = (s: GameState, id: string) => {
  const a = getAction(id);
  return !!a && !a.hidden?.(s) && a.unavailableReason(s) === null;
};

/** Money to keep aside for bills due in the next week. */
function billsReserve(s: GameState): number {
  // Overdue bills count double: they're what gets you evicted.
  const bills = s.bills
    .filter((b) => b.nextDueDay <= s.day + 7 || b.missed > 0)
    .reduce((sum, b) => sum + b.amount * (b.missed > 0 ? 2 : 1), 0);
  return bills + weeklyLivingCosts(s).reduce((sum, c) => sum + c.amount, 0);
}

/** Best place to sleep right now. Never spends rent money on a motel. */
function bestSleep(s: GameState): string | null {
  const options = ['sleep_room', 'sleep_couch', 'sleep_car', 'sleep_shelter'];
  // Motel only when money is no worry: never with your rent or room savings.
  const saving = s.tags.includes('has_address') ? billsReserve(s) + 60 : ROOM_SAVINGS;
  if (s.money >= MOTEL_PRICE + saving) options.splice(3, 0, 'sleep_motel');
  options.push('sleep_rough');
  return options.find((id) => can(s, id)) ?? null;
}

/** Hours until your next shift should start (null = no job / not soon). */
function hoursUntilShift(s: GameState): number | null {
  if (!s.job) return null;
  const career = getCareer(s.job.careerId);
  if (!career) return null;
  for (let ahead = 0; ahead <= 1; ahead++) {
    const day = s.day + ahead;
    if (!isWorkday(day) || s.job.lastShiftDay === day) continue;
    const hours = ahead * 24 + career.shift.onTimeBy - s.hour;
    if (hours > 0) return hours;
  }
  return null;
}

/** No job and not much money: the street jobs (day labour, begging) are worth it.
 *  Someone with savings, a business or a pension-like pile of money doesn't beg. */
function needsCash(s: GameState): boolean {
  return !s.job && s.money < 2000 && s.businesses.length === 0 && !s.tags.includes('retired');
}

/** Enrolled, a weekday, and today's class (18:00) is still to come: keep the
 *  evening free and your energy up for it. */
function classLater(s: GameState): boolean {
  if (!isWorkday(s.day) || s.hour >= 18) return false;
  return COURSES.some((c) => s.tags.includes(`enrolled_${c.id}`) && s.counters[`class_day_${c.id}`] !== s.day);
}

/** The routine: what you'd sensibly do this hour on autopilot. */
export function routineAction(s: GameState): string {
  const n = s.needs;
  const bedtime = s.hour >= 22 || s.hour < 4;
  const shelterTime = !s.tags.includes('has_address') && !(s.counters.couch_nights > 0) && s.hour >= 18;

  if (isJailed(s)) return 'serve_time';
  // Breakfast before a shift when there's still an hour to spare: a shift
  // burns ~40 food, so starting it half-empty means starving by the afternoon.
  const onTimeBy = s.job ? getCareer(s.job.careerId)?.shift.onTimeBy : undefined;
  if (n.food < 60 && onTimeBy !== undefined && s.hour < onTimeBy && can(s, 'work_shift')) {
    if (can(s, 'cook_home')) return 'cook_home';
    if (can(s, 'eat_cheap')) return 'eat_cheap';
  }
  // Otherwise don't miss a shift for breakfast: work first unless you're starving.
  if (n.food >= 15 && can(s, 'work_shift')) return 'work_shift';
  // Probation check-ins are part of the routine (after work): missing one means jail.
  if (can(s, 'probation_checkin')) return 'probation_checkin';
  // Low health: a doctor if you can spare the money, and keep fed so the body
  // heals (health only recovers with food above 50 and energy above 30).
  const sick = n.health < 40;
  const doctorCost = s.tags.includes('has_health_insurance') ? 8 : 80;
  if (sick && s.money >= doctorCost + billsReserve(s) && can(s, 'see_doctor')) return 'see_doctor';
  // Shift coming up? Eat beforehand so you don't work hungry.
  const preShift = s.job && s.hour >= 4 && s.hour < 9;
  if (n.food < 45 || (preShift && n.food < 70) || (sick && n.food < 60)) {
    if (can(s, 'cook_home')) return 'cook_home';
    // Groceries are ~$3.60 a meal vs $6 for fast food: shop, then cook.
    if (can(s, 'buy_groceries')) return 'buy_groceries';
    if (s.money < 40 && can(s, 'soup_kitchen')) return 'soup_kitchen';
    if (can(s, 'eat_cheap')) return 'eat_cheap';
    if (n.food < 20 && can(s, 'dumpster_dive')) return 'dumpster_dive';
  }
  // Keep groceries stocked. It's the cheapest way to eat, so it isn't held
  // back by the rent reserve: skipping it means fast food, which costs more.
  if ((s.counters.groceries ?? 0) < 2 && s.money >= 45 && can(s, 'buy_groceries')) {
    return 'buy_groceries';
  }
  // No job: the 6–9 pickup is the best honest money, so it comes before chores.
  if (needsCash(s) && n.energy >= 40 && n.food >= 15 && can(s, 'day_labour')) return 'day_labour';
  if (can(s, 'work_shift')) return 'work_shift';
  // Enrolled? The routine goes to class — it's part of your schedule.
  // Every course (the degree variants too), even when you're a bit tired: going
  // to class is the whole point of enrolling, and skipping should get you there.
  const lesson = COURSES.map((c) => `class_${c.id}`).find((id) => can(s, id));
  if (lesson) return lesson;
  // Tired before class? A nap, not a full night that sleeps through it.
  if (classLater(s) && n.energy < 30 && s.hour >= 12 && s.hour < 17) return can(s, 'nap_home') ? 'nap_home' : 'wait';
  // Don't start an 8-hour sleep that runs past your next shift's start,
  // unless you're truly running on empty.
  const untilShift = hoursUntilShift(s);
  const sleepWouldMissShift = untilShift !== null && untilShift < 8 && n.energy > 15;
  if ((n.energy < 25 || bedtime) && !sleepWouldMissShift) {
    const sleep = bestSleep(s);
    if (sleep) return sleep;
  }
  // Get to the shelter early, before the beds run out.
  if (shelterTime && can(s, 'sleep_shelter') && n.energy <= 85) return 'sleep_shelter';
  if (n.hygiene < 50 && can(s, 'shower_home')) return 'shower_home';
  if (n.hygiene < 50 && can(s, 'wash')) return 'wash';
  if (s.tags.includes('worn_clothes') && s.money >= 60 + billsReserve(s) && can(s, 'buy_clothes')) return 'buy_clothes';
  if (needsCash(s) && can(s, 'day_labour')) return 'day_labour';
  // About to have a shift? Wait for it instead of wandering off.
  if (s.job && s.hour >= 4 && s.hour < 9 && !can(s, 'work_shift')) return 'wait';
  // Your focus talent (Talent app ⭐): practised twice a day while you skip.
  const focus = focusTalent(s);
  if (focus && !sick && !classLater(s) && s.hour >= 9 && s.hour <= 21 && n.energy >= 25 && n.food >= 25) {
    const sameDay = s.counters[`practice_day_${focus.id}`] === s.day;
    const done = sameDay ? (s.counters[`practice_count_${focus.id}`] ?? 0) : 0;
    if (done < 2 && can(s, `practice_${focus.id}`)) return `practice_${focus.id}`;
  }
  // An evening (before begging takes it): practise your favourite talent once a day, so hobbies keep growing while you skip.
  if (!focus && !sick && !classLater(s) && s.hour >= 15 && s.hour <= 20 && n.energy >= 55 && n.food >= 30) {
    const favourite = TALENTS.filter((t) => (s.skills[t.skill] ?? 0) > 0 && s.counters[`practice_day_${t.id}`] !== s.day)
      .sort((a, b) => (s.skills[b.skill] ?? 0) - (s.skills[a.skill] ?? 0))
      .find((t) => can(s, `practice_${t.id}`));
    if (favourite) return `practice_${favourite.id}`;
  }
  // Retired (or simply well off without a job): days for hobbies, walks and friends.
  if (!s.job && !needsCash(s) && !sick && s.hour >= 9 && s.hour <= 21) {
    const hobby = TALENTS.filter((t) => (s.skills[t.skill] ?? 0) > 0)
      .sort((a, b) => (s.skills[b.skill] ?? 0) - (s.skills[a.skill] ?? 0))
      .find((t) => n.energy >= 40 && (s.counters[`practice_day_${t.id}`] ?? 0) !== s.day && can(s, `practice_${t.id}`));
    if (hobby) return `practice_${hobby.id}`;
    if (s.hour >= 19 && n.energy >= 40 && (s.counters.bar_day ?? 0) !== s.day && can(s, 'go_out_bar')) return 'go_out_bar';
    if (n.energy >= 30 && s.hour <= 18 && can(s, 'walk_park')) return 'walk_park';
    if (n.energy >= 30 && can(s, 'library')) return 'library';
  }
  // Begging is for the street: someone with a home (even at their parents') doesn't sit with a cardboard sign.
  if (needsCash(s) && !s.tags.includes('has_address') && s.hour >= 8 && s.hour < 20 && n.energy > 30) return 'beg';
  // A healthy routine: a run on free afternoons keeps you fit (health.ts).
  if (!sick && !classLater(s) && s.counters.ran_day !== s.day && n.energy >= 60 && s.hour >= 7 && s.hour <= 19 && can(s, 'go_running')) return 'go_running';
  return 'wait';
}

/** Low health only pauses a skip when it gets worse than it was when you pressed
 *  the button (drops under 40, then 20, then 10). Otherwise a skip started at
 *  health 30 would stop every single hour, even while you're recovering. */
const healthAlarm = (start: number, now: number) =>
  [40, 20, 10].some((line) => now < line && start >= line)
    ? `Your health is getting dangerously low (${Math.round(now)}). Eat, sleep somewhere safe, or see a doctor.`
    : null;

export function pauseReason(entries: LogEntry[], s: GameState, startHealth = 100): string | null {
  if (!s.alive) return 'You died.';
  if (s.pendingChoice) return 'Something needs your decision.';
  // Out of jail: stop so you can pick up your life again.
  if (entries.some((e) => e.text.startsWith('Released.'))) return "You're out of jail.";
  // Inside, bill notices can't be acted on, so they don't stop the skip.
  // You'll see the consequences in the log when you get out.
  if (isJailed(s)) return healthAlarm(startHealth, s.needs.health);
  // Hungry/tired/smelly/sad warnings are the routine's job to handle; anything
  // else (overdue rent, no-shows, getting fired, illness) needs you. Starving
  // with no money is checked separately below.
  const routine = [NEED_WARNINGS.food, NEED_WARNINGS.energy, NEED_WARNINGS.hygiene, NEED_WARNINGS.mood];
  const warning = entries.find((e) => e.kind === 'warning' && !routine.includes(e.text));
  if (warning) return warning.text;
  const promo = entries.find((e) => e.text.includes('Promotion!'));
  if (promo) return 'You got promoted!';
  const big = entries.find((e) => /^(👶|🎓)/.test(e.text));
  if (big) return big.text.startsWith('👶') ? 'Your baby is born!' : 'You graduated!';
  const health = healthAlarm(startHealth, s.needs.health);
  if (health) return health;
  const canEat = ['cook_home', 'eat_cheap', 'soup_kitchen', 'dumpster_dive'].some((id) => can(s, id));
  if (s.needs.food < 15 && !canEat && s.money < 6) return "You're starving and can't afford food.";
  return null;
}

/** Cash running low? Dip into savings, then the index fund, then crypto,
 *  so a skip never leaves you starving with money in the bank. */
/** The skip's story, short: repeats merged, biggest money first, then warnings. */
export function rankMoments(entries: LogEntry[], moneyOf: Map<LogEntry, number>) {
  const merged = new Map<string, { text: string; money: number; count: number; warning: boolean }>();
  for (const e of entries) {
    const m = merged.get(e.text) ?? { text: e.text, money: 0, count: 0, warning: e.kind === 'warning' };
    m.money += moneyOf.get(e) ?? 0;
    m.count++;
    merged.set(e.text, m);
  }
  return [...merged.values()].sort((a, b) => Math.abs(b.money) - Math.abs(a.money) || Number(b.warning) - Number(a.warning) || b.count - a.count);
}

/** Add money to one line of the skip ledger. */
function book(s: GameState, key: string, amount: number): GameState {
  if (!amount) return s;
  const ledger = s.ledger ?? {};
  return { ...s, ledger: { ...ledger, [key]: (ledger[key] ?? 0) + amount } };
}
const ledgerTotal = (s: GameState) => Object.values(s.ledger ?? {}).reduce((n, v) => n + v, 0);

/** Which summary line the routine's own money goes on, by the action's app. */
function routineKey(id: string): string {
  const cat = getAction(id)?.category;
  if (cat === 'street') return 'odd';
  if (cat === 'activities') return 'fun';
  if (cat === 'talent') return 'hobbies';
  if (cat === 'shop') return 'shopping';
  if (cat === 'business') return 'business';
  if (cat === 'study') return 'school';
  if (cat === 'crime') return 'crime';
  if (cat === 'work') return 'pay';
  return 'daily'; // food, care, home and the rest of daily life
}

function topUpCash(s: GameState): GameState {
  const needed = billsReserve(s) + 60;
  if (s.money >= needed) return s;
  let st = s;
  for (const account of ['savings', 'index', 'crypto'] as const) {
    const short = needed + 200 - st.money;
    if (short <= 0) break;
    if (balance(st, account) > 0) st = moveMoney(st, account, -short);
  }
  return st;
}

// How the summary names each routine action.
const ROUTINE_LABELS: Record<string, string> = {
  beg: 'begged',
  nap_home: 'napped',
  walk_park: 'walked in the park',
  library: 'read at the library',
  go_out_bar: 'went out for drinks',
  ...Object.fromEntries(COURSES.map((c) => [`class_${c.id}`, `went to class (${c.name.toLowerCase()})`])),
  ...Object.fromEntries(TALENTS.map((t) => [`practice_${t.id}`, `practised ${t.skill}`])),
  day_labour: 'day labour',
  work_shift: 'worked a shift',
  eat_cheap: 'fast food',
  soup_kitchen: 'soup kitchen',
  shower_home: 'showered at home',
  dumpster_dive: 'ate from bins',
  cook_home: 'cooked at home',
  buy_groceries: 'bought groceries',
  wash: 'washed up',
  buy_clothes: 'new clothes',
  sleep_room: 'slept at home',
  sleep_car: 'slept in the car',
  sleep_couch: 'slept on a couch',
  sleep_shelter: 'night shelter',
  sleep_motel: 'motel',
  sleep_rough: 'slept on the street',
  serve_time: 'days in jail',
};
const MEALS = ['eat_cheap', 'soup_kitchen', 'dumpster_dive', 'cook_home'];

const money = (n: number) => (n === 0 ? '' : ` (${n > 0 ? '+' : '−'}$${Math.abs(n).toLocaleString()})`);

/** "Your routine: begged 9× (+$84), ate 6× (fast food 4×, soup kitchen 2×) (−$24), …" */
function describeRoutine(routine: Record<string, { count: number; money: number }>, total: number): string | null {
  const ids = Object.keys(routine);
  if (ids.length === 0) return null;
  const parts: string[] = [];
  // Meals grouped, so it's clear how you ate (and what it cost).
  const meals = MEALS.filter((id) => routine[id]);
  if (meals.length) {
    const count = meals.reduce((n, id) => n + routine[id].count, 0);
    const cost = meals.reduce((n, id) => n + routine[id].money, 0);
    const detail = meals.map((id) => `${ROUTINE_LABELS[id]} ${routine[id].count}×`).join(', ');
    parts.push(`ate ${count}× (${detail})${money(cost)}`);
  }
  for (const id of ids) {
    if (MEALS.includes(id)) continue;
    const { count, money: m } = routine[id];
    const label = ROUTINE_LABELS[id] ?? id.replaceAll('_', ' ');
    parts.push(`${label} ${count}×${money(m)}`);
  }
  // Whatever the routine didn't cause: bills, paydays, events, savings.
  const other = total - ids.reduce((n, id) => n + routine[id].money, 0);
  const otherText = other ? ` Bills, pay and events: ${other > 0 ? '+' : '−'}$${Math.abs(other).toLocaleString()}.` : '';
  return `Your routine: ${parts.join(', ')}.${otherText}`;
}

/** Fast-forwards until the target morning or until something needs you. */
/** Year skip: decisions are made for you. Picks the safe answer: an open
 *  option without a gamble, and of those the one that costs least. */
export function safeChoiceIndex(s: GameState): number {
  const storylet = s.pendingChoice ? getStorylet(s.pendingChoice) : undefined;
  const options = (storylet?.choices ?? [])
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => choiceBlocker(s, c) === null);
  if (options.length === 0) return -1;
  const cost = (c: (typeof options)[number]['c']) => (c.chance !== undefined ? 1e6 : 0) - (c.success.effects.money ?? 0);
  return [...options].sort((a, b) => cost(a.c) - cost(b.c))[0].i;
}

/** Week, month and year skips only stop for life-changing things, judged by what changed. */
function bigChange(before: GameState, after: GameState): string | null {
  if (!after.alive) return 'You died.';
  if (before.job && !after.job) return 'You lost your job.';
  if (before.tags.includes('has_address') && !after.tags.includes('has_address')) return 'You lost your home.';
  if (!isJailed(before) && isJailed(after)) return "You're in jail.";
  const kids = (g: GameState) => g.people.filter((p) => p.role === 'child').length;
  if (kids(after) > kids(before)) return 'A child joined your family!';
  const family = (g: GameState) => g.people.filter((p) => p.role === 'parent' || p.role === 'grandparent' || p.role === 'spouse').length;
  if (family(after) < family(before)) return 'Someone close to you is gone.';
  // Only when it drops under 30, not every hour it stays there.
  if (after.needs.health < 30 && before.needs.health >= 30) return 'Your health is getting dangerously low.';
  // (Worn-out gear no longer stops a skip: it's in the summary.)
  if (before.businesses.length > after.businesses.length) return 'You lost a business.';
  return null;
}

export function skip(state: GameState, length: SkipLength): GameState {
  if (!state.alive || state.pendingChoice) return state;
  const year = length === 'year';
  // A week, month or year: small decisions are made for you (the safe choice),
  // and the skip only stops for things with real impact (bigChange): losing
  // your job or home, jail, a birth, a death, your health. A day still asks.
  const decides = length !== 'day';

  const targetDay = state.day + SKIP_DAYS[length];
  const startMoney = state.money;
  // Count money by kind during the skip (needs.ts fills the ledger at midnight).
  let s: GameState = { ...state, ledger: {} };
  const happened: LogEntry[] = [];
  // What the routine did, so the summary can explain where money went.
  const routine: Record<string, { count: number; money: number }> = {};
  // Money that came with an event, so the summary can rank what mattered most.
  const moneyOf = new Map<LogEntry, number>();
  const attach = (entries: LogEntry[], amount: number) => {
    const cause = [...entries].reverse().find((e) => e.kind === 'choice' || e.kind === 'event' || e.kind === 'warning');
    if (cause && amount) moneyOf.set(cause, (moneyOf.get(cause) ?? 0) + amount);
  };
  let reason: string | null = null;

  // Hard cap so a bug can never freeze the game.
  for (let i = 0; i < (year ? 20000 : 2000); i++) {
    if (s.day > targetDay || (s.day === targetDay && s.hour >= WAKE_HOUR)) break;
    // Money moved from savings into cash isn't income: show it as its own line.
    const beforeTopUp = s.money;
    s = topUpCash(s);
    s = book(s, 'savings', s.money - beforeTopUp);
    const lastBefore = s.log[s.log.length - 1];
    let id = routineAction(s);
    let result = tickDetailed(s, id);
    if (result.state === s) {
      id = 'wait'; // routine picked something unavailable
      result = tickDetailed(s, id);
    }
    // Split this hour's money: midnight steps (already in the ledger), the
    // routine's own action (by app), and the rest: events that happened.
    const midnight = ledgerTotal(result.state) - ledgerTotal(s);
    const eventsMoney = result.state.money - s.money - midnight - result.actionMoney;
    let next = book(result.state, routineKey(id), result.actionMoney);
    next = book(next, 'events', eventsMoney);
    if (id !== 'wait') {
      const r = (routine[id] ??= { count: 0, money: 0 });
      r.count++;
      r.money += result.actionMoney;
    }
    // New entries = everything after the last entry we had (log may be capped).
    const newEntries = next.log.slice(next.log.lastIndexOf(lastBefore) + 1);
    happened.push(...newEntries);
    attach(newEntries, eventsMoney);
    if (decides) {
      // Decide for the player, then only stop for life-changing things.
      let decided = next;
      if (decided.pendingChoice) {
        const idx = safeChoiceIndex(decided);
        const label = idx >= 0 ? getStorylet(decided.pendingChoice)?.choices?.[idx].label : null;
        decided = idx >= 0 ? resolveChoice(decided, idx) : { ...decided, pendingChoice: null };
        decided = book(decided, 'events', decided.money - next.money);
        attach(newEntries, decided.money - next.money);
        if (label) decided = { ...decided, log: [...decided.log, { day: decided.day, hour: decided.hour, kind: 'event', text: `🤖 Decided for you: "${label}"` }] };
        happened.push(...decided.log.slice(decided.log.lastIndexOf(next.log[next.log.length - 1]) + 1));
      }
      // A month also stops for warnings you can act on (rent overdue, a no-show,
      // starving with no money, a promotion), just not for news and small bills.
      // Only big things stop it: no pausing for overweight, bills or news.
      reason = bigChange(s, decided);
      s = decided;
      if (reason) break;
      continue;
    }
    s = next;
    reason = pauseReason(newEntries, s, state.needs.health);
    if (reason) break;
  }

  // Keep the story readable: drop the routine's own "you did X" lines,
  // keep events, paydays, warnings and choices.
  // A year is too long to replay line by line: keep the moments that matter.
  const kept = happened.filter((e) => e.kind !== 'action' && !(year && e.text.startsWith('Payday')));
  const days = s.day - state.day;
  const delta = s.money - startMoney;
  const summary: LogEntry = {
    day: s.day,
    hour: s.hour,
    kind: 'event',
    text:
      `⏩ ${days === 0 ? 'A few hours' : `${days} ${days === 1 ? 'day' : 'days'}`} pass. ` +
      `Money ${delta >= 0 ? '+' : '−'}$${Math.abs(delta)}.` +
      (reason && s.alive ? ` ⏸ Paused: ${reason}` : ''),
  };
  const routineLine = describeRoutine(routine, delta);
  const routineEntry: LogEntry[] = routineLine
    ? [{ day: s.day, hour: s.hour, kind: 'event', text: routineLine }]
    : [];
  // The popup: money by kind and what happened (ui/SkipSummary.tsx).
  const ledger = s.ledger ?? {};
  // The routine both earns (day labour, begging, gigs) and spends (food, a shower).
  const counted = Object.values(ledger).reduce((n, v) => n + v, 0);
  // Events, small midnight bits and any rounding all go on one "Other" line.
  const merged: Record<string, number> = {};
  for (const [id, amount] of Object.entries(ledger)) {
    const key = id === 'events' ? 'other' : id;
    merged[key] = (merged[key] ?? 0) + amount;
  }
  merged.other = (merged.other ?? 0) + (delta - counted);
  const flows = Object.entries(merged).map(([id, amount]) => ({ id, amount }));
  const lastSkip: SkipReport = {
    length,
    fromDay: state.day,
    toDay: s.day,
    moneyFrom: startMoney,
    moneyTo: s.money,
    flows: flows.filter((f) => f.amount !== 0),
    highlights: kept.filter((e) => !e.text.startsWith('Payday') && !e.text.startsWith('🤖')).map((e) => e.text),
    moments: rankMoments(kept.filter((e) => !e.text.startsWith('Payday') && !e.text.startsWith('🤖')), moneyOf),
    reason: reason && s.alive ? reason : undefined,
  };
  return { ...s, ledger: undefined, lastSkip, log: [...state.log, ...kept, ...routineEntry, summary].slice(-300) };
}
