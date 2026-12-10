// Download a life as a file, or bring one back into an empty slot.

import { useEffect, useRef, useState } from 'react';
import { backupFile, readBackup, type Slots } from '../saves';
import type { GameState } from '../engine/types';

export function BackupSheet({
  slots,
  onImport,
  onClose,
}: {
  slots: Slots;
  onImport: (slot: number, state: GameState) => void;
  onClose: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const freeSlot = slots.findIndex((s) => s === null);
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const download = (s: GameState) => {
    const { name, text } = backupFile(s);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File) => {
    const state = readBackup(await file.text());
    if (!state) return setMessage("That file isn't a Legacy backup.");
    if (freeSlot < 0) return setMessage('All slots are full. Delete a life first.');
    onImport(freeSlot, state);
    setMessage(`${state.name} is back in slot ${freeSlot + 1}.`);
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Backups" onClick={onClose}>
      <section className="sheet help" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-x" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <div className="sheet-kicker">Backups</div>
        <p className="sheet-text">
          Lives are saved in this browser only. Clearing your browser or switching phones loses them. Download a backup
          to keep a life safe, or to carry it to another device.
        </p>
        {slots.map((s, i) =>
          s ? (
            <div key={i} className="hall-row">
              <span>
                <strong>{s.name}</strong> · gen {s.generation}
              </span>
              <button className="mini-btn" onClick={() => download(s)}>
                ⬇ Download
              </button>
            </div>
          ) : null,
        )}
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])}
        />
        <button className="primary" onClick={() => fileInput.current?.click()}>
          ⬆ Bring back a life from a file
        </button>
        {message && <p className="sheet-text">{message}</p>}
        <button className="mini-btn sheet-close" onClick={onClose}>
          Close
        </button>
      </section>
    </div>
  );
}
