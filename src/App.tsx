// Top-level screen. Holds the single game state object and hands
// player choices to the engine's tick(). No game rules live here.

import { useEffect, useState } from 'react';
import { newGame } from './engine/newGame';
import { tick } from './engine/tick';
import type { GameState } from './engine/types';
import { ActionList } from './ui/ActionList';
import { LifeLog } from './ui/LifeLog';
import { StatusBar } from './ui/StatusBar';

const SAVE_KEY = 'legacy-save-v1';

// Browser storage can be unavailable (private mode etc.), so never let it crash the game.
function loadSave(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [state, setState] = useState<GameState>(() => loadSave() ?? newGame());

  // Autosave after every change.
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const handleAction = (actionId: string) => setState((prev) => tick(prev, actionId));
  const startNewLife = () => setState(newGame());

  return (
    <main className="game">
      <h1>Legacy</h1>
      <StatusBar state={state} />
      <LifeLog entries={state.log} />
      {state.alive ? (
        <ActionList state={state} onAction={handleAction} />
      ) : (
        <div className="death">
          <p>You survived until day {state.day}.</p>
          <button className="action" onClick={startNewLife}>
            <span className="action-label">Start a new life</span>
          </button>
        </div>
      )}
    </main>
  );
}
