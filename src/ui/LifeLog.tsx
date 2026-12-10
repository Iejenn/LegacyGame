// The story of your life. On the home screen only the newest line shows (a thin
// ticker); tap it, or the Diary app, to read everything, grouped by day.

import type { LogEntry } from '../engine/types';
import { shortDate } from '../engine/calendar';
import { formatTime } from './format';

/** The newest line, on the home screen. */
export function LogTicker({ entries, onOpen }: { entries: LogEntry[]; onOpen: () => void }) {
  const latest = entries[entries.length - 1];
  if (!latest) return null;
  return (
    <button className={`ticker story-${latest.kind}`} onClick={onOpen} aria-label="Open your diary">
      <span className="ticker-time">{formatTime(latest.day, latest.hour)}</span>
      <span className="ticker-text">{latest.text}</span>
      <span className="ticker-more" aria-hidden>
        📖
      </span>
    </button>
  );
}

/** Everything, newest day first, each day's lines in order. */
export function Diary({ entries }: { entries: LogEntry[] }) {
  const days = new Map<number, LogEntry[]>();
  for (const e of entries.slice(-300)) days.set(e.day, [...(days.get(e.day) ?? []), e]);
  const ordered = [...days.entries()].sort((a, b) => b[0] - a[0]);
  return (
    <div className="diary" aria-live="polite">
      {ordered.map(([day, list]) => (
        <section key={day} className="diary-day">
          <h3 className="diary-date">{shortDate(day)}</h3>
          {[...list].reverse().map((e, i) => (
            <p key={i} className={`story-text diary-line story-${e.kind}`}>
              <span className="story-time">{String(e.hour).padStart(2, '0')}:00</span> {e.text}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
