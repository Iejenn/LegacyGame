// The story of your life so far, newest at the bottom.

import { useEffect, useRef } from 'react';
import type { LogEntry } from '../engine/types';
import { formatTime } from './format';

export function LifeLog({ entries }: { entries: LogEntry[] }) {
  const endRef = useRef<HTMLDivElement>(null);

  // Keep the newest line in view after every action.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length]);

  return (
    <div className="log">
      {entries.slice(-60).map((entry, i) => (
        <p key={i} className={`log-${entry.kind}`}>
          <span className="log-time">{formatTime(entry.day, entry.hour)}</span> {entry.text}
        </p>
      ))}
      <div ref={endRef} />
    </div>
  );
}
