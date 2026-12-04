// Food: every way to eat has a trade-off between money, time, health and
// mood. Cheap food keeps you alive; good food keeps you well.
//
//   dumpster   free      night · risk of food poisoning
//   soup       free      lunch/dinner queue · 2 hours
//   fast food  $6        anytime (lives in actions.ts as eat_cheap)
//   groceries  $25       7 meals, cook at home: needs a kitchen (rented room)
//   bowl       $12       healthy, small health boost
//   restaurant $35       evenings · big mood boost
//   energy     $3        energy now, health later

import type { ActionDef } from './actions';
import type { GameState } from './types';

export const GROCERY_PRICE = 25;
export const GROCERY_MEALS = 7;

const hasKitchen = (s: GameState) => s.tags.includes('has_kitchen');
const full = (s: GameState) => (s.needs.food >= 95 ? "You're not hungry." : null);

export const FOOD_ACTIONS: ActionDef[] = [
  {
    id: 'cook_home',
    category: 'care',
    icon: '🍳',
    label: 'Cook at home',
    hint: '1 hour · uses groceries · food +45, health +2',
    hidden: (s) => !hasKitchen(s),
    unavailableReason: (s) => {
      if (!((s.counters.groceries ?? 0) > 0)) return 'No groceries left. Buy some first.';
      return full(s);
    },
    resolve: (s) => {
      const left = (s.counters.groceries ?? 0) - 1;
      // Cooking skill makes it better.
      const cook = (s.skills.cooking ?? 0) > 200;
      return {
        hours: 1,
        mode: 'awake',
        effects: {
          counters: { groceries: -1 },
          needs: { food: 45, health: 2, mood: cook ? 6 : 3 },
          addSkillXp: { cooking: 4 },
        },
        text: `${cook ? 'You cook something properly good.' : 'You cook pasta with whatever is left.'} ${left} ${left === 1 ? 'meal' : 'meals'} of groceries left.`,
      };
    },
  },
  {
    id: 'buy_groceries',
    category: 'care',
    icon: '🛒',
    label: `Buy groceries ($${GROCERY_PRICE})`,
    hint: `1 hour · ${GROCERY_MEALS} meals · cheapest way to eat well · needs a kitchen`,
    unavailableReason: (s) => {
      if (!hasKitchen(s)) return 'You need a kitchen to cook. Rent a room.';
      if (s.hour < 8 || s.hour >= 22) return 'ValueMart is open 8:00–22:00.';
      if (s.money < GROCERY_PRICE) return `You need $${GROCERY_PRICE}.`;
      if ((s.counters.groceries ?? 0) >= 14) return 'Your shelf is full.';
      return null;
    },
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { money: -GROCERY_PRICE, counters: { groceries: GROCERY_MEALS } },
      text: `You fill a basket at ValueMart: rice, pasta, eggs, vegetables. ${GROCERY_MEALS} meals for $${GROCERY_PRICE}.`,
    }),
  },
  {
    id: 'soup_kitchen',
    category: 'care',
    icon: '🥣',
    label: 'Soup kitchen (free)',
    hint: '2 hours in the queue · breakfast 6–7, lunch 12–13, dinner 18–19',
    // For people without a home; with a kitchen of your own you cook or buy food.
    hidden: (s) => s.tags.includes('has_address'),
    unavailableReason: (s) => {
      // Breakfast lets people with early shifts eat before work.
      const open = (s.hour >= 6 && s.hour <= 7) || (s.hour >= 12 && s.hour <= 13) || (s.hour >= 18 && s.hour <= 19);
      if (!open) return 'Serving breakfast 6:00–7:00, lunch 12:00–13:00 and dinner 18:00–19:00.';
      return full(s);
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { needs: { food: 40, mood: -2 } },
      text: 'You stand in line with your tray. Lentil soup, bread, an apple. Nobody looks anybody in the eye.',
    }),
  },
  {
    id: 'dumpster_dive',
    category: 'street',
    icon: '🗑️',
    label: 'Dig through restaurant bins',
    hint: '1 hour · night · free, but you might get sick',
    unavailableReason: (s) => {
      if (s.hour >= 6 && s.hour < 22) return 'Only after closing time (22:00–6:00).';
      return full(s);
    },
    resolve: (s, rng) => {
      if (!s.tags.includes('trait_iron_stomach') && rng.chance(0.15)) {
        return {
          hours: 1,
          mode: 'awake',
          // Bad, but never the thing that kills you outright.
          effects: { needs: { food: 20, health: -Math.max(0, Math.min(14, s.needs.health - 5)), mood: -10, hygiene: -15 } },
          text: 'The chicken smelled fine. It was not fine. You spend the night doubled over.',
        };
      }
      return {
        hours: 1,
        mode: 'awake',
        effects: { needs: { food: 30, mood: -6, hygiene: -10 } },
        text: 'Half a pizza and some bread rolls, still in the bag. You eat behind the bins.',
      };
    },
  },
  {
    id: 'healthy_bowl',
    category: 'care',
    icon: '🥗',
    label: 'Healthy bowl ($12)',
    hint: '1 hour · food +35, health +4, mood +3',
    unavailableReason: (s) => {
      if (s.hour < 10 || s.hour >= 21) return 'The salad place is open 10:00–21:00.';
      if (s.money < 12) return 'You need $12.';
      return full(s);
    },
    resolve: () => ({
      hours: 1,
      mode: 'awake',
      effects: { money: -12, needs: { food: 35, health: 4, mood: 3 } },
      text: 'Grains, greens, chicken, a lot of sauce. You feel almost like a functioning adult.',
    }),
  },
  {
    id: 'restaurant',
    category: 'care',
    icon: '🍝',
    label: 'Dinner at a restaurant ($35)',
    hint: '2 hours · evenings · food +60, mood +20',
    unavailableReason: (s) => {
      if (s.hour < 17 || s.hour >= 22) return 'Restaurants serve dinner 17:00–22:00.';
      if (s.money < 35) return 'You need $35.';
      if (s.needs.hygiene < 40) return 'The waiter says they are fully booked. They are not (hygiene 40+).';
      return full(s);
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { money: -35, needs: { food: 60, mood: 20, health: 2 } },
      text: 'A table, a candle, a plate of pasta someone else made. For two hours you forget everything.',
    }),
  },
  {
    id: 'energy_drink',
    category: 'care',
    icon: '🥤',
    label: 'Energy drink ($3)',
    hint: 'Energy +20 now, health −3',
    unavailableReason: (s) => (s.money < 3 ? 'You need $3.' : null),
    resolve: () => ({
      hours: 0,
      mode: 'awake',
      effects: { money: -3, needs: { energy: 20, health: -3, food: 3 } },
      text: 'You down a can of something neon. Your heart agrees to keep going.',
    }),
  },
];
