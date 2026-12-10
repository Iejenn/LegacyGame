// The Wazzapp app: a chat with everyone you know. Their texts, your answers,
// and what happened between you. Answering costs no time; the buttons under a
// chat are the same things you can do on the People app.

import { useEffect, useRef } from 'react';
import { interactionsFor, type InteractionKind } from '../engine/people';
import { chatOf, openText, replyBlocker, unreadCount, type ReplyKind } from '../engine/wazzapp';
import type { GameState, Person } from '../engine/types';
import { shortDate } from '../engine/calendar';
import { ROLE_LABEL } from './PeoplePanel';

export const WAZZAPP_APP = { icon: '💬', label: 'Wazzapp', color: '#1f9d55' };

const hh = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const initial = (p: Person) => p.name.trim()[0]?.toUpperCase() ?? '?';
/** Avatar colour from the name, so each person keeps theirs. */
const avatarColor = (p: Person) => `hsl(${[...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} 45% 38%)`;

interface Props {
  state: GameState;
  chatId: number | null;
  onOpenChat: (personId: number | null) => void;
  onReply: (personId: number, kind: ReplyKind) => void;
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
      {people.length === 0 && <div className="wz-empty">No contacts yet. Meet people on the People app.</div>}
      {people.map((p) => {
        const m = last(p);
        const unread = unreadCount(state, p.id);
        return (
          <button key={p.id} className="wz-row" onClick={() => onOpenChat(p.id)}>
            <span className="wz-avatar" style={{ background: avatarColor(p) }}>
              {initial(p)}
            </span>
            <span className="wz-row-main">
              <span className="wz-row-top">
                <strong>{p.name}</strong>
                <small>{m ? (m.day === state.day ? hh(m.hour) : shortDate(m.day)) : ROLE_LABEL[p.role]}</small>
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

function Chat({ state, person, onOpenChat, onReply, onInteract, }: Props & { person: Person }) {
  const chat = chatOf(state, person.id).slice(-80);
  const open = openText(state, person.id);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [chat.length]);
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
        <span className="wz-avatar" style={{ background: avatarColor(person) }}>
          {initial(person)}
        </span>
        <span>
          <strong>{person.name}</strong>
          <small>
            {ROLE_LABEL[person.role]} · closeness {person.closeness}
          </small>
        </span>
      </div>
      <div className="wz-bubbles">
        {chat.length === 0 && <div className="wz-empty">No messages yet.</div>}
        {chat.map((m, i) => {
          const day = m.day !== lastDay ? (lastDay = m.day) : null;
          return (
            <div key={i} className="wz-line">
              {day !== null && <div className="wz-day">{shortDate(day)}</div>}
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
