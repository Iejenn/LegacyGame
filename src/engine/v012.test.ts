// v0.12: childhood, customisation, fame careers, activities, title, jail, backups.

import { describe, expect, it } from 'vitest';
import { answerMoment, finishChildhood, liveYear, nextYear, startChildhood } from './childhood';
import { rememberedAs, shareText } from './dynasty';
import { newGame } from './newGame';
import { tick } from './tick';
import { backupFile, readBackup } from '../saves';
import type { GameState } from './types';

describe('v0.12', () => {
  it('a childhood: a focus per year, a moment, and studying gets you a diploma', () => {
    let s = startChildhood({ ...newGame(4), startAge: 18 }, 10);
    for (let i = 0; i < 20 && s.childhood; i++) {
      s = liveYear(s, 'study');
      if (s.childhood?.moment) s = answerMoment(s, 0);
      s = nextYear(s);
    }
    expect(s.childhood).toBeUndefined();
    expect(s.tags).toContain('has_diploma');
    expect(s.skills.writing).toBeGreaterThan(100);
  });

  it('skipping childhood ends it right away', () => {
    expect(finishChildhood(startChildhood(newGame(4), 3)).childhood).toBeUndefined();
  });

  it('you can pick a name and gender; looks are set', () => {
    const s = newGame(9, undefined, { name: 'Sam Rivera', gender: 'woman' });
    expect(s.name).toBe('Sam Rivera');
    expect(s.gender).toBe('woman');
    expect(s.counters.looks).toBeGreaterThanOrEqual(20);
  });

  it('pro sport wants fitness and youth', async () => {
    const { getCareer } = await import('./content');
    const sports = getCareer('sports')!;
    expect(sports.hire.minSkills?.fitness).toBe(5);
    expect(sports.hire.maxAge).toBe(27);
  });

  it('lottery once a day; the casino is for adults in the evening', () => {
    const s: GameState = { ...newGame(4), hour: 20, money: 100, startAge: 25 };
    const once = tick(s, 'lottery_ticket');
    expect(tick(once, 'lottery_ticket')).toBe(once);
    expect(tick({ ...s, startAge: 18 }, 'casino_roulette')).toEqual({ ...s, startAge: 18 });
  });

  it('every life gets a title to be remembered by, and a shareable line', () => {
    const s = { ...newGame(4), alive: false, causeOfDeath: 'old age' };
    expect(rememberedAs(s).length).toBeGreaterThan(3);
    expect(shareText(s)).toContain('iejenn.github.io');
  });

  it('backups round-trip', () => {
    const s = newGame(4);
    expect(readBackup(backupFile(s).text)?.name).toBe(s.name);
    expect(readBackup('nonsense')).toBeNull();
  });
});
