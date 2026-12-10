// Start-screen sheets: choose a challenge, achievements, Hall of Fame.

import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, CHALLENGES } from '../engine/meta';
import type { HallEntry } from '../metaStore';
import type { Gender } from '../engine/types';

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  // Only the popup scrolls, not the page behind it.
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <section className="sheet help" onClick={(e) => e.stopPropagation()}>
        {/* Close at the top too, so long sheets (What's new) don't need scrolling to the end. */}
        <button className="sheet-x" onClick={onClose} aria-label="Close">
          ✕
        </button>
        {children}
        <button className="mini-btn sheet-close" onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}

export interface NewLifeChoice {
  challenge?: string;
  fromBirth: boolean;
  name?: string;
  gender?: Gender;
}

/** The new-life sheet: who you are, where the story begins, and an optional challenge. */
export function ChallengeSheet({ onPick, onClose }: { onPick: (c: NewLifeChoice) => void; onClose: () => void }) {
  const [birth, setBirth] = useState(false);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | undefined>(undefined);
  const [challenge, setChallenge] = useState<string | undefined>(undefined);
  const chosen = CHALLENGES.find((c) => c.id === challenge);
  return (
    <Sheet label="New life" onClose={onClose}>
      <div className="sheet-kicker">A new life</div>

      <h3 className="newlife-h">Who are you?</h3>
      {/* Optional: leave empty for a random name and gender. */}
      <input
        className="name-input"
        placeholder="Name (leave empty for a random one)"
        value={name}
        maxLength={30}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="segmented seg4" role="radiogroup" aria-label="Gender">
        {([undefined, 'woman', 'man', 'nonbinary'] as const).map((g) => (
          <button key={g ?? 'random'} role="radio" aria-checked={gender === g} className={gender === g ? 'on' : ''} onClick={() => setGender(g)}>
            {g === undefined ? 'Random' : g === 'nonbinary' ? 'Non-binary' : g === 'woman' ? 'Woman' : 'Man'}
          </button>
        ))}
      </div>

      <h3 className="newlife-h">Where does your story begin?</h3>
      <div className="newlife-starts" role="radiogroup" aria-label="Start">
        <button role="radio" aria-checked={!birth} className={`goal ${!birth ? 'picked' : ''}`} onClick={() => setBirth(false)}>
          <span className="goal-icon" aria-hidden>
            🧳
          </span>
          <span className="goal-body">
            {chosen?.id === 'broke' ? (
              <>
                <strong>At 18, on your own</strong>
                <small>Kicked out with $0 and a bag. Straight into the hard part.</small>
              </>
            ) : (
              <>
                <strong>At 18, at home</strong>
                <small>$250, your phone, and your parents' spare room for $50 a week. Moving out is up to you.</small>
              </>
            )}
          </span>
        </button>
        <button role="radio" aria-checked={birth} className={`goal ${birth ? 'picked' : ''}`} onClick={() => setBirth(true)}>
          <span className="goal-icon" aria-hidden>
            👶
          </span>
          <span className="goal-body">
            <strong>From birth</strong>
            <small>Grow up first: school, friends, choices, one tap a year. At 18 you start with what you saved.</small>
          </span>
        </button>
      </div>

      <h3 className="newlife-h">
        Challenge <small>(optional)</small>
      </h3>
      <div className="newlife-chips" role="radiogroup" aria-label="Challenge">
        <button role="radio" aria-checked={!challenge} className={`chip-btn ${!challenge ? 'on' : ''}`} onClick={() => setChallenge(undefined)}>
          None
        </button>
        {CHALLENGES.map((c) => (
          <button key={c.id} role="radio" aria-checked={challenge === c.id} className={`chip-btn ${challenge === c.id ? 'on' : ''}`} onClick={() => setChallenge(c.id)}>
            {c.icon} {c.name}
          </button>
        ))}
      </div>
      {chosen && <p className="sheet-text">{chosen.rules}</p>}

      <button className="primary newlife-go" onClick={() => onPick({ challenge, fromBirth: birth, name: name.trim() || undefined, gender })}>
        Begin this life →
      </button>
    </Sheet>
  );
}

export function AchievementsSheet({ got, onClose }: { got: Set<string>; onClose: () => void }) {
  return (
    <Sheet label="Achievements" onClose={onClose}>
      <div className="sheet-kicker">
        Achievements {got.size}/{ACHIEVEMENTS.length}
      </div>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => (
          <div key={a.id} className={`ach ${got.has(a.id) ? 'got' : ''}`}>
            <strong>
              {got.has(a.id) ? a.icon : '🔒'} {a.title}
            </strong>
            {a.how}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

export function HallSheet({ hall, onClose }: { hall: HallEntry[]; onClose: () => void }) {
  return (
    <Sheet label="Hall of Fame" onClose={onClose}>
      <div className="sheet-kicker">Hall of Fame</div>
      {hall.length === 0 ? (
        <p className="sheet-text">No finished lives yet. Every life that ends is remembered here.</p>
      ) : (
        hall.map((h) => (
          <div key={h.at} className="hall-row">
            <span>
              <strong>{h.name}</strong> · {h.age} · gen {h.generation}
              <br />
              <small>{h.title ? `“${h.title}” · ` : ''}{h.job ?? 'no steady job'}</small>
            </span>
            <span>
              {/* Minus before the dollar sign, like on the life card. */}
              {h.netWorth < 0 ? '−' : ''}${Math.abs(h.netWorth).toLocaleString()}
              <br />
              <small>dynasty {h.dynastyScore.toLocaleString()}</small>
            </span>
          </div>
        ))
      )}
    </Sheet>
  );
}
