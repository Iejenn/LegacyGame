// Your phone: the home screen of every life. A grid of apps (You, Money,
// Jobs, People…) plus the ones you used last. Tapping an app opens it as a
// sheet over the game, the way apps open on a real phone.

import { unreadCount } from '../engine/wazzapp';
import { WAZZAPP_APP } from './Wazzapp';
import { ACTIONS, type ActionCategory } from '../engine/actions';
import type { GameState } from '../engine/types';
import { CATEGORIES } from './ActionList';
import type { ReactNode } from 'react';

const RECENT_KEY = 'legacy-recent-apps';

export function loadRecent(): ActionCategory[] {
  try {
    // Drop apps that no longer exist (People became Wazzapp + Spark).
    const ids = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as ActionCategory[];
    return ids.filter((id) => CATEGORIES.some((c) => c.id === id));
  } catch {
    return [];
  }
}

/** Put this app at the front of "Recently used" (max 4). */
export function rememberApp(id: ActionCategory): ActionCategory[] {
  const next = [id, ...loadRecent().filter((x) => x !== id)].slice(0, 4);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: no recent row, that's fine */
  }
  return next;
}

/** Something in this app you can do right now: a small dot on its icon. */
const hasAvailable = (state: GameState, id: ActionCategory) =>
  ACTIONS.some((a) => a.category === id && !a.hidden?.(state) && a.unavailableReason(state) === null);

function AppIcon({ id, state, onOpen }: { id: ActionCategory; state: GameState; onOpen: (id: ActionCategory) => void }) {
  const app = CATEGORIES.find((c) => c.id === id)!;
  return (
    <button className="app-icon" onClick={() => onOpen(id)}>
      <span className="app-tile" style={{ background: app.color }} aria-hidden>
        {app.icon}
        {hasAvailable(state, id) && <span className="app-dot" />}
      </span>
      <span className="app-label">{app.label}</span>
    </button>
  );
}

export const DIARY_APP = { icon: '📖', label: 'Diary', color: '#8a6a3a' };

export function PhoneHome({
  state,
  recent,
  onOpen,
  onDiary,
  onWazzapp,
}: {
  state: GameState;
  recent: ActionCategory[];
  onOpen: (id: ActionCategory) => void;
  onDiary: () => void;
  onWazzapp: () => void;
}) {
  const unread = unreadCount(state);
  return (
    <section className="phone" aria-label="Your phone">
      {recent.length > 0 && (
        <div className="phone-recent">
          <div className="phone-kicker">Recently used</div>
          <div className="app-grid">
            {recent.map((id) => (
              <AppIcon key={id} id={id} state={state} onOpen={onOpen} />
            ))}
          </div>
        </div>
      )}
      <div className="app-grid">
        {/* Order: You, Money, Wazzapp, Home, then the rest. */}
        {CATEGORIES.slice(0, 2).map((c) => (
          <AppIcon key={c.id} id={c.id} state={state} onOpen={onOpen} />
        ))}
        {/* Chats with everyone you know (ui/Wazzapp.tsx); the badge counts unread texts. */}
        <button className="app-icon" onClick={onWazzapp}>
          <span className="app-tile" style={{ background: WAZZAPP_APP.color }} aria-hidden>
            {WAZZAPP_APP.icon}
            {unread > 0 && <span className="app-badge">{unread > 9 ? '9+' : unread}</span>}
          </span>
          <span className="app-label">{WAZZAPP_APP.label}</span>
        </button>
        {CATEGORIES.slice(2).map((c) => (
          <AppIcon key={c.id} id={c.id} state={state} onOpen={onOpen} />
        ))}
        {/* The whole story of this life (ui/LifeLog.tsx). */}
        <button className="app-icon" onClick={onDiary}>
          <span className="app-tile" style={{ background: DIARY_APP.color }} aria-hidden>
            {DIARY_APP.icon}
          </span>
          <span className="app-label">{DIARY_APP.label}</span>
        </button>
      </div>
    </section>
  );
}

/** An open app: a tall sheet with its own header and the latest news line,
 *  so you see what your last tap did without closing the app. */
export function AppSheet({
  id,
  meta,
  subtitle,
  latest,
  onClose,
  children,
}: {
  id?: ActionCategory;
  /** For apps that aren't a tab (the Diary). */
  meta?: { icon: string; label: string; color: string };
  subtitle?: string;
  latest?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const app = meta ?? CATEGORIES.find((c) => c.id === id)!;
  return (
    <div className="app-sheet-backdrop" onClick={onClose}>
      <div className="app-sheet" role="dialog" aria-label={app.label} onClick={(e) => e.stopPropagation()}>
        <div className="app-sheet-grip" aria-hidden />
        <header className="app-sheet-head">
          <span className="app-tile" style={{ background: app.color }} aria-hidden>
            {app.icon}
          </span>
          <div className="app-sheet-title">
            <strong>{app.label}</strong>
            {subtitle && <small>{subtitle}</small>}
          </div>
          <button className="app-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        {latest && <div className="app-latest">{latest}</div>}
        <div className="app-sheet-body">{children}</div>
      </div>
    </div>
  );
}
