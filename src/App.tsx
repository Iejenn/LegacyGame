// Top-level screen. Holds the single game state object and hands
// player choices to the engine's tick(). No game rules live here.

import { useEffect, useRef, useState } from 'react';
import { newGame } from './engine/newGame';
import { skip, type SkipLength } from './engine/autopilot';
import { continueAsHeir } from './engine/legacy';
import { interact, type InteractionKind } from './engine/people';
import { resolveChoice, tick } from './engine/tick';
import type { ChatMessage, GameState, LogEntry } from './engine/types';
import type { ActionCategory } from './engine/actions';
import { CAREERS } from './engine/content';
import { isJailed } from './engine/crime';
import { getAction } from './engine/actions';
import { setLifestyle } from './engine/economy';
import { setAlarm } from './engine/housing';
import { moveMoney, type AccountId } from './engine/money';
import { ActionPanel } from './ui/ActionList';
import { AppSheet, DIARY_APP, loadRecent, PhoneHome, rememberApp } from './ui/Phone';
import { SkipSummary } from './ui/SkipSummary';
import { ChoiceCard } from './ui/ChoiceCard';
import { DeathScreen } from './ui/DeathScreen';
import { ChildhoodScreen } from './ui/ChildhoodScreen';
import { BackupSheet } from './ui/BackupSheet';
import { startChildhood } from './engine/childhood';
import { OffersSheet } from './ui/JobOffers';
import { SkipBar } from './ui/SkipBar';
import { Diary, LogTicker } from './ui/LifeLog';
import { Wazzapp, WAZZAPP_APP } from './ui/Wazzapp';
import { sparkSwipe } from './engine/spark';
import { markRead, replyText, sendMessage, unreadCount, type ReplyKind } from './engine/wazzapp';
import { StatusBar } from './ui/StatusBar';
import { StartScreen } from './ui/StartScreen';
import { deleteSlot, loadSlots, saveSlot, type Slots } from './saves';
import { ConfirmSheet, HowToPlay, WhatsNew, YearWarning } from './ui/HelpSheets';
import { applyTextSize, GameMenu, YEAR_KEY, type MenuTarget } from './ui/GameMenu';
import { AchievementsSheet, ChallengeSheet, HallSheet, type NewLifeChoice } from './ui/MetaSheets';
import { addToHall, loadAchievements, loadHall, saveAchievements } from './metaStore';
import { newAchievements, type Achievement } from './engine/meta';
import { dynastyScore, recordLife } from './engine/dynasty';

const OPEN_SLOT_KEY = 'legacy-open-slot';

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

/** A small popup: an event, a warning, or a text (tap opens that chat). */
interface News {
  text: string;
  kind: LogEntry['kind'] | 'text';
  chat?: number;
}

export default function App() {
  const [slots, setSlots] = useState<Slots>(() => loadSlots());
  // Which save slot is being played; null = on the start screen.
  // Remembered across a refresh, so reloading the page keeps you in your life.
  const [slot, setSlotRaw] = useState<number | null>(() => {
    const raw = localStorageGet(OPEN_SLOT_KEY);
    const saved = raw ? Number(raw) : NaN; // '' (on the menu) must not become slot 0
    return Number.isInteger(saved) && loadSlots()[saved] ? saved : null;
  });
  const setSlot = (i: number | null) => {
    setSlotRaw(i);
    localStorageSet(OPEN_SLOT_KEY, i === null ? '' : String(i));
  };
  // Opening a life starts at the top of the page, not wherever the menu was scrolled.
  // Also when a childhood ends and adult life begins.
  const inChildhood = !!(slot !== null && slots[slot]?.childhood);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slot, inChildhood]);
  // The app open on your phone (null = the home screen), and the recent ones.
  const [openApp, setOpenApp] = useState<ActionCategory | null>(null);
  // After a week/month/year skip: the summary popup (ui/SkipSummary.tsx).
  const [skipOpen, setSkipOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  // Wazzapp: open or not, and which chat (null = the chat list).
  const [wazzOpen, setWazzOpen] = useState(false);
  const [chatId, setChatId] = useState<number | null>(null);
  // Small popups for news (events and warnings), one after another.
  const [news, setNews] = useState<News[]>([]);
  const lastSeen = useRef<LogEntry | undefined>(undefined);
  const skipping = useRef(false);
  const [recent, setRecent] = useState<ActionCategory[]>(loadRecent);
  const openPhoneApp = (id: ActionCategory) => {
    setOpenApp(id);
    setRecent(rememberApp(id));
  };
  // The job offers popup opens right after a job search, for that search only.
  const [offersFrom, setOffersFrom] = useState<string | null>(null);
  const [help, setHelp] = useState<'howto' | 'news' | null>(null);
  const [yearAsk, setYearAsk] = useState(false);
  // Start-screen sheets and the achievement toast.
  const [sheet, setSheet] = useState<'challenge' | 'achievements' | 'hall' | 'backups' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState<{ id: string; lose: string[] } | null>(null);
  // The "Larger text" setting, applied once on load (GameMenu.tsx).
  useEffect(() => {
    applyTextSize();
  }, []);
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

  // New events, warnings and texts pop up briefly; actions show in the app
  // itself, and skips are covered by the skip summary (texts wait in Wazzapp).
  const lastMsg = useRef<ChatMessage | undefined>(undefined);
  // The chat on screen right now: no popup for texts you're already reading.
  const openChatRef = useRef<number | null>(null);
  useEffect(() => {
    openChatRef.current = wazzOpen ? chatId : null;
  }, [wazzOpen, chatId]);
  useEffect(() => {
    const log = state?.log ?? [];
    const msgs = state?.messages ?? [];
    const last = lastSeen.current;
    const lastM = lastMsg.current;
    lastSeen.current = log[log.length - 1];
    lastMsg.current = msgs[msgs.length - 1];
    if (!last || skipping.current) {
      skipping.current = false;
      return;
    }
    const from = log.lastIndexOf(last);
    if (from < 0) return; // a different save was loaded
    const fresh: News[] = log
      .slice(from + 1)
      .filter((e) => e.kind === 'event' || e.kind === 'warning')
      .map((e) => ({ text: e.text, kind: e.kind }));
    // Find the last message we'd seen by its content: marking a chat read makes
    // new message objects, and those aren't new texts.
    const same = (a: ChatMessage, b: ChatMessage) => a.day === b.day && a.hour === b.hour && a.personId === b.personId && a.text === b.text;
    let mFrom = -1;
    if (lastM) for (let i = msgs.length - 1; i >= 0; i--) if (same(msgs[i], lastM)) { mFrom = i; break; }
    if (lastM && mFrom < 0) return; // a different save was loaded
    for (const m of msgs.slice(mFrom + 1)) {
      if (m.from !== 'them' || !m.unread || m.personId === openChatRef.current) continue;
      const who = state?.people.find((p) => p.id === m.personId);
      if (who) fresh.push({ text: `💬 ${who.name.split(' ')[0]}: ${m.text}`, kind: 'text', chat: who.id });
    }
    if (fresh.length === 0) return;
    // eslint-disable-next-line react/set-state-in-effect
    setNews((q) => [...q, ...fresh].slice(-4));
  }, [state?.log, state?.messages, state?.people]);
  // An open chat counts as read.
  useEffect(() => {
    if (!wazzOpen || chatId === null || !state || unreadCount(state, chatId) === 0) return;
    // eslint-disable-next-line react/set-state-in-effect
    setState((prev) => (prev ? markRead(prev, chatId) : prev));
  }, [wazzOpen, chatId, state]);
  useEffect(() => {
    if (news.length === 0) return;
    const t = setTimeout(() => setNews((q) => q.slice(1)), 3500);
    return () => clearTimeout(t);
  }, [news]);

  // A finished life goes into the Hall of Fame (once).
  useEffect(() => {
    if (!state || state.alive) return;
    addToHall({ ...recordLife(state), dynasty: (state.lineage ?? []).length + 1, dynastyScore: dynastyScore(state), at: Date.now() });
  }, [state]);

  const openSlot = (i: number) => {
    setOpenApp(null);
    setSlot(i);
  };
  // New life: first choose a normal start or a challenge.
  const newLifeIn = (i: number) => {
    setPendingSlot(i);
    setSheet('challenge');
  };
  const startIn = (i: number, choice: NewLifeChoice) => {
    setSheet(null);
    const fresh = newGame(Date.now(), choice.challenge, { name: choice.name, gender: choice.gender });
    setSlots(saveSlot(i, choice.fromBirth ? startChildhood(fresh, 0) : fresh));
    openSlot(i);
    // The guide is about adult life: from birth, it opens when you turn 18.
    if (!seenHowTo() && !choice.fromBirth) setHelp('howto');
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
          onBackups={() => setSheet('backups')}
        />
        {sheet === 'backups' && (
          <BackupSheet slots={slots} onImport={(i, s) => setSlots(saveSlot(i, s))} onClose={() => setSheet(null)} />
        )}
        {helpSheet}
        {sheet === 'challenge' && pendingSlot !== null && (
          <ChallengeSheet onPick={(c) => startIn(pendingSlot, c)} onClose={() => setSheet(null)} />
        )}
        {sheet === 'achievements' && <AchievementsSheet got={achieved} onClose={() => setSheet(null)} />}
        {sheet === 'hall' && <HallSheet hall={loadHall()} onClose={() => setSheet(null)} />}
      </>
    );
  }

  // In jail they take your phone: the jail actions (Crime) show right on the screen.
  const jailed = isJailed(state);
  // An app closes by itself when a choice pops up, or when the life ends.
  const appShown = openApp && state.alive && !state.pendingChoice && !jailed ? openApp : null;
  const career = state.job ? CAREERS.find((c) => c.id === state.job!.careerId) : undefined;
  const appSubtitle: Partial<Record<ActionCategory, string>> = {
    work: career ? `Now: ${career.levels[state.job!.level].title} at ${career.employer}` : 'No job yet',
    money: `$${state.money.toLocaleString()} cash`,
    business: state.businesses.length ? `${state.businesses.length} owned` : 'Start your first one',
    dating: 'Swipe, match, then chat on Wazzapp',
  };

  const handleAction = (actionId: string, confirmed = false) => {
    // Big, hard-to-undo actions (moving, quitting, selling) ask first.
    const lose = !confirmed && state ? getAction(actionId)?.confirm?.(state) : null;
    if (lose) return setConfirming({ id: actionId, lose });
    setState((prev) => tick(prev, actionId));
    if (actionId.startsWith('search_')) setOffersFrom(actionId.replace('search_', ''));
    if (actionId.startsWith('apply_')) setOffersFrom(null);
  };
  const handleInteract = (personId: number, kind: InteractionKind) =>
    setState((prev) => interact(prev, personId, kind));
  const handleReply = (personId: number, kind: ReplyKind) => setState((prev) => replyText(prev, personId, kind));
  const openChat = (personId: number | null) => {
    setChatId(personId);
    setWazzOpen(true);
  };
  const handleLifestyle = (id: number) => setState((prev) => setLifestyle(prev, id));
  const handleAlarm = (hour: number | null) => setState((prev) => setAlarm(prev, hour));
  const handleMove = (account: AccountId, amount: number) => setState((prev) => moveMoney(prev, account, amount));
  // A year skip asks first (unless you ticked "don't ask again").
  const handleSkip = (length: SkipLength) => {
    if (length === 'year' && localStorageGet(YEAR_KEY) !== '1') return setYearAsk(true);
    skipping.current = true; // the skip summary covers it, no popups
    setState((prev) => skip(prev, length));
    setSkipOpen(length !== 'day');
  };
  const confirmYear = (dontAsk: boolean) => {
    if (dontAsk) localStorageSet(YEAR_KEY, '1');
    setYearAsk(false);
    skipping.current = true;
    setState((prev) => skip(prev, 'year'));
    setSkipOpen(true);
  };
  const handleChoice = (index: number) => setState((prev) => resolveChoice(prev, index));
  // An heir under 18 can play their childhood first, or skip to 18.
  const handleHeir = (childId: number, playChildhood = false) =>
    setState((prev) => {
      const child = prev.people.find((p) => p.id === childId);
      const heir = continueAsHeir(prev, childId);
      const age = child ? Math.floor((prev.day - child.bornDay) / 365) : 18;
      return playChildhood && heir !== prev && age < 18 ? startChildhood(heir, age) : heir;
    });
  const startNewLife = () => setState(() => newGame());
  const backToMenu = () => setSlot(null);
  // ☰ menu choices: leave, or open one of the shared sheets on top of the game.
  const pickMenu = (target: MenuTarget) => {
    setMenuOpen(false);
    if (target === 'lives') backToMenu();
    else if (target === 'howto' || target === 'news') setHelp(target);
    else setSheet(target);
  };

  // Playing the years before 18: a screen of its own.
  if (state.childhood) {
    return (
      <main className="game">
        <ChildhoodScreen
          state={state}
          onChange={(next) => {
            setState(() => next);
            if (!next.childhood && !seenHowTo()) setHelp('howto');
          }}
        />
        {helpSheet}
      </main>
    );
  }

  // Layout: header across the top; menu column on the left; story, then
  // the selected tab's content on the right.
  return (
    <main className="game">
      <StatusBar state={state} onMenu={backToMenu} onOpenMenu={() => setMenuOpen(true)} />

      <div className="phone-layout">
        {/* Only the newest line; the whole story is in the Diary app. */}
        <LogTicker entries={state.log} onOpen={() => setDiaryOpen(true)} />

        <div className="main-stack">
          {!state.alive && <DeathScreen state={state} onHeir={handleHeir} onNewLife={startNewLife} onMenu={backToMenu} />}

          {state.alive && state.pendingChoice && <ChoiceCard state={state} onChoose={handleChoice} />}
          {state.alive && !state.pendingChoice && (
            <>
              <SkipBar onSkip={handleSkip} />
              {jailed ? (
                <ActionPanel
                  category="crime"
                  state={state}
                  onAction={(id) => handleAction(id)}
                  onInteract={handleInteract}
                  onLifestyle={handleLifestyle}
                  onAlarm={handleAlarm}
                  onMove={handleMove}
                  onGo={openPhoneApp}
                />
              ) : (
                <PhoneHome state={state} recent={recent} onOpen={openPhoneApp} onDiary={() => setDiaryOpen(true)} onWazzapp={() => openChat(null)} />
              )}
            </>
          )}
        </div>
      </div>
      {skipOpen && state.lastSkip && state.alive && (
        <SkipSummary state={state} report={state.lastSkip} onClose={() => setSkipOpen(false)} />
      )}
      {wazzOpen && state.alive && (
        <AppSheet
          meta={WAZZAPP_APP}
          subtitle={unreadCount(state) > 0 ? `${unreadCount(state)} unread` : 'Chats'}
          latest={state.log[state.log.length - 1]?.text}
          onClose={() => setWazzOpen(false)}
        >
          <Wazzapp state={state} chatId={chatId} onOpenChat={setChatId} onReply={handleReply} onMessage={(id) => setState((prev) => sendMessage(prev, id))} onInteract={handleInteract} />
        </AppSheet>
      )}
      {diaryOpen && (
        <AppSheet meta={DIARY_APP} subtitle={state.name} onClose={() => setDiaryOpen(false)}>
          <Diary entries={state.log} />
        </AppSheet>
      )}
      {appShown && (
        <AppSheet id={appShown} subtitle={appSubtitle[appShown]} latest={state.log[state.log.length - 1]?.text} onClose={() => setOpenApp(null)}>
          <ActionPanel
            category={appShown}
            state={state}
            onAction={(id) => handleAction(id)}
            onInteract={handleInteract}
            onLifestyle={handleLifestyle}
            onAlarm={handleAlarm}
            onMove={handleMove}
            onGo={openPhoneApp}
            onSpark={{
              change: (next) => setState((prev) => next(prev)),
              swipe: (like) => setState((prev) => sparkSwipe(prev, like)),
              // A match's chat opens in Wazzapp.
              openChat: (id) => {
                setOpenApp(null);
                openChat(id);
              },
            }}
          />
        </AppSheet>
      )}
      {offersFrom && state.alive && !state.pendingChoice && (
        <OffersSheet state={state} source={offersFrom} onApply={(id) => handleAction(id)} onClose={() => setOffersFrom(null)} />
      )}
      {helpSheet}
      {confirming && state && (
        <ConfirmSheet
          title={getAction(confirming.id)?.label ?? 'Are you sure?'}
          lines={confirming.lose}
          onConfirm={() => {
            const id = confirming.id;
            setConfirming(null);
            handleAction(id, true);
          }}
          onClose={() => setConfirming(null)}
        />
      )}
      {menuOpen && <GameMenu onPick={pickMenu} onClose={() => setMenuOpen(false)} />}
      {sheet === 'achievements' && <AchievementsSheet got={achieved} onClose={() => setSheet(null)} />}
      {sheet === 'hall' && <HallSheet hall={loadHall()} onClose={() => setSheet(null)} />}
      {sheet === 'backups' && (
        <BackupSheet slots={slots} onImport={(i, s) => setSlots(saveSlot(i, s))} onClose={() => setSheet(null)} />
      )}
      {yearAsk && <YearWarning onConfirm={confirmYear} onClose={() => setYearAsk(false)} />}
      {news[0] && !toast && !skipOpen && (
        <button
          className={`news-pop news-${news[0].kind}`}
          role="status"
          onClick={() => {
            // A text opens its chat; anything else just closes.
            const chat = news[0].chat;
            setNews((q) => q.slice(1));
            if (chat !== undefined) openChat(chat);
          }}
        >
          {news[0].kind === 'warning' ? '⚠️ ' : ''}
          {news[0].text}
        </button>
      )}
      {toast && (
        <div className="toast" role="status">
          🏅 Achievement unlocked: <strong>{toast.title}</strong>
        </div>
      )}
    </main>
  );
}
