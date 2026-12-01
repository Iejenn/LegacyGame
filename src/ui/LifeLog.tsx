// The story feed. Compact by default (about two lines: the newest entry),
// tap it to expand and read back. Newest first.

import { useState } from 'react';
import type { LogEntry } from '../engine/types';
import { formatTime } from './format';

export function LifeLog({ entries }: { entries: LogEntry[] }) {
  const [open, setOpen] = useState(false);
  const recent = entries.slice(-30).reverse();
  return (
    <section
      className={`feed ${open ? 'open' : ''}`}
      aria-live="polite"
      onClick={() => setOpen((o) => !o)}
      title={open ? 'Tap to collapse' : 'Tap to read more'}
    >
      {recent.map((entry, i) => (
        <article key={entries.length - i} className={`story story-${entry.kind} ${i === 0 ? 'latest' : ''}`}>
          <p className="story-text">
            <span className="story-time">{formatTime(entry.day, entry.hour)}</span> {entry.text}
          </p>
        </article>
      ))}
      <span className="feed-toggle" aria-hidden>
        {open ? '▲' : '▼'}
      </span>
    </section>
  );
}
