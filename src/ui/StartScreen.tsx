// The title screen: up to three lives. Each shows who that person is and
// how they're doing; continue, delete (with confirmation) or start fresh.

import { useState } from 'react';
import { ageOn } from '../engine/age';
import { shortDate } from '../engine/calendar';
import { getCareer, getTrait } from '../engine/content';
import { netWorth } from '../engine/money';
import type { GameState } from '../engine/types';
import type { Slots } from '../saves';

interface Props {
  slots: Slots;
  onContinue: (slot: number) => void;
  onNew: (slot: number) => void;
  onDelete: (slot: number) => void;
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
        <div className="avatar" aria-hidden>
          {s.name.charAt(0)}
        </div>
        <div className="life-who">
          <div className="life-name">{s.name}</div>
          <div className="life-sub">
            {s.alive ? `Age ${ageOn(s, s.day)} · ${shortDate(s.day)}` : `Died at ${ageOn(s, s.day)}`}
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

export function StartScreen({ slots, onContinue, onNew, onDelete }: Props) {
  const firstEmpty = slots.findIndex((s) => s === null);
  return (
    <main className="start">
      <header className="start-title">
        <h1>Legacy</h1>
        <p>Start with $25. Leave something behind.</p>
      </header>

      <section className="lives" aria-label="Your lives">
        {slots.map((s, i) =>
          s ? (
            <LifeCard key={i} s={s} onContinue={() => onContinue(i)} onDelete={() => onDelete(i)} />
          ) : null,
        )}
      </section>

      {firstEmpty !== -1 ? (
        <button className="primary start-new" onClick={() => onNew(firstEmpty)}>
          Start a new life →
        </button>
      ) : (
        <p className="start-full">All three slots are in use. Delete a life to start a new one.</p>
      )}
    </main>
  );
}
