// Card order per tab, in one place. Ids not listed keep their natural order
// at the end, or where '...' stands (so 'quit_job' can stay truly last).
// Patterns ending in * match a prefix (e.g. every apply_*).
//
// Principles: what you'll do most (your shift, your bed, your class) first;
// free before paid; cheap before expensive; leaving/cancelling last.

export const TAB_ORDER: Record<string, string[]> = {
  street: ['day_labour', 'beg', 'dumpster_dive', 'wait'],
  care: [
    'shower_home',
    'wash',
    'cook_home',
    'soup_kitchen',
    'eat_cheap',
    'buy_groceries',
    'healthy_bowl',
    'restaurant',
    'energy_drink',
    'health_insurance',
    'cancel_insurance',
  ],
  // Order of progression: street → shelter → room → apartment → house.
  // Stages you've moved past are hidden, so mostly you see "now" and "next".
  home: [
    'sleep_rough',
    'sleep_shelter',
    'sleep_couch',
    'sleep_car',
    'sleep_motel',
    'rent_room',
    'live_with_parents',
    'sleep_room',
    'nap_home',
    'pay_rent',
    'rent_apartment',
    'rent_apartment_nice',
    'buy_house_mortgage',
    'buy_house_cash',
    'sell_house',
    'find_roommate',
    'pet_*',
    'adopt_*',
    'move_city',
    'move_back',
  ],
  work: [
    'work_shift',
    'search_board',
    'search_newspaper',
    'search_phone',
    'apply_*',
    'buy_food_handler_cert',
    'buy_security_license',
    'buy_forklift_cert',
    'buy_driving_license',
    '...', // certificates, branches, everything else
    'quit_job',
  ],
  study: [
    'class_*',
    'library',
    'enrol_ged',
    'loan_ged',
    'enrol_culinary',
    'loan_culinary',
    'enrol_coding',
    'loan_coding',
    'enrol_degree',
    'loan_degree',
  ],
  // Free and cheap first, then health, then trips, then gambling and luxury.
  activities: [
    'walk_park',
    'go_out_bar',
    'coworker_drinks',
    'meditate',
    'library',
    'go_running',
    'gym_session',
    'see_doctor',
    'therapy',
    'concert',
    'nightclub',
    'spa_day',
    'take_vacation',
    'trip_beach',
    'trip_city',
    'trip_world',
    'lottery_ticket',
    'casino_roulette',
    'casino_blackjack',
    'horse_races',
    'cosmetic_surgery',
  ],
  business: ['biz_work_*', 'biz_manager_*', 'biz_fire_manager_*', 'biz_sell_*', 'biz_buy_*'],
  shop: [
    'buy_backpack_lock',
    'buy_sleeping_bag',
    'buy_clothes',
    'buy_bike',
    'buy_phone',
    'buy_laptop',
    'buy_notebook',
    'buy_drumsticks',
    'buy_paints',
    'buy_guitar',
    'buy_camera',
    'buy_drum_kit',
    'buy_car',
  ],
};

function rank(order: string[], id: string): number {
  const i = order.findIndex((p) => (p.endsWith('*') ? id.startsWith(p.slice(0, -1)) : p === id));
  if (i !== -1) return i;
  const rest = order.indexOf('...');
  return rest === -1 ? order.length : rest;
}

/** Stable sort of actions by the tab's order. */
export function sortForTab<T extends { id: string }>(tab: string, items: T[]): T[] {
  const order = TAB_ORDER[tab];
  if (!order) return items;
  return items
    .map((item, index) => ({ item, index, r: rank(order, item.id) }))
    .sort((a, b) => a.r - b.r || a.index - b.index)
    .map((x) => x.item);
}
