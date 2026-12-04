// Skills: what each one is, how far along you are, and — most important
// for players — where to get it. Every "needs skill X" message uses this,
// so a locked option always tells you what to do next.

import type { GameState } from './types';

/** Level n needs 50·n² xp (same curve as careers.skillLevel). */
const xpForLevel = (level: number) => 50 * level * level;

export const SKILL_INFO: Record<string, { name: string; icon: string; how: string }> = {
  tech: { name: 'Tech', icon: '💻', how: 'study at the library or do a coding bootcamp (Study tab); IT jobs and cybercrime too' },
  cooking: { name: 'Cooking', icon: '🍳', how: 'cook at home, try new recipes (Talent tab), kitchen jobs, or culinary school (Study tab)' },
  leadership: { name: 'Leadership', icon: '🧭', how: 'reach team lead or higher at work, run a business, or college (Study tab)' },
  discipline: { name: 'Discipline', icon: '⏱️', how: 'work shifts and go to night school' },
  fitness: { name: 'Fitness', icon: '💪', how: 'physical jobs (warehouse, courier, gym, fire service), walking a dog, drumming' },
  navigation: { name: 'Navigation', icon: '🧭', how: 'courier work' },
  people: { name: 'Social', icon: '🤝', how: 'go out for drinks, clubbing or concerts (Activities), spend time with people (People tab), drinks with coworkers, or jobs with customers: retail, the salon, the hotel, the estate agency' },
  vigilance: { name: 'Vigilance', icon: '👁️', how: 'security work' },
  care: { name: 'Care', icon: '🩺', how: 'care work at Sunrise Care, or a first aid course (Work tab)' },
  handiwork: { name: 'Handiwork', icon: '🔧', how: 'trades work at BuildRight, or the garage at Kwik Garage' },
  driving: { name: 'Driving', icon: '🚚', how: 'delivery and trucking jobs (needs a driving license)' },
  admin: { name: 'Admin', icon: '🗂️', how: 'office work, the bank, or a hotel' },
  teaching: { name: 'Teaching', icon: '📚', how: 'school jobs at Westside School' },
  content: { name: 'Content', icon: '📱', how: 'film and post videos (Talent tab, needs a phone)' },
  acting: { name: 'Acting', icon: '🎭', how: 'rehearse monologues and take small roles (Talent tab)' },
  gaming: { name: 'Gaming', icon: '🎮', how: 'play ranked games (Talent tab), needs a games console' },
  chess: { name: 'Chess', icon: '♟️', how: 'study openings (Talent tab), needs a chess set' },
  dj: { name: 'DJ-ing', icon: '🎧', how: 'practise mixes (Talent tab), needs DJ decks' },
  dance: { name: 'Dance', icon: '💃', how: 'dance classes and performing (Talent tab)' },
  stealth: { name: 'Stealth', icon: '🕶️', how: 'petty crime (Crime tab)' },
  singing: { name: 'Singing', icon: '🎤', how: 'practise and perform (Talent tab)' },
  guitar: { name: 'Guitar', icon: '🎸', how: 'practise and perform (Talent tab), needs a guitar' },
  drums: { name: 'Drums', icon: '🥁', how: 'practise and perform (Talent tab), needs drumsticks' },
  painting: { name: 'Painting', icon: '🎨', how: 'paint (Talent tab), needs a paint set' },
  writing: { name: 'Writing', icon: '✍️', how: 'write (Talent tab, needs a notebook) or work at The Daily Ledger' },
  photography: { name: 'Photography', icon: '📷', how: 'go out shooting (Talent tab), needs a camera' },
};

export function skillProgress(s: GameState, skill: string) {
  const xp = s.skills[skill] ?? 0;
  const level = Math.floor(Math.sqrt(xp / 50));
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, xp, pct: Math.round(((xp - from) / (to - from)) * 100) };
}

/** "Needs tech 2 (you: 1, 40% of the way). How: study at the library…" */
export function needsSkillText(s: GameState, skill: string, level: number): string {
  const p = skillProgress(s, skill);
  const name = SKILL_INFO[skill]?.name.toLowerCase() ?? skill;
  const how = SKILL_INFO[skill]?.how;
  return `Needs ${name} ${level} (you: ${p.level}${p.level === level - 1 ? `, ${p.pct}% of the way` : ''}).${how ? ` How: ${how}.` : ''}`;
}

/** Short form for lists of blockers: "tech 2 (you: 1)". */
export function skillShort(s: GameState, skill: string, level: number): string {
  const name = SKILL_INFO[skill]?.name.toLowerCase() ?? skill;
  return `${name} ${level} (you: ${skillProgress(s, skill).level})`;
}
