// Top-level screen. Holds the single game state object and hands
// player choices to the engine's tick(). No game rules live here.

import { useEffect, useState } from 'react';
import { newGame } from './engine/newGame';
import { skip, type SkipLength } from './engine/autopilot';
import { continueAsHeir } from './engine/legacy';
import { interact, type InteractionKind } from './engine/people';
import { resolveChoice, tick } from './engine/tick';
import type { GameState } from './engine/types';
import type { ActionCategory } from './engine/actions';
import { isJailed } from './engine/crime';
import { setLifestyle } from './engine/economy';
import { setAlarm } from './engine/housing';
import { moveMoney, type AccountId } from './engine/money';
import { ActionPanel, CategoryRail } from './ui/ActionList';
import { ChoiceCard } from './ui/ChoiceCard';
import { DeathScreen } from './ui/DeathScreen';
import { OffersSheet } from './ui/JobOffers';
import { SkipBar } from './ui/SkipBar';
import { LifeLog } from './ui/LifeLog';
import { StatusBar } from './ui/StatusBar';
import { StartScreen } from './ui/StartScreen';
import { deleteSlot, loadSlots, saveSlot, type Slots } from './saves';
import { HowToPlay, WhatsNew, YearWarning } from './ui/HelpSheets';
import { AchievementsSheet, ChallengeSheet, HallSheet } from './ui/MetaSheets';
import { addToHall, loadAchievements, loadHall, saveAchievements } from './metaStore';
import { newAchievements, type Achievement } from './engine/meta';
import { dynastyScore, recordLife } from './engine/dynasty';

const YEAR_KEY = 'legacy-year-noask';
// localStorage can throw (private mode): treat that as "not set".
const localStorageGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const localStorageSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // Not saved: the warning just shows again next time.
  }
};

// The guide opens by itself the first time someone starts a life.
const HOWTO_KEY = 'legacy-howto-seen';
const seenHowTo = () => {
  try {
    return localStorage.getItem(HOWTO_KEY) === '1';
  } catch {
    return true;
  }
};

export default function App() {
  const [slots, setSlots] = useState<Slots>(() => loadSlots());
  // Which save slot is being played; null = on the start screen.
  const [slot, setSlot] = useState<number | null>(null);
  const [category, setCategory] = useState<ActionCategory>('street');
  // The job offers popup opens right after a job search, for that search only.
  const [offersFrom, setOffersFrom] = useState<string | null>(null);
  const [help, setHelp] = useState<'howto' | 'news' | null>(null);
  const [yearAsk, setYearAsk] = useState(false);
  // Start-screen sheets and the achievement toast.
  const [sheet, setSheet] = useState<'challenge' | 'achievements' | 'hall' | null>(null);
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const [achieved, setAchieved] = useState(() => loadAchievements());
  const [toast, setToast] = useState<Achievement | null>(null);
  const closeHelp = () => {
    if (help === 'howto') {
      try {
        localStorage.setItem(HOWTO_KEY, '1');
      } catch {
        // Private mode: the guide may show again next time, that's fine.
      }
    }
    setHelp(null);
  };
  const helpSheet =
    help === 'howto' ? <HowToPlay onClose={closeHelp} /> : help === 'news' ? <WhatsNew onClose={closeHelp} /> : null;

  // The life being played lives in its slot.
  const state = slot === null ? null : slots[slot];
  const setState = (update: (prev: GameState) => GameState) =>
    setSlots((prev) => {
      if (slot === null || !prev[slot]) return prev;
      const next = [...prev];
      next[slot] = update(prev[slot]!);
      return next;
    });

  // Autosave whenever the current life changes.
  useEffect(() => {
    if (slot !== null && state) saveSlot(slot, state);
  }, [slot, state]);

  // Achievements unlock across all lives; show a toast for each new one.
  useEffect(() => {
    if (!state) return;
    const fresh = newAchievements(state, achieved);
    if (fresh.length === 0) return;
    const next = new Set([...achieved, ...fresh.map((a) => a.id)]);
    saveAchievements(next);
    // Syncing with localStorage (an external store), so state follows from it here.
    // eslint-disable-next-line react/set-state-in-effect
    setAchieved(next);
    setToast(fresh[0]);
  }, [state, achieved]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // A finished life goes into the Hall of Fame (once).
  useEffect(() => {
    if (!state || state.alive) return;
    addToHall({ ...recordLife(state), dynasty: (state.lineage ?? []).length + 1, dynastyScore: dynastyScore(state), at: Date.now() });
  }, [state]);

  const openSlot = (i: number) => {
    setCategory('street');
    setSlot(i);
  };
  // New life: first choose a normal start or a challenge.
  const newLifeIn = (i: number) => {
    setPendingSlot(i);
    setSheet('challenge');
  };
  const startIn = (i: number, challenge?: string) => {
    setSheet(null);
    setSlots(saveSlot(i, newGame(Date.now(), challenge)));
    openSlot(i);
    if (!seenHowTo()) setHelp('howto');
  };
  const removeSlot = (i: number) => setSlots(deleteSlot(i));

  if (slot === null || !state) {
    return (
      <>
        <StartScreen
          slots={slots}
          onContinue={openSlot}
          onNew={newLifeIn}
          onDelete={removeSlot}
          onHelp={() => setHelp('howto')}
          onNews={() => setHelp('news')}
          onAchievements={() => setSheet('achievements')}
          onHall={() => setSheet('hall')}
        />
        {helpSheet}
        {sheet === 'challenge' && pendingSlot !== null && (
          <ChallengeSheet onPick={(c) => startIn(pendingSlot, c)} onClose={() => setSheet(null)} />
        )}
        {sheet === 'achievements' && <AchievementsSheet got={achieved} onClose={() => setSheet(null)} />}
        {sheet === 'hall' && <HallSheet hall={loadHall()} onClose={() => setSheet(null)} />}
      </>
    );
  }

  // In jail the only actions live in the Crime tab, so show that.
  const shownCategory = isJailed(state) ? 'crime' : category;

  const handleAction = (actionId: string) => {
    setState((prev) => tick(prev, actionId));
    if (actionId.startsWith('search_')) setOffersFrom(actionId.replace('search_', ''));
    if (actionId.startsWith('apply_')) setOffersFrom(null);
  };
  const handleInteract = (personId: number, kind: InteractionKind) =>
    setState((prev) => interact(prev, personId, kind));
  const handleLifestyle = (id: number) => setState((prev) => setLifestyle(prev, id));
  const handleAlarm = (hour: number | null) => setState((prev) => setAlarm(prev, hour));
  const handleMove = (account: AccountId, amount: number) => setState((prev) => moveMoney(prev, account, amount));
  // A year skip asks first (unless you ticked "don't ask again").
  const handleSkip = (length: SkipLength) => {
    if (length === 'year' && localStorageGet(YEAR_KEY) !== '1') return setYearAsk(true);
    setState((prev) => skip(prev, length));
  };
  const confirmYear = (dontAsk: boolean) => {
    if (dontAsk) localStorageSet(YEAR_KEY, '1');
    setYearAsk(false);
    setState((prev) => skip(prev, 'year'));
  };
  const handleChoice = (index: number) => setState((prev) => resolveChoice(prev, index));
  const handleHeir = (childId: number) => setState((prev) => continueAsHeir(prev, childId));
  const startNewLife = () => setState(() => newGame());
  const backToMenu = () => setSlot(null);

  // Layout: header across the top; menu column on the left; story, then
  // the selected tab's content on the right.
  return (
    <main className="game">
      <StatusBar state={state} onMenu={backToMenu} />

      <div className="layout">
        <CategoryRail active={shownCategory} onSelect={setCategory} state={state} />

        <div className="main-col">
          <div className="feed-wrap">
            <LifeLog entries={state.log} />
          </div>

          <div className="main-stack">
            {!state.alive && (
              <DeathScreen state={state} onHeir={handleHeir} onNewLife={startNewLife} onMenu={backToMenu} />
            )}

            {state.alive && state.pendingChoice && <ChoiceCard state={state} onChoose={handleChoice} />}
            {state.alive && !state.pendingChoice && (
              <>
                <SkipBar onSkip={handleSkip} />
                <ActionPanel
                  category={shownCategory}
                  state={state}
                  onAction={handleAction}
                  onInteract={handleInteract}
                  onLifestyle={handleLifestyle}
                  onAlarm={handleAlarm}
                  onMove={handleMove}
                  onMenu={backToMenu}
                  onHelp={() => setHelp('howto')}
                  onGo={setCategory}
                />
              </>
            )}
          </div>
        </div>
      </div>
      {offersFrom && state.alive && !state.pendingChoice && (
        <OffersSheet state={state} source={offersFrom} onApply={handleAction} onClose={() => setOffersFrom(null)} />
      )}
      {helpSheet}
      {yearAsk && <YearWarning onConfirm={confirmYear} onClose={() => setYearAsk(false)} />}
      {toast && (
        <div className="toast" role="status">
          🏅 Achievement unlocked: <strong>{toast.title}</strong>
        </div>
      )}
    </main>
  );
}
