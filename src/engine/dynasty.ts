// Dynasty: one family story across lives.
//
// Every finished life is written into the family line (lineage) that the heir
// carries on. Parenting shapes who that heir becomes, and the family's name
// (feared or respected) follows the next generation around.

import { ageOn } from './age';
import { getCareer } from './content';
import { reachedMilestones } from './goals';
import { netWorth } from './money';
import type { GameState, LifeRecord, Person } from './types';

// ---------- Parenting ----------

export type Upbringing = 'reading' | 'sport' | 'music' | 'warmth';

/** Quality time adds up. Each point is roughly one evening. */
export function upbringingOf(p: Person): Record<Upbringing, number> {
  return { reading: 0, sport: 0, music: 0, warmth: 0, ...(p.upbringing ?? {}) };
}

/** What a childhood gives the heir: skill xp, and a trait when it was a big
 *  part of growing up. */
export function upbringingGifts(child: Person): { skills: Record<string, number>; traitIds: string[]; lines: string[]; tags: string[] } {
  const u = upbringingOf(child);
  const skills: Record<string, number> = {};
  const add = (k: string, v: number) => v > 0 && (skills[k] = (skills[k] ?? 0) + v);
  add('writing', u.reading * 10);
  add('tech', u.reading * 5);
  add('fitness', u.sport * 15);
  add('guitar', u.music * 15);
  add('people', u.warmth * 5);
  const traitIds: string[] = [];
  const lines: string[] = [];
  if (u.reading >= 40) {
    traitIds.push('quick_learner');
    lines.push('All those bedtime stories: you learn fast.');
  }
  if (u.sport >= 40) {
    traitIds.push('strong_back');
    lines.push('Years of football practice made you strong.');
  }
  if (u.warmth + u.reading + u.sport + u.music >= 120 && child.closeness >= 70) {
    traitIds.push('optimist');
    lines.push('You grew up feeling loved, and it shows.');
  }
  if (child.closeness < 25) {
    traitIds.push('gloomy');
    lines.push('Your parent was never really there. It left a mark.');
  }
  // Three years or more of private school (wealth.ts): a diploma and good habits.
  const tags: string[] = [];
  if ((child.upbringing?.school ?? 0) >= 150) {
    tags.push('has_diploma');
    add('discipline', 150);
    lines.push('Private school paid off: you leave with a diploma and good study habits. 🎓');
  }
  return { skills, traitIds, lines, tags };
}

/** A child who barely knew you won't carry on your name. */
export const refusesToInherit = (child: Person) => child.closeness < 10;

// ---------- The family line ----------

/** The job this life is remembered for: the current one, or the last one. */
function bestJob(s: GameState): string | null {
  if (!s.job) return s.careerHigh ?? null;
  const career = getCareer(s.job.careerId);
  return career ? `${career.levels[s.job.level].title} at ${career.employer}` : null;
}

export function recordLife(s: GameState): LifeRecord {
  const crime = Math.max(...['rep_petty', 'rep_drugs', 'rep_cyber', 'rep_cars'].map((k) => s.counters[k] ?? 0));
  return {
    generation: s.generation,
    name: s.name,
    age: ageOn(s, s.day),
    cause: s.causeOfDeath ?? '',
    netWorth: netWorth(s),
    job: bestJob(s),
    milestones: reachedMilestones(s).map(({ milestone }) => `${milestone.icon} ${milestone.title}`),
    children: s.people.filter((p) => p.role === 'child').map((p) => p.name),
    title: rememberedAs(s),
    infamous: s.tags.includes('has_record') && crime >= 30,
    respected: netWorth(s) >= 50_000 || reachedMilestones(s).length >= 8 || s.tags.includes('philanthropist'),
    donated: s.counters.donated ?? 0,
  };
}

/** Points for the whole family line: wealth, milestones and generations. */
export function dynastyScore(s: GameState): number {
  const lives = [...(s.lineage ?? []), recordLife(s)];
  return Math.round(
    // Money given away counts double: a name people thank you for.
    lives.reduce((sum, l) => sum + Math.max(0, l.netWorth) / 1000 + ((l.donated ?? 0) * 2) / 1000 + l.milestones.length * 25 + 50, 0),
  );
}

/** What the family name means for the next generation. */
export function familyReputation(lineage: LifeRecord[]): 'infamous' | 'respected' | null {
  const last = lineage[lineage.length - 1];
  if (!last) return null;
  if (last.infamous) return 'infamous';
  if (last.respected) return 'respected';
  return null;
}

// ---------- Remembered as ----------

/** One line that sums up a life, for the death screen and sharing. The most
 *  remarkable thing wins. */
export function rememberedAs(s: GameState): string {
  const age = ageOn(s, s.day);
  const worth = netWorth(s);
  const crime = Math.max(...['rep_petty', 'rep_drugs', 'rep_cyber', 'rep_cars'].map((k) => s.counters[k] ?? 0));
  const fame = Math.max(0, ...Object.entries(s.counters).filter(([k]) => k.startsWith('fame_')).map(([, v]) => v));
  const kids = s.people.filter((p) => p.role === 'child').length;
  const career = s.job ? getCareer(s.job.careerId) : undefined;
  const atTop = !!career && s.job!.level === career.levels.length - 1;
  if (crime >= 90) return 'The Kingpin';
  if (worth >= 1_000_000) return 'The Millionaire';
  if (atTop) return `The ${career!.levels[s.job!.level].title}`;
  if (fame >= 80) return 'The Star';
  if (s.tags.includes('fugitive')) return 'The One Who Got Away';
  if (kids >= 3) return 'The Heart of a Big Family';
  if (s.tags.includes('owns_house') && s.generation === 1) return 'From the Street to a Home';
  if (age >= 90) return 'The Survivor';
  if (s.tags.includes('has_record')) return 'The Outlaw';
  if (!s.tags.includes('has_address')) return 'The Wanderer';
  if (!s.careerHigh) return 'The Free Spirit';
  return 'An Ordinary Life, Well Lived';
}

/** Text for the share button. */
export function shareText(s: GameState): string {
  const r = recordLife(s);
  return (
    `${s.name}, remembered as "${rememberedAs(s)}". ` +
    `Died at ${r.age}${r.job ? ` as ${r.job}` : ''}, worth $${r.netWorth.toLocaleString()}` +
    `${r.milestones.length ? `, ${r.milestones.length} milestones` : ''}. ` +
    `Generation ${s.generation} of the family. Play Legacy: https://iejenn.github.io/LegacyGame/`
  );
}
