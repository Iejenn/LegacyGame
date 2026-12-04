// Start-screen sheets: choose a challenge, achievements, Hall of Fame.

import { useEffect } from 'react';
import { ACHIEVEMENTS, CHALLENGES } from '../engine/meta';
import type { HallEntry } from '../metaStore';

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

export function ChallengeSheet({ onPick, onClose }: { onPick: (id?: string) => void; onClose: () => void }) {
  return (
    <Sheet label="New life" onClose={onClose}>
      <div className="sheet-kicker">A new life</div>
      <div className="challenges">
        <button className="primary" onClick={() => onPick(undefined)}>
          Normal start · $25 and a family
        </button>
        {CHALLENGES.map((c) => (
          <button key={c.id} className="goal" onClick={() => onPick(c.id)}>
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
              <small>{h.job ?? 'no steady job'}</small>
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
