// Quick activities: the fun (and expensive) side of life.
// Casino, lottery, trips, the doctor, therapy, cosmetic surgery.

import { ageOn } from './age';
import { habit, maxHealthFor } from './health';
import type { ActionDef } from './actions';
import type { GameState } from './types';

const adult = (s: GameState) => ageOn(s, s.day) >= 21;
const evening = (s: GameState) => s.hour >= 19 || s.hour <= 2;

function casino(id: string, label: string, bet: number, winChance: number, payout: number, hint: string): ActionDef {
  return {
    id,
    category: 'money',
    icon: '🎰',
    label: `${label} ($${bet})`,
    hint,
    hidden: (s) => !adult(s),
    unavailableReason: (s) => {
      if (!evening(s)) return 'The casino opens at 19:00.';
      if (s.money < bet) return `You need $${bet}.`;
      if (s.needs.hygiene < 40) return 'The doorman looks at your clothes and shakes his head.';
      return null;
    },
    resolve: (_s, rng) => {
      const win = rng.chance(winChance);
      return {
        hours: 1,
        mode: 'awake',
        // Gambling builds a habit like any other.
        effects: { money: win ? bet * (payout - 1) : -bet, needs: { mood: win ? 10 : -5 }, counters: { gambling: 3 } },
        text: win ? `You win! $${bet * payout} slides across the felt.` : `The house wins. Your $${bet} is gone.`,
      };
    },
  };
}

function trip(id: string, icon: string, label: string, cost: number, mood: number, text: string): ActionDef {
  return {
    // Booked leave, like a week off: no missed shifts while you're away.
    id,
    category: 'home',
    icon,
    label: `${label} ($${cost.toLocaleString()})`,
    hint: 'A week away · no missed shifts · cures burnout · one trip every 3 months',
    unavailableReason: (s) => {
      if (s.money < cost) return `You need $${cost.toLocaleString()}.`;
      if (s.day - (s.counters.vacation_day ?? -999) < 90) return 'You had time off recently. Every 3 months.';
      return null;
    },
    resolve: () => ({
      hours: 2,
      mode: 'awake',
      effects: { money: -cost, removeTags: ['burnout'], markDay: ['vacation_day'], needs: { mood, energy: 25, health: 8 } },
      text,
    }),
  };
}

export const ACTIVITY_ACTIONS: ActionDef[] = [
  casino('casino_roulette', 'Roulette on red', 20, 0.486, 2, 'Evenings · 21+ · almost a coin flip, the house edge is small'),
  casino('casino_blackjack', 'Blackjack', 100, 0.47, 2, 'Evenings · 21+ · bigger bets, bigger swings'),
  {
    id: 'lottery_ticket',
    category: 'money',
    icon: '🎟️',
    label: 'Lottery ticket ($2)',
    hint: 'Once a day · 1 in 50 wins $20 · 1 in 200,000 wins $250,000',
    unavailableReason: (s) => {
      if (s.money < 2) return 'You need $2.';
      if (s.counters.lottery_day === s.day) return 'One ticket a day.';
      return null;
    },
    resolve: (_s, rng) => {
      const jackpot = rng.chance(1 / 200_000);
      const small = !jackpot && rng.chance(1 / 50);
      return {
        hours: 0,
        mode: 'awake',
        effects: { money: jackpot ? 250_000 : small ? 18 : -2, markDay: ['lottery_day'], needs: { mood: jackpot ? 60 : small ? 5 : 0 } },
        text: jackpot
          ? '🎉 Six numbers. SIX NUMBERS. You read it twelve times. $250,000.'
          : small
            ? 'Three numbers! $20. Not life-changing, but it\'s a nice feeling.'
            : 'Nothing. Next time. (There\'s always a next time.)',
      };
    },
  },
  trip('trip_beach', '🏖️', 'Beach week', 600, 35, 'A week at the coast: sun, salt, cheap wine. You come back a different colour.'),
  trip('trip_city', '🗼', 'City trip abroad', 1400, 45, 'A week in a city you\'d only seen in films. Museums, bad directions, the best meal of your life.'),
  trip('trip_world', '🌍', 'Trip around the world', 8000, 70, 'Six countries in a blur of airports and wonder. You come home with stories for the rest of your life.'),
  {
    id: 'see_doctor',
    category: 'care',
    icon: '🩺',
    label: 'See a doctor ($80)',
    hint: 'Weekdays · health back up · insurance pays 90%',
    unavailableReason: (s) => {
      const cost = s.tags.includes('has_health_insurance') ? 8 : 80;
      if (s.hour < 8 || s.hour >= 18) return 'The clinic is open 8:00–18:00.';
      if (s.money < cost) return `You need $${cost}.`;
      if (s.needs.health >= maxHealthFor(s) - 2) return "You're as healthy as you're going to get.";
      return null;
    },
    resolve: (s) => {
      const cost = s.tags.includes('has_health_insurance') ? 8 : 80;
      const advice = habit(s, 'smoke') >= 40 ? ' "And stop smoking."' : habit(s, 'junk') >= 50 ? ' "Fewer burgers, more vegetables."' : '';
      return {
        hours: 2,
        mode: 'awake',
        effects: { money: -cost, needs: { health: 25 } },
        text: `The doctor checks you over, writes a prescription and sends you home.${advice}`,
      };
    },
  },
  {
    id: 'therapy',
    category: 'care',
    icon: '🛋️',
    label: 'Therapy session ($70)',
    hint: 'Once a week · mood up · a dozen sessions can change how you see things',
    unavailableReason: (s) => {
      if (s.money < 70) return 'You need $70.';
      if (s.day - (s.counters.therapy_day ?? -99) < 7) return 'Once a week.';
      if (s.hour < 9 || s.hour >= 19) return 'Sessions are 9:00–19:00.';
      return null;
    },
    resolve: (s) => {
      const sessions = (s.counters.therapy_sessions ?? 0) + 1;
      // After twelve sessions a gloomy outlook can lift for good.
      const breakthrough = sessions === 12 && s.tags.includes('trait_gloomy');
      return {
        hours: 1,
        mode: 'awake',
        effects: {
          money: -70,
          markDay: ['therapy_day'],
          counters: { therapy_sessions: 1 },
          needs: { mood: 15 },
          ...(breakthrough ? { removeTags: ['trait_gloomy', 'burnout'] } : {}),
        },
        text: breakthrough
          ? 'Session twelve. Something shifts. The grey filter you\'ve seen the world through is... lighter. (Gloomy is gone.)'
          : 'An hour of talking, a box of tissues, and a little more room in your head.',
      };
    },
  },
  {
    id: 'cosmetic_surgery',
    category: 'care',
    icon: '💉',
    label: 'Cosmetic surgery ($6,000)',
    hint: 'Looks +15 · two weeks to recover · small chance it goes wrong',
    hidden: (s) => ageOn(s, s.day) < 21,
    unavailableReason: (s) => (s.money < 6000 ? 'You need $6,000.' : null),
    resolve: (s, rng) => {
      const botched = rng.chance(0.08);
      const looks = s.counters.looks ?? 50;
      const delta = botched ? -10 : Math.min(15, 95 - looks);
      return {
        hours: 6,
        mode: 'awake',
        effects: { money: -6000, counters: { looks: delta }, needs: { health: botched ? -25 : -10, mood: botched ? -25 : 15 }, markDay: ['injured_day'] },
        text: botched
          ? 'Something went wrong. Infection, a second operation, and a face that isn\'t quite yours. Looks −10.'
          : 'Bandages for two weeks, then the mirror. Huh. Looks +15.',
      };
    },
  },
];
