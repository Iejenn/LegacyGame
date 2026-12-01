// Top-level screen. Holds the single game state object and hands
// player choices to the engine's tick(). No game rules live here.

import { useEffect, useState } from 'react';
import { newGame } from './engine/newGame';
import { skip, type SkipLength } from './engine/autopilot';
import { interact, type InteractionKind } from './engine/people';
import { resolveChoice, tick } from './engine/tick';
import type { GameState } from './engine/types';
import type { ActionCategory } from './engine/actions';
import { isJailed } from './engine/crime';
import { ageOn } from './engine/age';
import { ActionPanel, CategoryRail } from './ui/ActionList';
import { ChoiceCard } from './ui/ChoiceCard';
import { SkipBar } from './ui/SkipBar';
import { LifeLog } from './ui/LifeLog';
import { StatusBar } from './ui/StatusBar';

// Bumped whenever GameState changes shape; older saves are simply ignored.
// v8: people, pets, homes, education, generations.
const SAVE_KEY = 'legacy-save-v8';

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
  const [category, setCategory] = useState<ActionCategory>('street');
  // In jail the only actions live in the Crime tab, so show that.
  const shownCategory = isJailed(state) ? 'crime' : category;

  // Autosave after every change.
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const handleAction = (actionId: string) => setState((prev) => tick(prev, actionId));
  const handleInteract = (personId: number, kind: InteractionKind) =>
    setState((prev) => interact(prev, personId, kind));
  const handleSkip = (length: SkipLength) => setState((prev) => skip(prev, length));
  const handleChoice = (index: number) => setState((prev) => resolveChoice(prev, index));
  const startNewLife = () => setState(newGame());

  // Layout: header across the top; menu column on the left; story, then
  // the selected tab's content on the right.
  return (
    <main className="game">
      <StatusBar state={state} />

      <div className="layout">
        <CategoryRail active={shownCategory} onSelect={setCategory} state={state} />

        <div className="main-col">
          <LifeLog entries={state.log} />

          {!state.alive && (
            <section className="death">
              <div className="death-kicker">The end</div>
              <h2>{state.name}</h2>
              <p>{state.causeOfDeath}</p>
              <p className="death-stats">
                Died at {ageOn(state, state.day)} · survived {state.day} {state.day === 1 ? 'day' : 'days'} on their own ·
                left ${state.money}
              </p>
              <button className="primary" onClick={startNewLife}>
                Start a new life →
              </button>
            </section>
          )}

          {state.alive && state.pendingChoice && <ChoiceCard state={state} onChoose={handleChoice} />}
          {state.alive && !state.pendingChoice && (
            <>
              <SkipBar onSkip={handleSkip} />
              <ActionPanel category={shownCategory} state={state} onAction={handleAction} onInteract={handleInteract} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
