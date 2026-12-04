// World events: weeks-long periods that change the rules for everyone.
// Each one has modifiers that other systems read through worldMod(), so
// adding a new event is just adding data here.

import { dayRoll } from './rng';
import type { GameState, LogEntry } from './types';

export type WorldModKey =
  | 'hire' // added to interview chance
  | 'gigPay' // multiplier
  | 'begPay' // multiplier
  | 'catch' // added to crime catch chance
  | 'heatDecay' // police heat cooling per day
  | 'medical' // multiplier on illness chance
  | 'roughHealth' // added to health when sleeping rough
  | 'shelterFull' // added to chance the shelter is full
  | 'layoffs' // weekly chance of being laid off
  | 'mood' // added to mood every day
  | 'marketShock' // one-off change to investments at the start (0.1 = +10%)
  | 'houseShock' // one-off change to house prices at the start
  | 'business'; // multiplier on business revenue

export interface WorldEventDef {
  id: string;
  name: string;
  icon: string;
  start: string;
  end: string;
  days: [number, number];
  /** How likely this one is picked when something happens (default 1). */
  weight?: number;
  mods: Partial<Record<WorldModKey, number>>;
}

export const WORLD_EVENTS: WorldEventDef[] = [
  {
    id: 'recession',
    name: 'Recession',
    icon: '📉',
    start: '📉 The news says recession. Shops close, hiring freezes, people hold on to their change.',
    end: 'The recession is officially over. Slowly, the city starts spending again.',
    days: [30, 60],
    // Rarer than the rest: roughly one every 8 years, not every 3.
    weight: 0.2,
    mods: { hire: -0.15, gigPay: 0.7, begPay: 0.7, layoffs: 0.02, marketShock: -0.15, houseShock: -0.06, business: 0.7 },
  },
  {
    id: 'boom',
    name: 'Boom',
    icon: '📈',
    start: '📈 The economy is booming. Everyone is hiring, everyone is spending.',
    end: 'The boom cools off. Things go back to normal.',
    days: [30, 60],
    mods: { hire: 0.1, gigPay: 1.2, begPay: 1.15, marketShock: 0.1, houseShock: 0.06, business: 1.3 },
  },
  {
    id: 'heatwave',
    name: 'Heatwave',
    icon: '🔥',
    start: '🔥 A heatwave hits. The asphalt is soft and nobody sleeps.',
    end: 'The heatwave breaks with a thunderstorm. The whole city exhales.',
    days: [10, 20],
    mods: { mood: -1, medical: 1.5, business: 0.9 },
  },
  {
    id: 'cold_snap',
    name: 'Cold snap',
    icon: '❄️',
    start: '❄️ A cold snap. Sleeping outside could kill you, and the shelters fill up early.',
    end: 'The cold snap is over. Fingers and toes thaw.',
    days: [10, 20],
    mods: { roughHealth: -5, shelterFull: 0.2, medical: 1.5 },
  },
  {
    id: 'crackdown',
    name: 'Police crackdown',
    icon: '🚨',
    start: '🚨 The mayor announces a crackdown on crime. Police on every corner.',
    end: 'The crackdown winds down. Patrols thin out.',
    days: [20, 40],
    mods: { catch: 0.12, heatDecay: 1 },
  },
  {
    id: 'festival_season',
    name: 'Festival season',
    icon: '🎪',
    start: '🎪 Festival season! Tourists everywhere, music on every square.',
    end: 'Festival season ends. The tourists go home.',
    days: [14, 30],
    mods: { gigPay: 1.4, begPay: 1.25, business: 1.2, mood: 1 },
  },
  {
    id: 'flu',
    name: 'Flu season',
    icon: '🤧',
    start: '🤧 A nasty flu is going around. Half the city is coughing.',
    end: 'The flu wave passes.',
    days: [15, 30],
    mods: { medical: 2.5, business: 0.85 },
  },
];

const DEFAULTS: Record<WorldModKey, number> = {
  hire: 0,
  gigPay: 1,
  begPay: 1,
  catch: 0,
  heatDecay: 3,
  medical: 1,
  roughHealth: 0,
  shelterFull: 0,
  layoffs: 0,
  mood: 0,
  marketShock: 0,
  houseShock: 0,
  business: 1,
};

export function currentWorldEvent(s: GameState): WorldEventDef | null {
  const idx = s.counters.world_event ?? 0;
  if (!idx || (s.counters.world_until ?? 0) < s.day) return null;
  return WORLD_EVENTS[idx - 1] ?? null;
}

/** A modifier for the current world (default when nothing is going on). */
export function worldMod(s: GameState, key: WorldModKey): number {
  return currentWorldEvent(s)?.mods[key] ?? DEFAULTS[key];
}

const log = (s: GameState, text: string, kind: LogEntry['kind']): GameState => ({
  ...s,
  log: [...s.log, { day: s.day, hour: s.hour, text, kind }],
});

/** Midnight: events end, and (about every four months) a new one starts. */
export function processWorldAtMidnight(s: GameState): GameState {
  let st = s;
  const idx = st.counters.world_event ?? 0;
  if (idx && (st.counters.world_until ?? 0) < st.day) {
    st = log({ ...st, counters: { ...st.counters, world_event: 0 } }, WORLD_EVENTS[idx - 1].end, 'event');
  }
  if (currentWorldEvent(st) || dayRoll(st.day, 101) > 1 / 120) return st;

  // Weighted pick (recessions are rarer than heatwaves).
  const total = WORLD_EVENTS.reduce((sum, w) => sum + (w.weight ?? 1), 0);
  let pick = dayRoll(st.day, 102) * total;
  const ev = WORLD_EVENTS.find((w) => (pick -= w.weight ?? 1) < 0) ?? WORLD_EVENTS[WORLD_EVENTS.length - 1];
  const length = ev.days[0] + Math.floor(dayRoll(st.day, 103) * (ev.days[1] - ev.days[0] + 1));
  const counters: Record<string, number> = {
    ...st.counters,
    world_event: WORLD_EVENTS.indexOf(ev) + 1,
    world_until: st.day + length,
  };
  // One-off shocks to markets and house prices.
  if (ev.mods.marketShock) {
    for (const key of ['acct_index', 'acct_crypto']) {
      if (counters[key]) counters[key] = Math.round(counters[key] * (1 + ev.mods.marketShock * (key === 'acct_crypto' ? 2 : 1)));
    }
  }
  if (ev.mods.houseShock && counters.house_value) counters.house_value = Math.round(counters.house_value * (1 + ev.mods.houseShock));
  // 'warning' so a skip pauses: the world just changed.
  return log({ ...st, counters }, ev.start, 'warning');
}
