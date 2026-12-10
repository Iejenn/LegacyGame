// Shared bits about the people in your life, used by Wazzapp (your contacts)
// and Home (your pets). The old People app moved into those in v0.15.

import { interactionsFor, PERSONALITIES, personAge } from '../engine/people';
import { GENDER_ICON, genderOf, occupationLabel } from '../engine/family';
import { ownedPets } from '../engine/pets';
import type { GameState, Person, PersonRole } from '../engine/types';

export const ROLE_LABEL: Record<PersonRole, string> = {
  friend: 'Friend',
  dating: 'Dating',
  partner: 'Partner',
  spouse: 'Spouse',
  child: 'Child',
  ex: 'Ex',
  parent: 'Parent',
  sibling: 'Sibling',
  grandparent: 'Grandparent',
  roommate: 'Roommate',
  rival: 'Rival at work',
};

/** "Match" for a Spark match you haven't asked out yet; otherwise their role. */
export const roleLabel = (p: Person) => (p.metAt === 'Spark' && p.role === 'friend' ? 'Match' : ROLE_LABEL[p.role]);

/** "Not close enough (closeness 45+)" → 45. */
const closenessGate = (blocker: string | null) => {
  const m = blocker?.match(/closeness (\d+)\+/);
  return m ? Number(m[1]) : null;
};

/** One line about someone: who they are to you, age, where you met, job, character. */
export function personLine(state: GameState, p: Person): string {
  return [
    `${GENDER_ICON[genderOf(p)]} ${roleLabel(p)}`,
    String(personAge(state, p)),
    p.metAt !== 'home' && p.metAt !== 'birth' ? `met at ${p.metAt}` : '',
    personAge(state, p) >= 18 ? (occupationLabel(p.occupation) ?? '') : '',
    p.personality && p.role !== 'child' ? PERSONALITIES[p.personality].name.toLowerCase() : '',
    p.livesWithYou ? 'lives with you' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** What unlocks when you get closer: "45+ ask to stay a while · 60+ move in". */
export function closerLine(state: GameState, p: Person): string | null {
  const locked = interactionsFor(state, p)
    .map((i) => ({ label: i.label, need: closenessGate(i.blocker) }))
    .filter((i): i is { label: string; need: number } => i.need !== null)
    .sort((a, b) => a.need - b.need);
  if (locked.length === 0) return null;
  return `Closer: ${locked.map((l) => `${l.need}+ ${l.label[0].toLowerCase()}${l.label.slice(1)}`).join(' · ')}`;
}

/** Your pets, on the Home app. */
export function PetsCard({ state }: { state: GameState }) {
  const pets = ownedPets(state);
  if (pets.length === 0) return null;
  return (
    <div className="owned">
      Pets:{' '}
      {pets.map(({ pet, years }) => (
        <span key={pet.id} className="chip">
          {pet.icon} {pet.name}
          {years > 0 ? ` · ${years}y with you` : ''}
        </span>
      ))}
    </div>
  );
}
