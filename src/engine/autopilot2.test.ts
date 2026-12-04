import { describe, expect, it } from 'vitest';
import { skip } from './autopilot';
import { newGame } from './newGame';

describe('skip with savings', () => {
  it('takes money out of savings instead of starving', () => {
    const s = { ...newGame(1), money: 0, tags: ['has_address', 'has_kitchen'], counters: { acct_savings: 5000 } };
    // Random events can pause the skip; keep going until a week has passed.
    let after = skip(s, 'week');
    for (let i = 0; i < 20 && after.day < 8; i++) after = skip({ ...after, pendingChoice: null }, 'week');
    expect(after.counters.acct_savings).toBeLessThan(5000);
    expect(after.needs.food).toBeGreaterThan(20);
  });
});

describe('skip summary', () => {
  it('explains what the routine did, and the numbers add up', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const start = { ...newGame(seed), pendingChoice: null };
      const after = skip(start, 'week');
      const lines = after.log.slice(-3).map((e) => e.text);
      const routine = lines.find((t) => t.startsWith('Your routine:'));
      expect(routine, `seed ${seed}`).toBeTruthy();
      const summary = after.log[after.log.length - 1].text;
      const total = Number(summary.match(/Money ([+−])\$([\d,]+)/)!.slice(1).join('').replace('−', '-').replace(/[+,]/g, ''));
      // Sum every (+$x)/(−$x) in the routine line plus the "Bills, pay and events" part.
      const amounts = [...routine!.matchAll(/([+−])\$([\d,]+)/g)].map(
        (m) => (m[1] === '−' ? -1 : 1) * Number(m[2].replace(/,/g, '')),
      );
      // The meal group's money is listed once; the sum must match the total.
      expect(amounts.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });
});

describe('skill hints and shop', () => {
  it('a locked crime says how to get the missing skill', async () => {
    const { getAction } = await import('./actions');
    const s = { ...newGame(1), hour: 12, tags: ['has_laptop'], skills: { tech: 120 }, counters: { rep_cyber: 14 } };
    expect(getAction('crime_cyber_cards')!.unavailableReason(s)).toMatch(/tech 2 \(you: 1.*library/);
  });

  it('items you own disappear from the shop', async () => {
    const { getAction } = await import('./actions');
    const s = { ...newGame(1), inventory: ['laptop'] };
    expect(getAction('buy_laptop')!.hidden!(s)).toBe(true);
  });
});
