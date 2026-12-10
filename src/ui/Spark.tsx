// Spark: the dating app. One profile card at a time; pass or like.
// A match texts you on Wazzapp; your matches are listed below the card.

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

export function SparkPanel({ state, onChange, onSwipe, onOpenChat }: Props) {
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
        <div className="spark-card">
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
            <button className="mini-btn spark-pass" disabled={blocker !== null} onClick={() => onSwipe(false)}>
              Not for me
            </button>
            <button className="mini-btn spark-like" disabled={blocker !== null} onClick={() => onSwipe(true)}>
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
