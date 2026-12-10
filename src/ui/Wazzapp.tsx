// The Wazzapp app: a chat with everyone you know. Their texts, your answers,
// and what happened between you. Answering costs no time; the buttons under a
// chat are the same things you can do on the People app.

import { useEffect, useRef } from 'react';
import { interactionsFor, type InteractionKind } from '../engine/people';
import { chatOf, messageBlocker, openText, replyBlocker, unreadCount, type ReplyKind } from '../engine/wazzapp';
import type { GameState, Person } from '../engine/types';
import { shortDate, yearOf } from '../engine/calendar';

/** "Fri 19 Mar", with the year when it's not this year ("Fri 19 Mar 2026"). */
const chatDate = (day: number, today: number) => (yearOf(day) === yearOf(today) ? shortDate(day) : `${shortDate(day)} ${yearOf(day)}`);
import { closerLine, personLine, roleLabel } from './people';
import { Face } from './Face';
import { personLook } from '../engine/looks';

export const WAZZAPP_APP = { icon: '💬', label: 'Wazzapp', color: '#1f9d55' };

const hh = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

interface Props {
  state: GameState;
  chatId: number | null;
  onOpenChat: (personId: number | null) => void;
  onReply: (personId: number, kind: ReplyKind) => void;
  onMessage: (personId: number) => void;
  onInteract: (personId: number, kind: InteractionKind) => void;
}

export function Wazzapp(props: Props) {
  const person = props.state.people.find((p) => p.id === props.chatId);
  return person ? <Chat {...props} person={person} /> : <ChatList {...props} />;
}

function ChatList({ state, onOpenChat }: Props) {
  // Chats with the newest message first; people you never talked to at the end.
  const last = (p: Person) => {
    const c = chatOf(state, p.id);
    return c[c.length - 1];
  };
  const people = [...state.people].sort((a, b) => {
    const la = last(a);
    const lb = last(b);
    return (lb ? lb.day * 24 + lb.hour : -1) - (la ? la.day * 24 + la.hour : -1) || b.closeness - a.closeness;
  });
  return (
    <div className="wz-list">
      {(state.counters.baby_due ?? 0) > state.day && (
        <div className="wz-banner">👶 A baby is on the way: about {Math.ceil(((state.counters.baby_due ?? 0) - state.day) / 30)} months to go.</div>
      )}
      {people.length === 0 && (
        <div className="wz-empty">No contacts yet. Go out for drinks (Fun), try Spark, or get to know people at work.</div>
      )}
      {people.map((p) => {
        const m = last(p);
        const unread = unreadCount(state, p.id);
        return (
          <button key={p.id} className="wz-row" onClick={() => onOpenChat(p.id)}>
            <span className="wz-avatar">
              <Face look={personLook(state, p)} size={42} />
            </span>
            <span className="wz-row-main">
              <span className="wz-row-top">
                <strong>{p.name}</strong>
                <small>{m ? (m.day === state.day ? hh(m.hour) : chatDate(m.day, state.day)) : roleLabel(p)}</small>
              </span>
              <span className="wz-row-bottom">
                <span className={`wz-preview ${unread ? 'unread' : ''}`}>
                  {m ? `${m.from === 'me' ? 'You: ' : ''}${m.text}` : 'Tap to open the chat'}
                </span>
                {unread > 0 && <span className="wz-badge">{unread}</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Chat({ state, person, onOpenChat, onReply, onMessage, onInteract }: Props & { person: Person }) {
  const chat = chatOf(state, person.id).slice(-80);
  const open = openText(state, person.id);
  const end = useRef<HTMLDivElement>(null);
  // Braces matter: newer browsers make scrollIntoView return a Promise, and an
  // effect that returns something that isn't a function crashes React (black screen).
  // Scroll down on every new line. (Keyed on the last message, not the count:
  // a long chat shows the newest 80, so the count stops changing.)
  const last = chat[chat.length - 1];
  const lastKey = last ? `${last.day}-${last.hour}-${last.from}-${last.text}` : '';
  useEffect(() => {
    // Scroll the whole sheet to its very bottom, so the newest bubble sits
    // above the buttons instead of behind them.
    const scroller = end.current?.closest('.app-sheet-body');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    else end.current?.scrollIntoView({ block: 'end' });
  }, [lastKey]);
  const replies: { kind: ReplyKind; label: string }[] = open?.asks
    ? [
        { kind: 'send', label: `💸 Send $${open.asks}` },
        { kind: 'decline', label: 'Sorry, can\'t' },
      ]
    : [{ kind: 'reply', label: '💬 Reply' }];
  // Only what you can do right now: the People app explains the rest.
  const actions = interactionsFor(state, person).filter((i) => i.blocker === null);
  let lastDay = -1;
  return (
    <div className="wz-chat">
      <button className="wz-back" onClick={() => onOpenChat(null)}>
        ‹ Chats
      </button>
      <div className="wz-chat-head">
        <span className="wz-avatar big">
          <Face look={personLook(state, person)} size={56} />
        </span>
        <span className="wz-head-main">
          <span className="wz-row-top">
            <strong>{person.name}</strong>
            <strong className="person-close">{person.closeness}</strong>
          </span>
          <small>{personLine(state, person)}</small>
          <span className="bar">
            <span className={`bar-fill ${person.closeness < 25 ? 'danger' : ''}`} style={{ width: `${person.closeness}%` }} />
          </span>
        </span>
      </div>
      {closerLine(state, person) && <small className="wz-closer">{closerLine(state, person)}</small>}
      <div className="wz-bubbles">
        {chat.length === 0 && <div className="wz-empty">No messages yet.</div>}
        {chat.map((m, i) => {
          const day = m.day !== lastDay ? (lastDay = m.day) : null;
          return (
            <div key={i} className="wz-line">
              {day !== null && <div className="wz-day">{chatDate(day, state.day)}</div>}
              <div className={`wz-bubble wz-${m.from}`}>
                {m.text}
                {m.from !== 'note' && <small>{hh(m.hour)}</small>}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="wz-actions">
        {/* Texting is how you keep in touch: free, once a day per person. */}
        {!open && (
          <button
            className="mini-btn wz-reply"
            disabled={messageBlocker(state, person.id) !== null}
            title={messageBlocker(state, person.id) ?? ''}
            onClick={() => onMessage(person.id)}
          >
            ✉️ Send a message
            {messageBlocker(state, person.id) && <small>{messageBlocker(state, person.id)}</small>}
          </button>
        )}
        {open &&
          replies.map((r) => {
            const blocker = replyBlocker(state, person.id, r.kind);
            return (
              <button key={r.kind} className="mini-btn wz-reply" disabled={blocker !== null} title={blocker ?? ''} onClick={() => onReply(person.id, r.kind)}>
                {r.label}
                {blocker && <small>🔒 {blocker}</small>}
              </button>
            );
          })}
        {actions.map((a) => (
          <button key={a.kind} className="mini-btn" onClick={() => onInteract(person.id, a.kind)}>
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
