// The People tab: everyone in your life, how close you are, and what you
// can do together. Plus your pets.

import { interactionsFor, personAge, type InteractionKind } from '../engine/people';
import { ownedPets } from '../engine/pets';
import type { GameState, PersonRole } from '../engine/types';

const ROLE_LABEL: Record<PersonRole, string> = {
  friend: 'Friend',
  dating: 'Dating',
  partner: 'Partner',
  spouse: 'Spouse',
  child: 'Child',
  ex: 'Ex',
};

// Closest relationships first.
const ROLE_ORDER: PersonRole[] = ['spouse', 'partner', 'dating', 'child', 'friend', 'ex'];

interface Props {
  state: GameState;
  onInteract: (personId: number, kind: InteractionKind) => void;
}

export function PeoplePanel({ state, onInteract }: Props) {
  const people = [...state.people].sort(
    (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || b.closeness - a.closeness,
  );
  const pets = ownedPets(state);
  const due = state.counters.baby_due ?? 0;

  return (
    <div className="people">
      {due > state.day && (
        <div className="job-line people-note">👶 A baby is on the way: about {Math.ceil((due - state.day) / 30)} months to go.</div>
      )}
      {people.length === 0 && pets.length === 0 && (
        <div className="job">
          <div className="job-line">
            Nobody yet. Go out for drinks, try a dating app, or get to know people at work. Relationships need time:
            neglect someone and they drift away.
          </div>
        </div>
      )}
      {people.map((p) => (
        <div key={p.id} className="person">
          <div className="person-head">
            <div>
              <div className="person-name">{p.name}</div>
              <div className="person-sub">
                {ROLE_LABEL[p.role]} · {personAge(state, p)} · met at {p.metAt}
                {p.livesWithYou ? ' · lives with you' : ''}
              </div>
            </div>
            <strong className="person-close">{p.closeness}</strong>
          </div>
          <div className="bar">
            <div className={`bar-fill ${p.closeness < 25 ? 'danger' : ''}`} style={{ width: `${p.closeness}%` }} />
          </div>
          <div className="person-actions">
            {interactionsFor(state, p).map((i) => (
              <button
                key={i.kind}
                className="mini-btn"
                disabled={i.blocker !== null}
                title={i.blocker ?? ''}
                onClick={() => onInteract(p.id, i.kind)}
              >
                {i.label}
                {i.blocker && <small>🔒 {i.blocker}</small>}
              </button>
            ))}
          </div>
        </div>
      ))}
      {pets.length > 0 && (
        <div className="owned">
          Pets:{' '}
          {pets.map(({ pet, years }) => (
            <span key={pet.id} className="chip">
              {pet.icon} {pet.name}
              {years > 0 ? ` · ${years}y with you` : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
