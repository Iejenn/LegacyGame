import { describe, expect, it } from 'vitest';
import { genderOf } from './family';
import { newGame } from './newGame';
import { setSparkPref, sparkBlocker, sparkLeft, sparkProfile, sparkSwipe, SPARK_PER_DAY } from './spark';
import { messagesOf } from './wazzapp';
import type { GameState } from './types';

const ready = (seed: number): GameState => ({ ...newGame(seed), tags: [...newGame(seed).tags, 'has_address'] });

describe('spark', () => {
  it('a profile stays the same until you swipe', () => {
    const s = ready(1);
    expect(sparkProfile(s)).toEqual(sparkProfile(s));
    expect(sparkProfile(sparkSwipe(s, false))?.name).not.toBe(undefined);
  });

  it(`${SPARK_PER_DAY} profiles a day, swiping costs no time`, () => {
    let s = ready(2);
    for (let i = 0; i < SPARK_PER_DAY; i++) s = sparkSwipe(s, false);
    expect(sparkLeft(s)).toBe(0);
    expect(sparkProfile(s)).toBeNull();
    expect(sparkBlocker(s)).not.toBeNull();
    expect(s.hour).toBe(ready(2).hour);
    expect(sparkLeft({ ...s, day: s.day + 1 })).toBe(SPARK_PER_DAY);
  });

  it('"women" only shows women, and a match texts you on Wazzapp', () => {
    let matched = 0;
    for (let seed = 1; seed < 40; seed++) {
      const s = setSparkPref(ready(seed), 'women');
      expect(sparkProfile(s)!.gender).toBe('woman');
      const after = sparkSwipe({ ...s, rngState: seed * 7 }, true);
      const match = after.people.find((p) => p.metAt === 'Spark');
      if (!match) continue;
      matched++;
      expect(genderOf(match)).toBe('woman');
      expect(messagesOf(after).some((m) => m.personId === match.id && m.from === 'them' && m.unread)).toBe(true);
    }
    expect(matched).toBeGreaterThan(3);
  });

  it('the match is who the profile showed', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = ready(seed);
      const profile = sparkProfile(s)!;
      const after = sparkSwipe({ ...s, rngState: seed * 7 }, true);
      const match = after.people.find((p) => p.metAt === 'Spark');
      if (!match) continue;
      expect(match.name).toBe(profile.name);
      expect(match.personality).toBe(profile.personality);
      expect(match.face).toBe(profile.face);
      return;
    }
  });
});

describe('faces', () => {
  it('relatives look related: skin within one shade of each other', async () => {
    const { personLook, SKINS } = await import('./looks');
    const s = newGame(3);
    const family = s.people.filter((p) => ['parent', 'sibling', 'grandparent'].includes(p.role));
    const shades = family.map((p) => SKINS.indexOf(personLook(s, p).skin));
    expect(Math.max(...shades) - Math.min(...shades)).toBeLessThanOrEqual(2);
  });

  it('a face never changes for the same person', async () => {
    const { personLook } = await import('./looks');
    const s = newGame(4);
    for (const p of s.people) expect(personLook(s, p)).toEqual(personLook(s, p));
  });
});

describe('your face', () => {
  it('you look like your parents: skin within one shade of the family', async () => {
    const { playerLook, familyOf, SKINS } = await import('./looks');
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = newGame(seed);
      const yours = SKINS.indexOf(playerLook(s).skin);
      expect(Math.abs(yours - familyOf(s).skin), `seed ${seed}`).toBeLessThanOrEqual(1);
    }
  });
});
