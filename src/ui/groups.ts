// Cards that belong together sit behind one button: tap it, then pick.
// Keeps the tabs short (6 ways to eat, 10 courses, 2 ways to pay for school).
// A group with only one visible option just shows that option as a normal card.

import { BUSINESSES, TALENTS } from '../engine/content';
import type { GameState } from '../engine/types';

export interface GroupDef {
  /** Which group an action belongs to (null = a normal card). Groups can be split by key. */
  key: (id: string, state?: GameState) => string | null;
  icon: string;
  /** Card title; gets the visible members so it can name them. */
  label: (memberLabels: string[], key: string) => string;
  /** Short line under the title when something is available. */
  hint: string;
  /** Title at the top of the picker. */
  question: string;
}

/** Longest first, so rental_house isn't mistaken for something shorter. */
const BUSINESS_IDS = BUSINESSES.map((b) => b.id).sort((a, b) => b.length - a.length);

const inList = (ids: string[], name: string) => (id: string) => (ids.includes(id) ? name : null);
const stripPrice = (label: string) => label.replace(/\s*\(\$[\d,]+\)$/, '');

const SHOP_BASICS = ['buy_clothes', 'buy_sleeping_bag', 'buy_backpack_lock', 'buy_bike', 'buy_phone', 'buy_laptop', 'buy_notebook'];
const SHOP_HOBBY = ['buy_drumsticks', 'buy_paints', 'buy_guitar', 'buy_camera', 'buy_drum_kit', 'buy_console', 'buy_chess_set', 'buy_dj_deck'];
const SHOP_CARS = ['buy_car', 'upgrade_car_new', 'upgrade_car_sports', 'upgrade_car_luxury'];
const SHOP_LUXURY = ['buy_private_jet', 'buy_superyacht', 'buy_private_island', 'buy_masterpiece', 'buy_designer_watch', 'buy_diamond_ring', 'buy_art_painting', 'buy_yacht'];

export const TAB_GROUPS: Record<string, GroupDef[]> = {
  work: [
    {
      key: (id) => (id.startsWith('branch_') ? 'branch' : null),
      icon: '🔀',
      label: () => 'Switch careers',
      hint: 'Your experience opens doors at other employers',
      question: 'Where to next?',
    },
    {
      key: (id) => (id.startsWith('search_') ? 'search' : null),
      icon: '🔍',
      label: () => 'Look for jobs',
      hint: 'Notice board, newspaper or phone',
      question: 'Where do you look?',
    },
    {
      // Certificates and licences that open jobs and promotions.
      key: (id) => (id.startsWith('buy_') ? 'courses' : null),
      icon: '📜',
      label: () => 'Courses & licences',
      hint: 'Certificates that open jobs and promotions',
      question: 'Which course?',
    },
  ],
  care: [
    {
      key: inList(['eat_cheap', 'cook_home', 'buy_groceries', 'soup_kitchen', 'healthy_bowl', 'restaurant'], 'eat'),
      icon: '🍽️',
      label: () => 'Eat',
      hint: 'Cook, groceries, fast food, a bowl or a restaurant',
      question: 'What do you eat?',
    },
  ],
  study: [
    {
      // Pay up front or take a student loan: one card per course.
      key: (id) => (id.startsWith('enrol_') ? id.slice(6) : id.startsWith('loan_') ? id.slice(5) : null),
      icon: '🎓',
      label: (labels) => `Enrol: ${stripPrice(labels.find((l) => !l.endsWith('student loan')) ?? labels[0]).replace(/ with a student loan$/, '')}`,
      hint: 'Pay up front or with a student loan',
      question: 'How do you pay?',
    },
  ],
  talent: [
    {
      // Hobbies you haven't started yet sit behind one button, so the tab shows yours.
      key: (id, s) => {
        if (!id.startsWith('practice_') || !s) return null;
        const t = TALENTS.find((x) => `practice_${x.id}` === id);
        return t && (s.skills[t.skill] ?? 0) === 0 ? 'new' : null;
      },
      icon: '✨',
      label: () => 'Try a new hobby',
      hint: 'Writing, drums, photography, gaming, chess, DJ-ing…',
      question: 'What do you want to try?',
    },
    {
      // gig_singing_bar → one "Find a gig" card per talent.
      key: (id) => (id.startsWith('gig_') ? id.split('_')[1] : null),
      icon: '🎤',
      label: (_labels, key) => `Find a gig: ${key}`,
      hint: 'Get paid, get known',
      question: 'Which gig?',
    },
  ],
  money: [
    {
      key: (id) => (id === 'private_school' || id === 'stop_private_school' || id === 'college_fund' || id.startsWith('trust_fund_') ? 'kids' : null),
      icon: '👪',
      label: () => "Your kids' future",
      hint: 'Private school, a college fund, a trust fund',
      question: 'What do you give them?',
    },
    {
      key: (id) => (id.startsWith('donate_') ? 'give' : null),
      icon: '🎗️',
      label: () => 'Give back',
      hint: 'A food bank, a hospital wing, a family foundation',
      question: 'Where does your money do the most good?',
    },
  ],
  business: [
    {
      key: (id) => (id.startsWith('biz_buy_') ? 'start' : null),
      icon: '🏪',
      label: () => 'Start a business',
      hint: 'From dog walking to a construction company',
      question: 'What do you start?',
    },
    {
      // Everything for one business you own behind one button (buying stays separate).
      // Matched against the known business ids (they contain underscores, like food_truck).
      key: (id) => (id.startsWith('biz_') && !id.startsWith('biz_buy_') ? (BUSINESS_IDS.find((b) => id.endsWith(`_${b}`)) ?? null) : null),
      icon: '🏪',
      label: (labels) => `Run your ${labels.find((l) => l.startsWith('Sell the '))?.slice(9) ?? 'business'}`,
      hint: 'Staff, prices, ads, growing, a manager, or sell',
      question: 'What do you do?',
    },
  ],
  activities: [
    {
      key: inList(['see_doctor', 'therapy', 'spa_day', 'cosmetic_surgery'], 'care'),
      icon: '🩺',
      label: () => 'Health & self-care',
      hint: 'A doctor, therapy, a spa day, surgery',
      question: 'What do you need?',
    },
    {
      key: inList(['concert', 'nightclub'], 'nights'),
      icon: '🎉',
      label: () => 'Nights out',
      hint: 'A concert or a club',
      question: 'Where to tonight?',
    },
    {
      key: (id) => (id.startsWith('casino_') || id === 'lottery_ticket' || id === 'horse_races' ? 'casino' : null),
      icon: '🎰',
      label: () => 'Casino & betting',
      hint: 'Roulette, blackjack, the horses, the lottery',
      question: 'Feeling lucky?',
    },
    {
      key: (id) => (id.startsWith('trip_') || id === 'take_vacation' ? 'trips' : null),
      icon: '✈️',
      label: () => 'Holidays',
      hint: 'A week off, the beach, a city trip, the world',
      question: 'Where to?',
    },
  ],
  home: [
    {
      // All shelter animals behind one card (pets.ts); needs your own place.
      key: (id) => (id.startsWith('adopt_') && id !== 'adopt_child' ? 'pets' : null),
      icon: '🐾',
      label: () => 'Adopt a pet',
      hint: 'The shelter is open 10:00–18:00 · needs a place of your own',
      question: 'Who comes home with you?',
    },
    {
      key: (id) => (id.startsWith('hire_') || id.startsWith('dismiss_') ? 'staff' : null),
      icon: '🛎️',
      label: () => 'Household staff',
      hint: 'A cleaner, a chef, a personal trainer',
      question: 'Who do you hire?',
    },
    {
      key: (id) => (id.startsWith('upgrade_home_') ? 'upgrade' : null),
      icon: '🏰',
      label: () => 'Move up in the world',
      hint: 'A villa, a penthouse or a mansion',
      question: 'Your next home?',
    },
    {
      key: inList(['sleep_rough', 'sleep_couch', 'sleep_shelter', 'sleep_motel', 'sleep_car'], 'sleep'),
      icon: '🛏️',
      label: () => 'Where to sleep tonight',
      hint: 'Street, shelter, a friend, a motel',
      question: 'Where do you sleep tonight?',
    },
    {
      key: inList(['rent_room', 'rent_apartment', 'rent_apartment_nice', 'buy_house_cash', 'buy_house_mortgage'], 'place'),
      icon: '🔑',
      label: () => 'Find a place to live',
      hint: 'A room, an apartment or a house',
      question: 'Where do you want to live?',
    },
  ],
  shop: [
    { key: inList(SHOP_BASICS, 'basics'), icon: '🎒', label: () => 'Basics', hint: 'Clothes, phone, bike, laptop', question: 'What do you need?' },
    { key: inList(SHOP_HOBBY, 'hobby'), icon: '🎨', label: () => 'Hobby gear', hint: 'Instruments, paints, a camera', question: 'What do you want to get into?' },
    { key: inList(SHOP_CARS, 'cars'), icon: '🚗', label: () => 'Cars', hint: 'From a used car to a luxury car', question: 'Which car?' },
    { key: inList(SHOP_LUXURY, 'luxury'), icon: '💎', label: () => 'Luxury', hint: 'For when money is no object', question: 'Treat yourself to…' },
  ],
};

export type Grouped<T> = { kind: 'card'; action: T } | { kind: 'group'; id: string; def: GroupDef; key: string; members: T[] };

/** Turn a tab's (sorted) actions into cards and group buttons. A group sits
 *  where its first member would have been. */
export function groupActions<T extends { id: string }>(tab: string, actions: T[], state?: GameState): Grouped<T>[] {
  const defs = TAB_GROUPS[tab] ?? [];
  const groupOf = (id: string) => {
    for (const def of defs) {
      const key = def.key(id, state);
      if (key) return { def, key, id: `${defs.indexOf(def)}:${key}` };
    }
    return null;
  };
  const members = new Map<string, T[]>();
  for (const a of actions) {
    const g = groupOf(a.id);
    if (g) members.set(g.id, [...(members.get(g.id) ?? []), a]);
  }
  const out: Grouped<T>[] = [];
  const placed = new Set<string>();
  for (const a of actions) {
    const g = groupOf(a.id);
    const list = g ? members.get(g.id)! : [];
    if (!g || list.length < 2) {
      out.push({ kind: 'card', action: a });
    } else if (!placed.has(g.id)) {
      placed.add(g.id);
      out.push({ kind: 'group', id: g.id, def: g.def, key: g.key, members: list });
    }
  }
  return out;
}
