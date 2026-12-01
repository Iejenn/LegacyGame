// Top-level screen. Holds the single game state object and hands
// player choices to the engine's tick(). No game rules live here.

import { useEffect, useState } from 'react';
import { newGame } from './engine/newGame';
import { tick } from './engine/tick';
import type { GameState } from './engine/types';
import { ActionList } from './ui/ActionList';
import { LifeLog } from './ui/LifeLog';
import { StatusBar } from './ui/StatusBar';

// Bumped whenever GameState changes shape; older saves are simply ignored.
// v5: job leads and job search.
const SAVE_KEY = 'legacy-save-v5';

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
      <StatusBar state={state} />

      {!state.alive && (
        <section className="death">
          <div className="death-kicker">The end</div>
          <h2>{state.name}</h2>
          <p>{state.causeOfDeath}</p>
          <p className="death-stats">
            Survived {state.day} {state.day === 1 ? 'day' : 'days'} · died with ${state.money}
          </p>
          <button className="primary" onClick={startNewLife}>
            Start a new life →
          </button>
        </section>
      )}

      <LifeLog entries={state.log} />

      {state.alive && <ActionList state={state} onAction={handleAction} />}
    </main>
  );
}
