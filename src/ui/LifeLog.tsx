// The story feed. Newest first, so the latest thing that happened to you
// is always at the top without scrolling.

import type { LogEntry } from '../engine/types';
import { formatTime } from './format';

export function LifeLog({ entries }: { entries: LogEntry[] }) {
  const recent = entries.slice(-14).reverse();
  return (
    <section className="feed" aria-live="polite">
      {recent.map((entry, i) => (
        <article key={entries.length - i} className={`story story-${entry.kind} ${i === 0 ? 'latest' : ''}`}>
          <div className="story-time">{formatTime(entry.day, entry.hour)}</div>
          <p className="story-text">{entry.text}</p>
        </article>
      ))}
    </section>
  );
}
