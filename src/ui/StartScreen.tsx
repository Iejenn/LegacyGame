// The title screen: up to three lives. Each shows who that person is and
// how they're doing; continue, delete (with confirmation) or start fresh.

import { Face } from './Face';
import { playerLook } from '../engine/looks';
import { useState } from 'react';
import { ageOn } from '../engine/age';
import { shortDate } from '../engine/calendar';
import { getCareer, getTrait } from '../engine/content';
import { netWorth } from '../engine/money';
import type { GameState } from '../engine/types';
import type { Slots } from '../saves';
import { Skyline } from './Skyline';
import { VERSION } from '../changelog';

interface Props {
  slots: Slots;
  onContinue: (slot: number) => void;
  onNew: (slot: number) => void;
  onDelete: (slot: number) => void;
  onHelp: () => void;
  onNews: () => void;
  onAchievements: () => void;
  onHall: () => void;
  onBackups: () => void;
}

function homeLabel(s: GameState): string {
  if (s.tags.includes('owns_house')) return 'Owns a house';
  if (s.tags.includes('has_apartment')) return 'Apartment';
  if (s.tags.includes('has_address')) return 'Rented room';
  return 'Homeless';
}

function jobLabel(s: GameState): string {
  if (!s.job) return s.businesses.length ? 'Business owner' : 'No job';
  const career = getCareer(s.job.careerId);
  return career ? career.levels[s.job.level].title : 'Employed';
}

function LifeCard({ s, onContinue, onDelete }: { s: GameState; onContinue: () => void; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const partner = s.people.find((p) => p.role === 'spouse' || p.role === 'partner');
  const kids = s.people.filter((p) => p.role === 'child').length;
  const worth = netWorth(s);

  return (
    <article className={`life ${s.alive ? '' : 'life-dead'}`}>
      <div className="life-head">
        {/* Your face, the same one as in the game (looks like your family). */}
        <div className="avatar avatar-face" aria-hidden>
          <Face look={playerLook(s)} size={34} bg="#3a3350" />
        </div>
        <div className="life-who">
          <div className="life-name">{s.name}</div>
          <div className="life-sub">
            {/* Still growing up: the adult clock hasn't started, so show the childhood age. */}
            {s.childhood ? `Age ${s.childhood.age} · growing up` : s.alive ? `Age ${ageOn(s, s.day)} · ${shortDate(s.day)}` : `Died at ${ageOn(s, s.day)}`}
            {s.generation > 1 ? ` · Generation ${s.generation}` : ''}
          </div>
        </div>
        <div className="life-worth">
          <span>Net worth</span>
          <strong>
            {worth < 0 ? '−' : ''}${Math.abs(worth).toLocaleString()}
          </strong>
        </div>
      </div>

      <div className="life-facts">
        <span>🏠 {homeLabel(s)}</span>
        <span>💼 {jobLabel(s)}</span>
        {partner && <span>❤️ {partner.name}</span>}
        {kids > 0 && <span>👶 {kids} {kids === 1 ? 'child' : 'children'}</span>}
        {s.tags.includes('has_record') && <span>⚖️ Record</span>}
        {s.traitIds.map((id) => {
          const t = getTrait(id);
          return t ? <span key={id}>{t.icon} {t.name}</span> : null;
        })}
      </div>

      {!s.alive && <p className="life-note">{s.causeOfDeath}</p>}

      {confirm ? (
        <div className="life-actions">
          <span className="life-confirm">Delete {s.name.split(' ')[0]} forever?</span>
          <button className="mini-btn danger" onClick={onDelete}>
            Yes, delete
          </button>
          <button className="mini-btn" onClick={() => setConfirm(false)}>
            Keep
          </button>
        </div>
      ) : (
        <div className="life-actions">
          <button className="primary life-go" onClick={onContinue}>
            {s.alive ? 'Continue life →' : 'Choose an heir →'}
          </button>
          <button className="mini-btn" onClick={() => setConfirm(true)}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}

export function StartScreen({ slots, onContinue, onNew, onDelete, onHelp, onNews, onAchievements, onHall, onBackups }: Props) {
  const lives = slots.filter(Boolean).length;
  // Only the first empty slot gets the big invitation; the rest stay quiet.
  const firstEmpty = slots.findIndex((s) => s === null);
  return (
    <main className="start">
      <header className="start-hero">
        <Skyline />
        <div className="start-title">
          <h1>Legacy</h1>
          <p>Live a whole life. Leave something behind.</p>
        </div>
      </header>

      <section className="lives" aria-label="Your lives">
        <div className="lives-head">
          <span>Your lives</span>
          <small>
            {lives}/{slots.length} slots
          </small>
        </div>
        {slots.map((s, i) =>
          s ? (
            <LifeCard key={i} s={s} onContinue={() => onContinue(i)} onDelete={() => onDelete(i)} />
          ) : i !== firstEmpty ? (
            <button key={i} className="slot-free" onClick={() => onNew(i)}>
              Empty slot · start a life here
            </button>
          ) : (
            <button key={i} className="life life-empty" onClick={() => onNew(i)}>
              <span className="life-empty-plus" aria-hidden>
                +
              </span>
              <span>
                <strong>Start a new life</strong>
                <small>From birth, or at 18 still living with your parents, $250 and a phone.</small>
              </span>
            </button>
          ),
        )}
      </section>

      <div className="start-links">
        <button className="mini-btn" onClick={onHelp}>
          ❓ How to play
        </button>
        <button className="mini-btn" onClick={onAchievements}>
          🏅 Achievements
        </button>
        <button className="mini-btn" onClick={onHall}>
          🏛️ Hall of Fame
        </button>
        <button className="mini-btn" onClick={onBackups}>
          💾 Backups
        </button>
        <button className="mini-btn" onClick={onNews}>
          v{VERSION} · What's new
        </button>
      </div>
      <p className="start-foot">Lives are saved in this browser. Use Backups to keep them safe.</p>
    </main>
  );
}
