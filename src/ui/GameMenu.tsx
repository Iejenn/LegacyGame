// The ☰ menu in the game: leave, the meta screens (achievements, hall of
// fame, what's new) and a few settings, without going back to the start screen.

import { useState } from 'react';
import { Sheet } from './HelpSheets';

export type MenuTarget = 'lives' | 'howto' | 'news' | 'achievements' | 'hall' | 'backups';

// Settings live in localStorage, like the rest of the meta data.
export const YEAR_KEY = 'legacy-year-noask';
const TEXT_KEY = 'legacy-text-size';
const HOWTO_KEY = 'legacy-howto-seen';

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the setting just won't stick */
  }
};

/** Bigger text: scales the whole page, so every part grows together. */
export function applyTextSize(size = read(TEXT_KEY) ?? 'normal') {
  document.documentElement.dataset.text = size;
}

const ITEMS: { id: MenuTarget; icon: string; label: string }[] = [
  { id: 'lives', icon: '🏠', label: 'Back to your lives' },
  { id: 'howto', icon: '❓', label: 'How to play' },
  { id: 'news', icon: '✨', label: "What's new" },
  { id: 'achievements', icon: '🏅', label: 'Achievements' },
  { id: 'hall', icon: '🏛️', label: 'Hall of Fame' },
  { id: 'backups', icon: '💾', label: 'Backups' },
];

export function GameMenu({ onPick, onClose }: { onPick: (target: MenuTarget) => void; onClose: () => void }) {
  const [askYear, setAskYear] = useState(read(YEAR_KEY) !== '1');
  const [large, setLarge] = useState(read(TEXT_KEY) === 'large');
  const [tutorial, setTutorial] = useState(false);

  return (
    <Sheet
      label="Menu"
      onClose={onClose}
      footer={
        <button className="primary sheet-close" onClick={onClose}>
          Resume
        </button>
      }
    >
      <div className="sheet-kicker">Menu</div>
      <p className="sheet-text menu-note">Your life saves automatically.</p>
      <div className="menu-list">
        {ITEMS.map((item) => (
          <button key={item.id} className="menu-item" onClick={() => onPick(item.id)}>
            <span aria-hidden>{item.icon}</span> {item.label}
          </button>
        ))}
      </div>

      <div className="sheet-kicker menu-settings">Settings</div>
      <label className="menu-toggle">
        <input
          type="checkbox"
          checked={askYear}
          onChange={(e) => {
            setAskYear(e.target.checked);
            write(YEAR_KEY, e.target.checked ? null : '1');
          }}
        />
        Warn me before skipping a year
      </label>
      <label className="menu-toggle">
        <input
          type="checkbox"
          checked={large}
          onChange={(e) => {
            setLarge(e.target.checked);
            const size = e.target.checked ? 'large' : 'normal';
            write(TEXT_KEY, size);
            applyTextSize(size);
          }}
        />
        Larger text
      </label>
      <button
        className="mini-btn menu-reset"
        disabled={tutorial}
        onClick={() => {
          write(HOWTO_KEY, null);
          setTutorial(true);
        }}
      >
        {tutorial ? 'How to play shows again next new life ✓' : 'Show "How to play" again next new life'}
      </button>
    </Sheet>
  );
}
