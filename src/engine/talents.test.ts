// Talents: practice builds skill and mood; gigs need skill + fame.

import { describe, expect, it } from 'vitest';
import { getAction } from './actions';
import { newGame } from './newGame';
import { tick } from './tick';
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], skills: {}, ...over });

describe('talents', () => {
  it('singing is free to practise and lifts your mood', () => {
    const start = base({ hour: 10 });
    const s = tick(start, 'practice_singing');
    expect(s.skills.singing).toBe(10);
    expect(s.needs.mood).toBeGreaterThan(start.needs.mood - 5);
  });

  it('guitar needs a guitar', () => {
    const s = base({ hour: 10 });
    expect(tick(s, 'practice_guitar')).toBe(s);
    expect(tick({ ...s, tags: ['has_guitar'] }, 'practice_guitar').skills.guitar).toBe(10);
  });

  it('gigs stay hidden until you have started the talent', () => {
    const busk = getAction('gig_singing_busk')!;
    expect(busk.hidden!(base())).toBe(true);
    expect(busk.hidden!(base({ skills: { singing: 20 } }))).toBe(false);
  });

  it('bar gigs need skill and fame', () => {
    const s = base({ hour: 20, skills: { singing: 2000 } }); // level 6
    expect(getAction('gig_singing_bar')!.unavailableReason(s)).toMatch(/fame 20/);
    const famous = { ...s, counters: { fame_singing: 25 } };
    const after = tick(famous, 'gig_singing_bar');
    expect(after.money).toBeGreaterThan(famous.money);
    expect(after.counters.fame_singing).toBeGreaterThan(25);
  });

  it('weekend market only on weekends', () => {
    const s = base({ day: 3, hour: 9, tags: ['has_paints'], skills: { painting: 900 } });
    expect(getAction('gig_painting_market')!.unavailableReason(s)).toBe('Weekends only.');
    expect(getAction('gig_painting_market')!.unavailableReason({ ...s, day: 6 })).toBeNull();
  });
});

describe('talent limits', () => {
  it('practice gives less after two sessions in a day', () => {
    let s = base({ hour: 8 });
    const gains: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = s.skills.singing ?? 0;
      s = tick({ ...s, needs: { ...s.needs, energy: 90, food: 90 } }, 'practice_singing');
      gains.push(s.skills.singing - before);
    }
    expect(gains).toEqual([10, 10, 3, 3, 1]);
  });

  it('gigs have a cooldown', () => {
    const s = tick(base({ hour: 19, skills: { singing: 500 } }), 'gig_singing_open_mic'); // 19→22, same day
    expect(getAction('gig_singing_open_mic')!.unavailableReason({ ...s, hour: 20 })).toMatch(/Next one in \d days/);
  });
});

it('busking alone only makes you locally known', () => {
  let s = base({ hour: 12, skills: { singing: 100 } });
  for (let day = 1; day < 80; day++) {
    s = tick({ ...s, day, hour: 12, pendingChoice: null, needs: { ...s.needs, energy: 90, food: 90, hygiene: 90 } }, 'gig_singing_busk');
  }
  // Busking caps at 15 local fame; random life events (going viral, a bad
  // week) can nudge it, so allow some room either side.
  expect(s.counters.fame_singing).toBeGreaterThanOrEqual(8);
  expect(s.counters.fame_singing).toBeLessThanOrEqual(30);
});
