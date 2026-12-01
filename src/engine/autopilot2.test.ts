import { describe, expect, it } from 'vitest';
import { skip } from './autopilot';
import { newGame } from './newGame';

describe('skip with savings', () => {
  it('takes money out of savings instead of starving', () => {
    const s = { ...newGame(1), money: 0, tags: ['has_address', 'has_kitchen'], counters: { acct_savings: 5000 } };
    const after = skip(s, 'week');
    expect(after.counters.acct_savings).toBeLessThan(5000);
    expect(after.needs.food).toBeGreaterThan(20);
  });
});
