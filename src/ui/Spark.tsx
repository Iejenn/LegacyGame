// Spark: the dating app. One profile card at a time; pass or like.
// A match texts you on Wazzapp; your matches are listed below the card.

import { useState } from 'react';
import { chanceSparks, setSparkPref, sparkBlocker, sparkLeft, sparkPref, sparkProfile, SPARK_PER_DAY, type SparkPref } from '../engine/spark';
import { GENDER_ICON, occupationLabel } from '../engine/family';
import { PERSONALITIES } from '../engine/people';
import type { GameState } from '../engine/types';
import { ROLE_LABEL } from './people';
import { Face } from './Face';
import { lookFor, personLook } from '../engine/looks';

interface Props {
  state: GameState;
  onChange: (next: (s: GameState) => GameState) => void;
  onSwipe: (like: boolean) => void;
  onOpenChat: (personId: number) => void;
}

const PREF_LABEL: Record<SparkPref, string> = { everyone: 'Everyone', women: 'Women', men: 'Men' };

/** How far (px) you drag before letting go counts as a swipe. */
const SWIPE_AT = 90;

export function SparkPanel({ state, onChange, onSwipe, onOpenChat }: Props) {
  // Dragging the card: where the finger started and how far it moved.
  const [drag, setDrag] = useState({ down: false, startX: 0, dx: 0 });
  /** Throw the card off screen, then really like/pass (the next card appears). */
  const fling = (like: boolean) => {
    setDrag({ down: false, startX: 0, dx: like ? 600 : -600 });
    window.setTimeout(() => {
      onSwipe(like);
      setDrag({ down: false, startX: 0, dx: 0 });
    }, 220);
  };
  const profile = sparkProfile(state);
  const blocker = sparkBlocker(state);
  const pref = sparkPref(state);
  // Everyone you met on Spark (or are dating), newest first.
  const matches = state.people
    .filter((p) => p.metAt === 'Spark' || p.metAt === 'a dating app' || ['dating', 'partner', 'spouse'].includes(p.role))
    .reverse();
  return (
    <div className="spark">
      <div className="job-chips" role="group" aria-label="Show me">
        {(Object.keys(PREF_LABEL) as SparkPref[]).map((p) => (
          <button key={p} className={`chip-btn ${pref === p ? 'on' : ''}`} onClick={() => onChange((s) => setSparkPref(s, p))}>
            {PREF_LABEL[p]}
          </button>
        ))}
        <span className="spark-left">
          {sparkLeft(state)}/{SPARK_PER_DAY} today
        </span>
      </div>

      {profile ? (
        <div
          key={`${state.day}-${sparkLeft(state)}`}
          className="spark-card"
          // No easing while your finger moves it, so it sticks to your finger.
          style={{ transform: `translateX(${drag.dx}px) rotate(${drag.dx / 18}deg)`, transition: drag.down ? 'none' : undefined }}
          onPointerDown={(e) => {
            // Buttons inside the card still work as buttons.
            if (blocker || (e.target as HTMLElement).closest('button')) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag({ down: true, startX: e.clientX, dx: 0 });
          }}
          onPointerMove={(e) => drag.down && setDrag({ ...drag, dx: e.clientX - drag.startX })}
          onPointerUp={() => {
            if (!drag.down) return;
            if (Math.abs(drag.dx) > SWIPE_AT) fling(drag.dx > 0);
            else setDrag({ down: false, startX: 0, dx: 0 }); // springs back
          }}
          onPointerCancel={() => setDrag({ down: false, startX: 0, dx: 0 })}
        >
          {/* Stamps that fade in while you drag. */}
          <span className="spark-stamp like" style={{ opacity: Math.max(0, drag.dx / SWIPE_AT) }}>
            SPARK ✨
          </span>
          <span className="spark-stamp pass" style={{ opacity: Math.max(0, -drag.dx / SWIPE_AT) }}>
            NOPE
          </span>
          <div className="spark-top">
            <span className="spark-portrait">
              <Face look={lookFor(profile.face, profile.gender, profile.age)} size={96} bg="#3a3350" />
            </span>
            <span className="spark-who">
              <span className="spark-name">
                {profile.name}, {profile.age} <span aria-label={profile.gender}>{GENDER_ICON[profile.gender]}</span>
              </span>
              <span className="spark-job">{occupationLabel(profile.occupation) ?? 'between jobs'}</span>
              <span className="spark-job">
                {PERSONALITIES[profile.personality].name} · {profile.lookingFor.toLowerCase()}
              </span>
            </span>
          </div>
          {/* Their bio reads like the first message they'd send you. */}
          <p className="spark-bio">{profile.bio}</p>
          <div className="spark-tags">
            {profile.interests.map((i) => {
              const shared = profile.common.includes(i);
              return (
                <span key={i} className={`spark-tag ${shared ? 'shared' : ''}`}>
                  {shared ? '✓ ' : ''}
                  {i}
                  {shared ? ' (you too)' : ''}
                </span>
              );
            })}
          </div>
          <div className="spark-odds">
            <span className="spark-odds-label">Your odds</span>
            <span className="spark-sparks" aria-label={`${chanceSparks(profile.chance)} of 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={n <= chanceSparks(profile.chance) ? 'on' : ''}>
                  ✦
                </span>
              ))}
            </span>
          </div>
          <div className="spark-reasons">
            {profile.reasons.map((r) => (
              <span key={r.text} className={r.good ? 'good' : 'bad'}>
                {r.good ? '+' : '−'} {r.text}
              </span>
            ))}
          </div>
          <div className="spark-btns">
            <button className="mini-btn spark-pass" disabled={blocker !== null} onClick={() => fling(false)}>
              Not for me
            </button>
            <button className="mini-btn spark-like" disabled={blocker !== null} onClick={() => fling(true)}>
              ✨ Send a spark
            </button>
          </div>
          {blocker && <small className="spark-block">🔒 {blocker}</small>}
        </div>
      ) : (
        <div className="spark-card spark-done">That's everyone for today. New profiles tomorrow.</div>
      )}
      <p className="spark-tip">A home, an income, Social and shared hobbies make people like you back. Matches text you on Wazzapp.</p>

      {matches.length > 0 && (
        <>
          <h3 className="spark-h">Your matches</h3>
          {matches.map((p) => (
            <button key={p.id} className="wz-row" onClick={() => onOpenChat(p.id)}>
              <span className="wz-avatar">
                <Face look={personLook(state, p)} size={42} />
              </span>
              <span className="wz-row-main">
                <span className="wz-row-top">
                  <strong>{p.name}</strong>
                  <small>{ROLE_LABEL[p.role]}</small>
                </span>
                <span className="wz-preview">Closeness {p.closeness} · open chat 💬</span>
              </span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
