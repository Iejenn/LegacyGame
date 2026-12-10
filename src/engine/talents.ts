// Talents: freelance creative work. No boss, no schedule, no promotions —
// just skill (practice) and fame (performing). Content in talents.json.
//
// - Practise anytime you have the gear: builds the skill and lifts mood.
// - Gigs unlock by skill level + fame and pay a random amount, scaled up
//   by skill and fame. Busking pays more when you look clean.
// - Fame (counter fame_<talent>) grows with every gig and from rare
//   breakthrough events (talent scout, viral video, gallery owner).

import { isWorkday } from './calendar';
import { skillLevel, TAG_NAMES } from './careers';
import { TALENTS } from './content';
import { needsSkillText, skillProgress } from './skills';
import { worldMod } from './world';
import type { ActionDef, ActionOutcome } from './actions';
import type { GameState, GigDef, TalentDef } from './types';
import type { Rng } from './rng';

export const FAME_MAX = 100;
export const fame = (s: GameState, talent: TalentDef) => Math.min(FAME_MAX, s.counters[`fame_${talent.id}`] ?? 0);

/** Practice has diminishing returns within a day: the first two sessions
 *  count fully, after that you're mostly going through the motions. */
function practiceXp(s: GameState, talent: TalentDef): number {
  const sameDay = s.counters[`practice_day_${talent.id}`] === s.day;
  const count = sameDay ? (s.counters[`practice_count_${talent.id}`] ?? 0) : 0;
  return count < 2 ? 10 : count < 4 ? 3 : 1;
}

const hasAll = (s: GameState, tags: string[] = []) => tags.every((t) => s.tags.includes(t));

// ---------- Focus ----------
// The talent you're working on: skipping time practises it twice a day
// (instead of whatever you're already best at).
export const focusTalent = (s: GameState): TalentDef | undefined => TALENTS[(s.counters.talent_focus ?? 0) - 1];
export const setFocus = (s: GameState, talentId: string | null): GameState => ({
  ...s,
  counters: { ...s.counters, talent_focus: talentId ? TALENTS.findIndex((t) => t.id === talentId) + 1 : 0 },
});

/** Has the player started this talent (practised or owns the gear)? */
export function talentStarted(s: GameState, talent: TalentDef): boolean {
  return (s.skills[talent.skill] ?? 0) > 0 || (talent.requiresTags?.length ? hasAll(s, talent.requiresTags) : false);
}

/** "(+10 · 45% to level 2)" after practising. */
function progressNote(s: GameState, skill: string, xp: number): string {
  const after = skillProgress({ ...s, skills: { ...s.skills, [skill]: (s.skills[skill] ?? 0) + xp } }, skill);
  const before = skillProgress(s, skill);
  return after.level > before.level ? `(+${xp} · level ${after.level}! 🎉)` : `(+${xp} · ${after.pct}% to level ${after.level + 1})`;
}

function practiceAction(talent: TalentDef): ActionDef {
  return {
    id: `practice_${talent.id}`,
    category: 'talent',
    icon: talent.icon,
    label: talent.practice.label,
    hint: talent.practice.hint,
    unavailableReason: (s) => {
      if (!hasAll(s, talent.requiresTags)) return talent.requiresText ?? 'You need the gear.';
      if (s.needs.energy < 15) return 'Too tired to practise.';
      return null;
    },
    resolve: (s) => {
      const kit = talent.id === 'drums' && s.tags.includes('has_drum_kit') && s.tags.includes('has_address');
      const sameDay = s.counters[`practice_day_${talent.id}`] === s.day;
      const xp = Math.round(practiceXp(s, talent) * (kit ? 1.5 : 1));
      return {
        hours: talent.id === 'painting' || talent.id === 'photography' ? 3 : 2,
        mode: 'awake',
        // Doing something you love is the best mood fix in the game.
        effects: {
          addSkillXp: { [talent.skill]: xp },
          needs: { mood: sameDay ? 2 : 7 },
          counters: {
            // counters only add, so "set to today" = add the difference
            [`practice_day_${talent.id}`]: s.day - (s.counters[`practice_day_${talent.id}`] ?? 0),
            [`practice_count_${talent.id}`]: sameDay ? 1 : -(s.counters[`practice_count_${talent.id}`] ?? 0) + 1,
          },
        },
        // Show the progress, so practising never feels like nothing happened.
        text: `${
          kit
            ? 'You practise on your own kit. It sounds enormous in the small room.'
            : `You practise ${talent.name.toLowerCase()}. ${skillLevel(s, talent.skill) < 2 ? 'Rough, but getting better.' : 'It flows more easily now.'}`
        } ${progressNote(s, talent.skill, xp)}`,
      };
    },
  };
}

function gigBlocker(s: GameState, talent: TalentDef, gig: GigDef): string | null {
  if (!hasAll(s, talent.requiresTags)) return talent.requiresText ?? 'You need the gear.';
  for (const tag of gig.requiresTags ?? []) {
    if (!s.tags.includes(tag)) return `Needs ${TAG_NAMES[tag] ?? tag.replace('has_', 'a ').replace('_', ' ')}.`;
  }
  const lvl = skillLevel(s, talent.skill);
  if (lvl < gig.minSkill) return `${needsSkillText(s, talent.skill, gig.minSkill)}`;
  if (fame(s, talent) < gig.minFame) return `Needs fame ${gig.minFame} (you: ${fame(s, talent)}).`;
  if (gig.weekendOnly && isWorkday(s.day)) return 'Weekends only.';
  if (gig.weekdaysOnly && !isWorkday(s.day)) return 'Weekdays only.';
  if (s.hour < gig.fromHour || s.hour > gig.toHour) return `Starts between ${gig.fromHour}:00 and ${gig.toHour}:00.`;
  if (s.needs.energy < 20) return 'Too tired to perform.';
  const last = s.counters[`gig_day_${talent.id}_${gig.id}`];
  const cooldown = gig.cooldownDays ?? 1;
  if (last !== undefined && s.day - last < cooldown) {
    return cooldown === 1 ? 'Already done today.' : `Next one in ${cooldown - (s.day - last)} days.`;
  }
  return null;
}

function gigAction(talent: TalentDef, gig: GigDef): ActionDef {
  return {
    id: `gig_${talent.id}_${gig.id}`,
    category: 'talent',
    icon: gig.icon,
    label: gig.label,
    hint: gig.hint,
    // Gigs far beyond your level stay hidden, so the path unfolds.
    hidden: (s) => !talentStarted(s, talent) || skillLevel(s, talent.skill) < gig.minSkill - 2,
    unavailableReason: (s) => gigBlocker(s, talent, gig),
    resolve: (s: GameState, rng: Rng): ActionOutcome => {
      const lvl = skillLevel(s, talent.skill);
      const f = fame(s, talent);
      let pay = rng.int(gig.payout[0], gig.payout[1]);
      // Better and better known = more money, within limits.
      pay *= 1 + Math.min(lvl - gig.minSkill, 10) * 0.05 + f / 200;
      if (gig.busking) pay *= 0.5 + s.needs.hygiene / 100;
      pay *= worldMod(s, 'gigPay');
      pay = Math.max(0, Math.round(pay));
      const good = pay >= (gig.payout[0] + gig.payout[1]) / 2;
      return {
        hours: gig.hours,
        mode: 'working',
        effects: {
          money: pay,
          counters: {
            // The more famous you are, the harder it is to grow further.
            // Busking makes you locally known; only bigger stages make you a star.
            [`fame_${talent.id}`]: Math.max(
              0,
              Math.min(
                Math.max(1, Math.round((good ? gig.fame : gig.fame / 2) * (1 - f / 110) ** 1.5)),
                (gig.fameCap ?? FAME_MAX) - f,
              ),
            ),
            [`gig_day_${talent.id}_${gig.id}`]: s.day - (s.counters[`gig_day_${talent.id}_${gig.id}`] ?? 0),
          },
          addSkillXp: { [talent.skill]: 3 },
          needs: { mood: good ? 10 : 2 },
        },
        text:
          pay === 0
            ? `${gig.label}: nobody pays tonight. Still, you did it.`
            : good
              ? `${gig.label}: it goes really well. $${pay}.`
              : `${gig.label}: a quiet one. $${pay}.`,
      };
    },
  };
}

export const TALENT_ACTIONS: ActionDef[] = TALENTS.flatMap((t) => [practiceAction(t), ...t.gigs.map((g) => gigAction(t, g))]);

/** Midnight on Mondays: fame fades a little if you stop performing. */
export function processTalentsAtMidnight(s: GameState): GameState {
  if ((s.day - 1) % 7 !== 0) return s;
  const counters = { ...s.counters };
  let changed = false;
  for (const t of TALENTS) {
    const key = `fame_${t.id}`;
    const lastGig = Math.max(0, ...t.gigs.map((g) => counters[`gig_day_${t.id}_${g.id}`] ?? 0));
    if ((counters[key] ?? 0) > 0 && s.day - lastGig > 7) {
      counters[key] = Math.max(0, counters[key] - 2);
      changed = true;
    }
  }
  return changed ? { ...s, counters } : s;
}
