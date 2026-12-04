// Petty crime: rep unlocks rungs, heat, fines, jail and records.

import { describe, expect, it } from 'vitest';
import { pauseReason, skip } from './autopilot';
import { promotionBlockers } from './careers';
import { processCrimeAtMidnight } from './crime';
import { newGame } from './newGame';
import { tick } from './tick';
import { getAction } from './actions';
const getActionReason = (s: Parameters<typeof tick>[0], id: string) => getAction(id)!.unavailableReason(s);
import type { GameState } from './types';

const base = (over: Partial<GameState> = {}): GameState => ({ ...newGame(1), traitIds: [], tags: [], ...over });

describe('crime', () => {
  it('higher rungs need street rep', () => {
    const s = base({ hour: 23 });
    expect(tick(s, 'crime_burglary')).toBe(s);
    expect(tick(s, 'crime_pickpocket')).not.toBe(s);
  });

  it('doing crime builds rep and heat', () => {
    let s = base({ hour: 12 });
    for (let i = 0; i < 5 && !s.counters.priors; i++) s = tick(s, 'crime_pickpocket');
    expect(s.counters.heat).toBeGreaterThan(0);
  });

  it('heat cools down over time', () => {
    const s = processCrimeAtMidnight(base({ counters: { heat: 10 } }));
    expect(s.counters.heat).toBe(7);
  });

  it('jail blocks everything except serving time, then releases you', () => {
    let s = base({ day: 3, counters: { jail_until: 5 } });
    expect(tick(s, 'beg')).toBe(s);
    s = skip(s, 'week');
    expect(s.counters.jail_until).toBe(0);
    expect(s.log.some((e) => e.text.startsWith('Released'))).toBe(true);
  });

  it('getting caught enough eventually lands you in jail with a record', () => {
    let s = base({ hour: 12, money: 0 });
    for (let i = 0; i < 400 && !(s.counters.jail_until > s.day); i++) {
      // Random events may ask a question; this test only cares about the crime.
      s = tick({ ...s, hour: 12, pendingChoice: null, needs: { ...s.needs, energy: 90, food: 90, health: 90 } }, 'crime_pickpocket');
    }
    expect(s.counters.jail_until).toBeGreaterThan(s.day);
    expect(s.tags).toContain('has_record');
  });

  it('a record blocks security work and retail management', () => {
    const s = base({
      tags: ['has_record', 'has_address', 'has_security_license'],
      leads: [{ careerId: 'security', expiresDay: 9 }],
      day: 2,
      hour: 10,
    });
    expect(tick(s, 'apply_security')).toBe(s);
    const retail = base({
      day: 5000,
      tags: ['has_record'],
      skills: { leadership: 9999 },
      job: { careerId: 'retail', level: 2, performance: 99, startedLevelDay: 1, lastShiftDay: 1, missedShifts: 0, unpaidWages: 0 },
    });
    expect(promotionBlockers(retail)).toContain('a clean criminal record');
  });
});

describe('crime paths', () => {
  it('the drug path stays hidden until you know a dealer', async () => {
    const { getAction } = await import('./actions');
    const runner = getAction('crime_drug_runner')!;
    expect(runner.hidden!(base())).toBe(true);
    expect(runner.hidden!(base({ tags: ['knows_dealer'] }))).toBe(false);
  });

  it('cybercrime needs a laptop and trains tech', () => {
    const s = base({ hour: 12 });
    expect(tick(s, 'crime_cyber_phishing')).toBe(s);
    const after = tick({ ...s, tags: ['has_laptop'] }, 'crime_cyber_phishing');
    expect(after.skills.tech).toBeGreaterThan(0);
  });

  it('the library builds tech honestly', () => {
    const s = tick(base({ hour: 10 }), 'library');
    expect(s.skills.tech).toBe(15);
  });
});

describe('events in jail', () => {
  it('no street or life events happen while you are inside; only jail events', async () => {
    const { STORYLETS } = await import('./content');
    const { conditionsPass } = await import('./conditions');
    const jailed = base({ day: 10, hour: 16, counters: { jail_until: 100 }, money: 1000, tags: ['has_phone'] });
    for (const st of STORYLETS) {
      const ok = conditionsPass(jailed, st.when, 'serve_time');
      if (ok) expect(st.when.inJail, st.id).toBe(true);
    }
    // And jail events never happen outside.
    const free = base({ hour: 16 });
    for (const st of STORYLETS.filter((x) => x.when.inJail)) expect(conditionsPass(free, st.when, 'serve_time')).toBe(false);
  });
});

describe('skipping in jail', () => {
  it('bill warnings do not pause a skip while inside, release does', async () => {
    const { pauseReason } = await import('./autopilot');
    const jailed = base({ counters: { jail_until: 100 }, day: 10 });
    const warn = [{ day: 10, hour: 0, kind: 'warning' as const, text: 'Medical debt of $20 is overdue. You have 1 day to pay.' }];
    expect(pauseReason(warn, jailed)).toBeNull();
    const out = base({ day: 100 });
    expect(pauseReason([{ day: 100, hour: 0, kind: 'event' as const, text: 'Released. You walk out.' }], out)).toBe("You're out of jail.");
  });
  it('in jail you can only serve time, work out, join a crew or try to escape', async () => {
    const { ACTIONS } = await import('./actions');
    const jailed = base({ counters: { jail_until: 100 }, day: 10, money: 500 });
    const visible = ACTIONS.filter((a) => !a.hidden?.(jailed)).map((a) => a.id);
    expect(visible.sort()).toEqual(['jail_escape', 'jail_gang', 'jail_workout', 'serve_time']);
  });
});

describe('things to do inside', () => {
  // Was a bug: the engine only let "Serve your time" through in jail.
  it('working out, joining a crew and escaping all work in jail', () => {
    const jailed = { ...newGame(5), hour: 23, counters: { ...newGame(5).counters, jail_until: 10 } };
    const worked = tick(jailed, 'jail_workout');
    expect(worked.skills.fitness ?? 0).toBeGreaterThan(jailed.skills.fitness ?? 0);
    expect(tick(jailed, 'jail_gang').tags).toContain('prison_crew');
    const tried = tick(jailed, 'jail_escape');
    expect(tried.hour).not.toBe(jailed.hour);
    // Normal actions stay blocked.
    expect(tick(jailed, 'day_labour')).toBe(jailed);
  });
});

describe('skipping with low health', () => {
  // Was a bug: starting a skip at health 30 paused after every hour.
  it('keeps going when health is already low, but stops if it gets worse', () => {
    expect(pauseReason([], { ...newGame(3), needs: { ...newGame(3).needs, health: 30 } }, 30)).toBeNull();
    expect(pauseReason([], { ...newGame(3), needs: { ...newGame(3).needs, health: 19 } }, 30)).toMatch(/dangerously low/);
    expect(pauseReason([], { ...newGame(3), needs: { ...newGame(3).needs, health: 35 } }, 50)).toMatch(/dangerously low/);
  });

  it('a week skip at health 30 is not stopped by the health warning', () => {
    let s = { ...newGame(3), money: 200, needs: { ...newGame(3).needs, health: 30, food: 80 } };
    // Random events can still pause it; clear them and keep skipping.
    for (let i = 0; i < 10 && s.day < 4; i++) s = { ...skip(s, 'week'), pendingChoice: null };
    expect(s.log.filter((e) => e.text.includes('dangerously low'))).toEqual([]);
    expect(s.day).toBeGreaterThan(3);
  });
});

describe('being sick with a job', () => {
  it('too sick to work counts as calling in sick, not a no-show', async () => {
    const { processJobAtMidnight } = await import('./careers');
    const base = newGame(3);
    // Find a weekday after a missed workday by trying a few days.
    for (let day = 3; day < 12; day++) {
      const s = { ...base, day, needs: { ...base.needs, health: 15 }, job: { careerId: 'dishwasher', performance: 50, missedShifts: 0, lastShiftDay: 0, hiredDay: 0, unpaidWages: 0, rank: 0 } as never };
      const out = processJobAtMidnight(s);
      if (out.log.some((e) => e.text.includes('called in sick'))) {
        expect(out.job?.missedShifts).toBe(0);
        return;
      }
    }
    throw new Error('no workday found');
  });
});

describe('at home', () => {
  it('shower and nap at home; no restroom or soup kitchen', async () => {
    const { getAction } = await import('./actions');
    const home = tick({ ...newGame(2), hour: 10, money: 400 }, 'rent_room');
    expect(getAction('soup_kitchen')!.hidden?.(home)).toBe(true);
    expect(getAction('wash')!.hidden?.(home)).toBe(true);
    const dirty = { ...home, hour: 2, pendingChoice: null, needs: { ...home.needs, hygiene: 20, energy: 40 } };
    expect(tick(dirty, 'shower_home').needs.hygiene).toBeGreaterThan(60);
    expect(tick(dirty, 'nap_home').needs.energy).toBeGreaterThan(50);
  });
});

describe('sleeping at home', () => {
  it('bed at 20:00 sleeps until 7:00, or until the alarm', async () => {
    const { setAlarm } = await import('./housing');
    const home = { ...tick({ ...newGame(2), hour: 10, money: 400 }, 'rent_room'), pendingChoice: null };
    const evening = { ...home, hour: 20, needs: { ...home.needs, energy: 40 } };
    expect(tick(evening, 'sleep_room').hour).toBe(7);
    expect(tick(setAlarm(evening, 6), 'sleep_room').hour).toBe(6);
  });
});

describe('starting jobs without a home', () => {
  it('warehouse, building site and garage hire you homeless; promotion needs an address', () => {
    for (const id of ['warehouse', 'trades', 'mechanic']) {
      const s = { ...newGame(4), hour: 10, needs: { ...newGame(4).needs, hygiene: 60 }, leads: [{ careerId: id, expiresDay: 50, source: 'board' }] };
      expect(getActionReason(s, `apply_${id}`)).toBeNull();
      const worker = { ...s, day: 5000, skills: { leadership: 9999, discipline: 9999 }, job: { careerId: id, level: 0, performance: 99, startedLevelDay: 1, lastShiftDay: 1, missedShifts: 0, unpaidWages: 0 } } as never;
      expect(promotionBlockers(worker)).toContain('a home address');
    }
  });
});

describe('the shelter', () => {
  it('checking in at 18:00 lets you sleep until 7:00', () => {
    const s = { ...newGame(6), hour: 18, needs: { ...newGame(6).needs, energy: 40 } };
    const slept = tick(s, 'sleep_shelter');
    expect(slept.hour).toBe(7);
  });
});

describe('skills while skipping', () => {
  it('skipping a week practises your strongest talent', () => {
    let s: GameState = { ...newGame(11), money: 300, skills: { ...newGame(11).skills, singing: 100 } };
    for (let i = 0; i < 10 && s.day < 8; i++) s = { ...skip(s, 'week'), pendingChoice: null };
    expect(s.skills.singing).toBeGreaterThan(100);
  });

  it('going out for drinks trains Social', () => {
    const s = { ...newGame(12), hour: 20, money: 100, needs: { ...newGame(12).needs, hygiene: 80 } };
    expect(tick(s, 'go_out_bar').skills.people ?? 0).toBeGreaterThan(s.skills.people ?? 0);
  });
});

describe('businesses with a manager', () => {
  // Player feedback: "hired a manager, after a year I'm broke".
  it('a cleaning company with a manager makes money over a year', async () => {
    const { processBusinessesAtMidnight } = await import('./business');
    let s: GameState = { ...newGame(13), money: 500, businesses: [{ id: 'cleaning', reputation: 40, boughtDay: 1, manager: true, daysWorked: 0, lastWorkedDay: 0 }] };
    for (let week = 1; week <= 52; week++) s = processBusinessesAtMidnight({ ...s, day: week * 7 + 1 });
    expect(s.businesses[0].reputation).toBeGreaterThanOrEqual(70); // a manager builds to 75; events (viral posts, reviews) can move it
    expect(s.money).toBeGreaterThan(5000);
  });

  it('nobody running it loses money', async () => {
    const { processBusinessesAtMidnight } = await import('./business');
    let s: GameState = { ...newGame(13), money: 5000, businesses: [{ id: 'cleaning', reputation: 40, boughtDay: 1, manager: false, daysWorked: 0, lastWorkedDay: 0 }] };
    for (let week = 1; week <= 8; week++) s = processBusinessesAtMidnight({ ...s, day: week * 7 + 1 });
    expect(s.money).toBeLessThan(5000);
  });
});

describe('dating app', () => {
  it('swiping for women only matches women', async () => {
    const { genderOf } = await import('./family');
    let matched = 0;
    for (let seed = 1; seed < 40; seed++) {
      const s = { ...newGame(seed), hour: 12, tags: [...newGame(seed).tags, 'has_phone', 'has_address'] };
      const after = tick(s, 'dating_app_women');
      const match = after.people.find((p) => p.metAt === 'a dating app');
      if (match) {
        matched++;
        expect(genderOf(match)).toBe('woman');
      }
    }
    expect(matched).toBeGreaterThan(3);
  });
});

describe('moving city', () => {
  // Player feedback: moving back and forth a few times starved them.
  it('one move a month, and you arrive fed', () => {
    const s: GameState = { ...newGame(14), hour: 8, money: 9000 };
    const moved = { ...tick(s, 'move_city'), pendingChoice: null };
    expect(moved.tags).toContain('big_city');
    expect(moved.needs.food).toBeGreaterThan(40);
    expect(tick({ ...moved, hour: 8, needs: { ...moved.needs, energy: 90, food: 90 } }, 'move_back').tags).toContain('big_city');
    // After a month you can go back home.
    expect(tick({ ...moved, day: moved.day + 31, hour: 8, needs: { ...moved.needs, energy: 90, food: 90 } }, 'move_back').tags).not.toContain('big_city');
  });
});

describe('are you sure?', () => {
  it('moving warns that you lose your job', async () => {
    const { getAction } = await import('./actions');
    const s = { ...newGame(15), job: { careerId: 'diner', level: 0, performance: 50, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0 } } as GameState;
    expect(getAction('move_city')!.confirm!(s)!.join(' ')).toMatch(/quit your job at Rosa/);
    expect(getAction('quit_job')!.confirm).toBeDefined();
  });
});

describe('skipping a month', () => {
  // Player feedback: a month skip stopped every 3–4 days.
  it('runs the whole month for a settled life', () => {
    let s: GameState = { ...newGame(1), hour: 10, money: 2000 };
    s = { ...tick(s, 'rent_room'), pendingChoice: null };
    s = { ...s, job: { careerId: 'warehouse', level: 0, performance: 60, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, hiredDay: 1 } as never, tags: [...s.tags, 'job_warehouse'] };
    let stops = 0;
    for (let i = 0; i < 6; i++) {
      const before = s.day;
      s = { ...skip(s, 'month'), pendingChoice: null };
      if (s.day - before < 28) stops++;
    }
    expect(stops).toBeLessThanOrEqual(1);
  });
});

describe('layoffs', () => {
  it('top performers with years in are much safer', async () => {
    const { layoffShield } = await import('./careers');
    const job = (performance: number, hiredDay: number) => ({ ...newGame(1), day: 1000, job: { careerId: 'gym', level: 0, performance, startedLevelDay: hiredDay, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, hiredDay } }) as GameState;
    expect(layoffShield(job(100, 1))).toBeLessThan(0.3);
    expect(layoffShield(job(30, 990))).toBeGreaterThan(0.75);
  });

  it('being laid off pays severance and leaves no bad reference', async () => {
    const { processJobAtMidnight } = await import('./careers');
    // In a recession, find a Saturday where you get laid off.
    for (let day = 2; day < 2000; day++) {
      const s = { ...newGame(1), day, counters: { ...newGame(1).counters, world_event: 1, world_until: 9999 }, job: { careerId: 'gym', level: 0, performance: 0, startedLevelDay: day, lastShiftDay: day - 1, missedShifts: 0, unpaidWages: 0, hiredDay: day } } as GameState;
      const out = processJobAtMidnight({ ...s, tags: [...s.tags] });
      if (out.log.some((e) => e.text.includes('laid off'))) {
        expect(out.money).toBeGreaterThan(s.money);
        expect(out.counters.ref_bad).toBeUndefined();
        return;
      }
    }
    throw new Error('never laid off');
  });
});

describe('the routine eats before work', () => {
  it('a settled worker is rarely starving', () => {
    let s: GameState = { ...newGame(1), hour: 10, money: 4000 };
    s = { ...tick(s, 'rent_room'), pendingChoice: null };
    s = { ...s, job: { careerId: 'gym', level: 0, performance: 60, startedLevelDay: 1, lastShiftDay: 0, missedShifts: 0, unpaidWages: 0, hiredDay: 1 } as never, tags: [...s.tags, 'job_gym'] };
    for (let i = 0; i < 3; i++) s = { ...skip(s, 'month'), pendingChoice: null };
    expect(s.log.filter((e) => e.text.includes('starving')).length).toBeLessThan(5);
  });
});

describe('going back to an old employer', () => {
  it('quitting on good terms keeps your level; switching costs one level', async () => {
    const { rehireLevel } = await import('./careers');
    const { getCareer } = await import('./content');
    const gym = getCareer('gym')!;
    const working = { ...newGame(16), day: 400, hour: 10, tags: [...newGame(16).tags, 'has_address', 'has_trainer_cert'], job: { careerId: 'gym', level: 2, performance: 90, startedLevelDay: 1, lastShiftDay: 399, missedShifts: 0, unpaidWages: 0, hiredDay: 1 } } as GameState;
    const quit = tick(working, 'quit_job');
    expect(quit.job).toBeNull();
    expect(rehireLevel(quit, gym)).toBe(2);
    const sloppy = tick({ ...working, job: { ...working.job!, performance: 40 } }, 'quit_job');
    expect(rehireLevel(sloppy, gym)).toBe(1);
  });
});
