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
  kind: 'action' | 'event' | 'choice' | 'warning' | 'death';
}

/** One line in a Wazzapp chat with someone you know. */
export interface ChatMessage {
  day: number;
  hour: number;
  personId: number;
  /** them = their text, me = your answer, note = something that happened between you. */
  from: 'them' | 'me' | 'note';
  text: string;
  /** A text of theirs you haven't opened yet. */
  unread?: boolean;
  /** A text of theirs you can still answer. */
  open?: boolean;
  /** They're asking you for this much money. */
  asks?: number;
  /** Answers that fit this text (chatLines.ts); Reply picks one. */
  replies?: string[];
}

/** What a week, month or year of skipping did (autopilot.ts), for the summary popup. */
export interface SkipReport {
  length: 'day' | 'week' | 'month' | 'year';
  fromDay: number;
  toDay: number;
  moneyFrom: number;
  moneyTo: number;
  /** Money in and out by kind: pay, businesses, bills, living costs, daily life, other. */
  flows: { id: string; amount: number }[];
  /** The things that happened, newest last. */
  highlights: string[];
  /** What happened, merged (×count) and with its money, biggest impact first. */
  moments?: { text: string; money: number; count: number; warning: boolean }[];
  /** Why the skip stopped early, if it did. */
  reason?: string;
}

export interface GameState {
  /** Running money totals by kind while a skip runs (needs.ts); cleared after. */
  ledger?: Record<string, number>;
  /** The last skip's summary, shown once as a popup. */
  lastSkip?: SkipReport;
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
  /** Skill name → experience points. Level = floor(sqrt(xp / 50)). */
  skills: Record<string, number>;
  job: Job | null;
  /** Job offers you found. Each allows one application before it expires. */
  leads: Lead[];
  /** Search method id → last day used (board/newspaper/phone once a day). */
  lastJobSearch: Record<string, number>;
  /** Small named counters, e.g. nights left on your cousin's couch. */
  counters: Record<string, number>;
  /** Who you were before the streets, and what you're like (rolled at start). */
  backgroundId: string;
  /** Age on day 1, and the birthday as day of year (0 = 1 Jan). */
  startAge: number;
  birthdayDoy: number;
  /** The game day startAge refers to (1 for a new life, later for an heir). */
  startDay: number;
  traitIds: string[];
  /** Friends, partners, children, exes. */
  people: Person[];
  /** Businesses you own. */
  businesses: OwnedBusiness[];
  /** Which generation of the family you're playing (1 = the original). */
  generation: number;
  /** Earlier lives of this family, oldest first. */
  lineage?: LifeRecord[];
  /** Last job title held, remembered after you quit or retire. */
  careerHigh?: string;
  /** Weekly samples of money and mood, for the life chart. */
  history?: { day: number; money: number; mood: number }[];
  /** Optional challenge rules for this life (see meta.ts). */
  challenge?: string;
  /** Who you are: chosen at the start, or random. */
  gender?: Gender;
  /** While set, you're playing the years before 18 (childhood.ts). */
  childhood?: import('./childhood').ChildhoodState;
  /** A choice event waiting for your answer. Nothing else can happen until then. */
  pendingChoice: string | null; // storylet id
  log: LogEntry[];
  /** Wazzapp chats (wazzapp.ts). Optional so older saves still load. */
  messages?: ChatMessage[];
  alive: boolean;
  causeOfDeath: string | null;
  /** RNG state lives in the save, so a run can be replayed exactly. */
  rngState: number;
}

/** Your current employment. Career rules live in careers.json. */
export interface Job {
  careerId: string;
  level: number; // index into the career's levels
  performance: number; // 0–100, starts at 50
  startedLevelDay: number; // day you reached this level
  lastShiftDay: number;
  /** Day you were hired: no shift is expected that day. */
  hiredDay?: number;
  /** Friday reviews you qualified for but no spot opened. Each one raises
   *  the next review's odds, so a promotion is never endless bad luck. */
  reviewsWaited?: number;
  /** Pay advance on hire, taken back from the first paycheck. */
  advance?: number;
  missedShifts: number; // in a row; resets when you show up
  unpaidWages: number; // paid out on Friday night
}

export interface Lead {
  careerId: string;
  expiresDay: number; // last day you can still apply
  /** Where you found it: board, newspaper or phone. */
  source?: string;
}

export interface OwnedBusiness {
  id: string;
  reputation: number; // 0–100
  boughtDay: number;
  manager: boolean;
  /** Days worked there this week (reset on Monday). */
  daysWorked: number;
  lastWorkedDay: number;
  /** 1 = one location, 2 = a second location, 3 = a chain (business.ts). */
  size?: number;
  /** Employees on the payroll (each brings in more customers). */
  staff?: number;
  price?: 'cheap' | 'normal' | 'premium';
  /** 0 = none, 1 = local ads, 2 = a big campaign. */
  marketing?: number;
  /** Rentals: how many flats or houses you own. */
  units?: number;
}

export interface BusinessDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  requiresTags?: string[];
  requiresSkills?: Record<string, number>;
  requiresAnySkill?: Record<string, number>;
  requiresText: string;
  revenue: number; // per week at reputation 50
  costs: number; // per week
  managerCost: number; // per week
  skill: string;
  workText: string;
}

export type PersonRole =
  | 'friend' | 'dating' | 'partner' | 'spouse' | 'child' | 'ex'
  // Family you start with, and a roommate who shares the rent.
  | 'parent' | 'sibling' | 'grandparent' | 'roommate'
  // A colleague competing with you for the same promotion.
  | 'rival';

export interface Person {
  id: number;
  name: string;
  /** Game day they were born (negative = before the story started). */
  bornDay: number;
  role: PersonRole;
  closeness: number; // 0–100
  lastSeenDay: number;
  livesWithYou: boolean;
  /** Weekly money they bring into the household when living with you. */
  weeklyIncome: number;
  /** Where you met, for flavour. */
  metAt: string;
  /** What they do for a living: a career id (they can tip you off about
   *  jobs there) or free text like "retired". */
  occupation?: string;
  /** Last day they did you a favour (money, a job tip, a bed). */
  lastFavorDay?: number;
  /** Children: quality time you spent (reading, sport, music, warmth). */
  upbringing?: Record<string, number>;
  /** Their character: shapes favours, loyalty and events. */
  personality?: Personality;
  /** Set for people met through dating; older saves read it from the name (family.ts genderOf). */
  gender?: Gender;
  /** Seed for their face (looks.ts). Unset: worked out from their id and name. */
  face?: number;
}

export type Gender = 'woman' | 'man' | 'nonbinary';

export type Personality = 'loyal' | 'generous' | 'jealous' | 'unreliable' | 'ambitious' | 'funny';

/** One finished life in the family line. */
export interface LifeRecord {
  generation: number;
  name: string;
  age: number;
  cause: string;
  netWorth: number;
  job: string | null;
  milestones: string[];
  children: string[];
  infamous: boolean;
  respected: boolean;
  /** Given to charity in this life (wealth.ts): counts double in the dynasty score. */
  donated?: number;
  /** "Remembered as …" */
  title?: string;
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
  /** Rent goes up over time: rate per year (0.03 = 3%). */
  annualIncrease?: number;
  nextIncreaseDay?: number;
  /** Loans: number of payments left; the bill disappears when it hits 0. */
  remainingPayments?: number;
  /** Debt doesn't vanish when you can't pay: it stays, with a late fee,
   *  and you get these tags (e.g. bad_credit). */
  keepOnDefault?: boolean;
  onDefaultAddTags?: string[];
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
  addSkillXp?: Record<string, number>;
  /** Replace the job (null = unemployed). */
  setJob?: Job | null;
  /** Change fields on the *current* job (merged at apply time, so it never
   *  overwrites things that changed meanwhile, like a payday). */
  jobChange?: Partial<Omit<Job, 'careerId' | 'unpaidWages'>> & { addWages?: number };
  addLeads?: Lead[];
  removeLeads?: string[]; // career ids
  /** Records that a job search method was used today. */
  markJobSearch?: string;
  /** Adds to named counters (negative to use up). */
  counters?: Record<string, number>;
  /** Adds to job performance (clamped 0–100). */
  performanceDelta?: number;
  /** Closeness change for everyone with these roles (e.g. your partner). */
  closeness?: { roles: PersonRole[]; delta: number };
  /** Someone new in your life. */
  addPerson?: {
    name: string;
    role: PersonRole;
    closeness: number;
    metAt: string;
    age?: number;
    livesWithYou?: boolean;
    weeklyIncome?: number;
    gender?: Gender;
  };
  /** Adoption: a child joins your household. */
  addChild?: { age: number; metAt: string };
  /** Event chains: remember today under these counter names (see daysSince). */
  markDay?: string[];
}

/** How hours spent on an action affect needs (per hour, before effects). */
export type ActivityMode = 'awake' | 'sleeping' | 'working' | 'jailed';

// ---------- Content (JSON) ----------

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  price: number;
  description: string;
  /** Which tab it's bought from. Defaults to the shop. */
  category?: 'shop' | 'work';
  /** Breaks or wears out after about this long (years). */
  lifespanYears?: number;
  grants: string[]; // tags added while owned
  /** Needs these first (a truck license needs a driving license). */
  requiresTags?: string[];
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
  /** Someone in your life with one of these roles (partner, child...). */
  hasRole?: PersonRole[];
  /** Someone in hasRole must be at least this close (weddings, loans...). */
  minCloseness?: number;
  lacksRole?: PersonRole[];
  /** Your own age range. */
  minAge?: number;
  maxAge?: number;
  /** Only during this world event. */
  worldEvent?: string;
  /** A child in this age range. */
  childAge?: [number, number];
  /** Jail-only event. Everything else never happens while you're inside. */
  inJail?: boolean;
  /** Calendar months (1–12), for seasons and holidays. */
  months?: number[];
  /** Days of the month this can happen on (holidays). */
  monthDays?: [number, number];
  /** From this calendar year on (eras). */
  minYear?: number;
  /** Your partner (dating/partner/spouse) has one of these personalities. */
  partnerIs?: Personality[];
  /** Has a job (true) or doesn't (false). */
  employed?: boolean;
  /** Counters at least this high (street rep, heat...). */
  minCounter?: Record<string, number>;
  /** Event chains: counter (a day, set with markDay) at least this many days ago. */
  daysSince?: Record<string, number>;
}

export interface StoryletDef {
  id: string;
  text: string;
  chance: number; // 0–1, rolled when conditions pass
  when: Conditions;
  effects: Effects;
  /** Optional: effect where money is lost as a fraction of current cash. */
  loseMoneyFraction?: number;
  /** Optional cap on loseMoneyFraction (no cap by default: keep your money in the bank). */
  loseMoneyMax?: number;
  /** If set, the game pauses and you pick one. */
  choices?: ChoiceDef[];
  /** Fire at most once per life. */
  once?: boolean;
  /** Days before it can happen again (choice events default to 30). */
  cooldownDays?: number;
}

export interface ChoiceOutcome {
  text: string;
  effects: Effects;
}

export interface ChoiceDef {
  label: string;
  /** Option is shown but locked when these don't pass. */
  requires?: Conditions;
  requiresText?: string;
  /** Risky options: `success` happens with this chance, otherwise `fail`. */
  chance?: number;
  success: ChoiceOutcome;
  fail?: ChoiceOutcome;
}

/** Rolled at the start of every life. */
export interface StartEffects {
  money?: number;
  needs?: Partial<Needs>;
  items?: string[];
  tags?: string[];
  skills?: Record<string, number>;
  counters?: Record<string, number>;
}

export interface BackgroundDef {
  id: string;
  name: string;
  intro: string; // replaces the first intro line
  start: StartEffects;
}

export interface TraitDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  /** Traits work through tags (trait_<id>) that systems check, plus start effects. */
  start?: StartEffects;
  /** Can't be rolled together with these. */
  excludes?: string[];
}

export interface CareerLevel {
  title: string;
  payPerShift: number;
  /** Requirements to be *promoted into* this level (ignored for level 0). */
  minDaysAtPrevious?: number;
  minPerformance?: number;
  requiresSkills?: Record<string, number>;
  requiresTags?: string[];
  /** Tags that block this promotion, e.g. has_record. */
  forbidTags?: string[];
  /** Weekly chance an opening appears once you qualify. Rarer higher up. */
  openingChance?: number;
}

export interface CareerDef {
  id: string;
  employer: string;
  icon: string;
  /** Requirements to get hired at all. forbidTags: e.g. a criminal record. */
  hire: {
    tags?: string[];
    forbidTags?: string[];
    minHygiene?: number;
    /** Skill levels needed to get in (sport: fitness 5). */
    minSkills?: Record<string, number>;
    /** Too old for it (professional sport). */
    maxAge?: number;
  };
  shift: { earliestStart: number; onTimeBy: number; latestStart: number; hours: number };
  skillsPerShift: Record<string, number>;
  /** Extra skills gained from this level index upward, e.g. leadership. */
  skillsFromLevel?: { level: number; skills: Record<string, number> };
  /** Tag you hold while employed here, so storylets can target the job. */
  jobTag: string;
  /** Physical work: the Strong back trait helps here. */
  physical?: boolean;
  levels: CareerLevel[];
  /** Side doors: from this level you can switch into another career
   *  (keeping your experience), e.g. security guard → police academy. */
  branches?: CareerBranch[];
}

export interface CareerBranch {
  atLevel: number;
  to: string;
  toLevel: number;
  label: string;
  requiresTags?: string[];
}

export interface CrimeDef {
  id: string;
  path: string; // 'petty' now; 'drugs', 'cyber' later
  icon: string;
  label: string;
  hint: string;
  /** Street reputation in this path needed to know how. */
  minRep: number;
  /** E.g. a contact (knows_dealer) or tool (has_laptop). */
  requiresTags?: string[];
  requiresTagsText?: string;
  requiresSkills?: Record<string, number>;
  /** Hidden entirely until you have the required tags (e.g. a contact). */
  secret?: boolean;
  hours: number;
  nightOnly?: boolean;
  payout: [number, number];
  catchChance: number;
  heat: number;
  rep: number;
  jailDays: [number, number];
  /** First offence with low heat → fine instead of jail (0 = always jail). */
  fine: number;
  /** Health lost when it goes wrong (dogs, broken glass, a fight). */
  injuryOnFail?: number;
}

export interface GigDef {
  id: string;
  icon: string;
  label: string;
  hint: string;
  minSkill: number;
  minFame: number;
  hours: number;
  /** Start window, e.g. bar gigs 19–22. */
  fromHour: number;
  toHour: number;
  weekendOnly?: boolean;
  weekdaysOnly?: boolean;
  requiresTags?: string[];
  payout: [number, number];
  fame: number;
  /** This kind of gig can't make you more famous than this (busking = local fame). */
  fameCap?: number;
  /** Days before you can do this gig again (default 1 = once a day). */
  cooldownDays?: number;
  /** Street performance: looking clean earns more. */
  busking?: boolean;
}

export interface TalentDef {
  id: string;
  name: string;
  icon: string;
  skill: string;
  requiresTags?: string[];
  requiresText?: string;
  practice: { label: string; hint: string };
  gigs: GigDef[];
}

export interface CourseDef {
  id: string;
  name: string;
  icon: string;
  school: string;
  cost: number;
  sessions: number;
  requiresTags?: string[];
  grants: string[];
  skillsPerSession: Record<string, number>;
  description: string;
}
