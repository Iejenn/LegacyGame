// Core data shapes for the whole game.
// The engine only ever works with these types; content (items, storylets,
// careers) lives in src/data as JSON so it can grow without touching code.

/** All needs run 0–100. 100 = fully satisfied, 0 = critical. */
export interface Needs {
  food: number;
  energy: number;
  hygiene: number;
  health: number;
  mood: number;
}

export type NeedKey = keyof Needs;

/** One line in the life log the player reads. */
export interface LogEntry {
  day: number;
  hour: number;
  text: string;
  kind: 'action' | 'event' | 'warning' | 'death';
}

export interface GameState {
  name: string;
  day: number; // starts at 1
  hour: number; // 0–23
  money: number; // whole dollars
  needs: Needs;
  /** Capabilities the player has right now, e.g. "has_sleeping_bag".
   *  Pillar 2: systems check tags, never specific items. */
  tags: string[];
  inventory: string[]; // item ids
  /** Recurring costs like rent. Charged automatically when their day comes. */
  bills: Bill[];
  log: LogEntry[];
  alive: boolean;
  causeOfDeath: string | null;
  /** RNG state lives in the save, so a run can be replayed exactly. */
  rngState: number;
}

/** A recurring payment. Generic on purpose: rent now, later phone plans,
 *  loans, pet food, a car lease — all the same shape. */
export interface Bill {
  id: string;
  label: string;
  amount: number;
  everyDays: number;
  nextDueDay: number;
  /** Days in a row this bill couldn't be paid. */
  missed: number;
  /** After this many missed days, the bill's consequence hits. */
  graceDays: number;
  /** Tags taken away when you default (e.g. rent → lose the room). */
  onDefaultRemoveTags: string[];
  onDefaultText: string;
}

/** What doing something costs/gives, applied once by the engine. */
export interface Effects {
  money?: number;
  needs?: Partial<Needs>;
  addTags?: string[];
  removeTags?: string[];
  addItems?: string[];
  removeItems?: string[];
  addBills?: Bill[];
  removeBills?: string[];
}

/** How hours spent on an action affect needs (per hour, before effects). */
export type ActivityMode = 'awake' | 'sleeping' | 'working';

// ---------- Content (JSON) ----------

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  description: string;
  grants: string[]; // tags added while owned
}

/** Conditions are all optional; every one that is set must pass. */
export interface Conditions {
  minHour?: number;
  maxHour?: number;
  afterAction?: string[];
  minMoney?: number;
  needsBelow?: Partial<Needs>;
  needsAbove?: Partial<Needs>;
  hasTags?: string[];
  lacksTags?: string[];
}

export interface StoryletDef {
  id: string;
  text: string;
  chance: number; // 0–1, rolled when conditions pass
  when: Conditions;
  effects: Effects;
  /** Optional: effect where money is lost as a fraction of current cash. */
  loseMoneyFraction?: number;
}
