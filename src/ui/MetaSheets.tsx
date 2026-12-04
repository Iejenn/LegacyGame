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

export function ChallengeSheet({ onPick, onClose }: { onPick: (c: NewLifeChoice) => void; onClose: () => void }) {
  const [birth, setBirth] = useState(false);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | undefined>(undefined);
  const pick = (challenge?: string) => onPick({ challenge, fromBirth: birth, name: name.trim() || undefined, gender });
  return (
    <Sheet label="New life" onClose={onClose}>
      <div className="sheet-kicker">A new life</div>
      {/* Optional: leave empty for a random name and gender. */}
      <input
        className="name-input"
        placeholder="Name (optional, e.g. Sam Rivera)"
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
      <label className="year-dontask">
        <input type="checkbox" checked={birth} onChange={(e) => setBirth(e.target.checked)} /> Play from birth (your
        childhood, one tap per year, until you're kicked out at 18)
      </label>
      <div className="challenges">
        <button className="primary" onClick={() => pick(undefined)}>
          Normal start · $25 and a family
        </button>
        {CHALLENGES.map((c) => (
          <button key={c.id} className="goal" onClick={() => pick(c.id)}>
            <span className="goal-icon" aria-hidden>
              {c.icon}
            </span>
            <span className="goal-body">
              <strong>Challenge: {c.name}</strong>
              <small>{c.rules}</small>
            </span>
          </button>
        ))}
      </div>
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
              ${h.netWorth.toLocaleString()}
              <br />
              <small>dynasty {h.dynastyScore.toLocaleString()}</small>
            </span>
          </div>
        ))
      )}
    </Sheet>
  );
}
