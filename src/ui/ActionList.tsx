// The left menu (categories) and the cards for the selected category.
// Locked actions stay visible with the reason, so players learn the rules
// (design pillar 3: readable cause and effect).

import { ACTIONS, type ActionCategory } from '../engine/actions';
import { paydayOnOrAfter, shortDate } from '../engine/calendar';
import { weeklyLivingCosts } from '../engine/economy';
import { LifestyleBar } from './LifestyleBar';
import { AlarmBar } from './AlarmBar';
import { neighbourhood } from '../engine/purchases';
import { BusinessPanel, MoneyPanel } from './MoneyPanel';
import type { AccountId } from '../engine/money';
import { sortForTab } from './order';
import { useState } from 'react';
import { groupActions } from './groups';
import { JobBrowser } from './JobBrowser';
import { getItem } from '../engine/content';

/** " · ~5 mo left" for things that wear out. */
function lifeLeft(state: GameState, id: string): string {
  const item = getItem(id);
  const bought = state.counters[`bought_${id}`];
  if (!item?.lifespanYears || bought === undefined) return '';
  const days = item.lifespanYears * 365 - (state.day - bought);
  return days > 60 ? ` · ~${Math.round(days / 30)} mo left` : ` · ${Math.max(0, days)} days left`;
}
import { Sheet } from './HelpSheets';
import type { GameState } from '../engine/types';
import { CrimePanel } from './CrimePanel';
import { JobPanel } from './JobPanel';
import type { InteractionKind } from '../engine/people';
import { SparkPanel } from './Spark';
import { PetsCard } from './people';
import { ProfilePanel } from './ProfilePanel';
import { GoalsPanel } from './GoalsPanel';
import { FamilyLine, HealthPanel, LifeChart } from './LifePanels';
import { StudyPanel } from './StudyPanel';
import { TalentPanel } from './TalentPanel';

// The apps on your phone (ui/Phone.tsx), in this order. "You" first: your
// profile is the anchor of every life. Each app has its own tile colour.
export const CATEGORIES: { id: ActionCategory; icon: string; label: string; color: string }[] = [
  { id: 'me', icon: '👤', label: 'You', color: '#d9a531' },
  { id: 'money', icon: '💰', label: 'Money', color: '#2f9e6e' },
  // (Wazzapp sits here on the phone: ui/Phone.tsx.)
  { id: 'home', icon: '🏠', label: 'Home', color: '#e0863a' },
  { id: 'work', icon: '💼', label: 'Jobs', color: '#2f74d6' },
  { id: 'business', icon: '🏪', label: 'Businesses', color: '#b7791f' },
  { id: 'dating', icon: '🔥', label: 'Spark', color: '#e8475f' },
  { id: 'care', icon: '🍽️', label: 'Care', color: '#e05f5f' },
  { id: 'study', icon: '🎓', label: 'School', color: '#3d6fe0' },
  { id: 'talent', icon: '🎨', label: 'Talent', color: '#9b5bd6' },
  { id: 'activities', icon: '🎲', label: 'Fun', color: '#1aa3a3' },
  { id: 'shop', icon: '🛍️', label: 'Shop', color: '#6b5bd6' },
  { id: 'street', icon: '🏙️', label: 'Street', color: '#c0503a' },
  { id: 'crime', icon: '🕶️', label: 'Crime', color: '#3a3a3a' },
];

interface PanelProps {
  category: ActionCategory;
  state: GameState;
  onAction: (actionId: string) => void;
  onInteract: (personId: number, kind: InteractionKind) => void;
  onLifestyle: (id: number) => void;
  onAlarm: (hour: number | null) => void;
  onMove: (account: AccountId, amount: number) => void;
  onGo: (tab: ActionCategory) => void;
  /** Spark (the dating app) changes state without passing time. */
  onSpark?: { change: (next: (s: GameState) => GameState) => void; swipe: (like: boolean) => void; openChat: (personId: number) => void };
}

export function ActionPanel({ category, state, onAction, onLifestyle, onAlarm, onMove, onGo, onSpark }: PanelProps) {
  const weekly = weeklyLivingCosts(state).reduce((sum, c) => sum + c.amount, 0);
  // The group whose picker is open (Look for jobs, Eat, Courses...: groups.ts).
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  // Applications live in the offers list (with their checklist), not as loose tiles.
  const actions = sortForTab(
    category,
    ACTIONS.filter((a) => a.category === category && !a.hidden?.(state) && !a.id.startsWith('apply_')),
  );
  const items = groupActions(category, actions, state);
  const picker = items.find((i) => i.kind === 'group' && i.id === openGroup);
  const actionCard = (action: (typeof actions)[number], onPick: () => void) => {
    const reason = action.unavailableReason(state);
    return (
      <button key={action.id} className={`card ${reason ? 'locked' : ''}`} disabled={reason !== null} onClick={onPick}>
        <span className="card-icon" aria-hidden>
          {action.icon}
        </span>
        <span className="card-label">{action.label}</span>
        <span className="card-hint">{reason ? `🔒 ${reason}` : action.hint}</span>
      </button>
    );
  };

  return (
    <div className="cards">
      {category === 'me' && (
        <div className="profile">
          <GoalsPanel state={state} onGo={onGo} />
          <HealthPanel state={state} />
          <LifeChart state={state} />
          <FamilyLine state={state} />
        </div>
      )}
      {category === 'me' && <ProfilePanel state={state} />}
      {category === 'work' && <JobPanel state={state} />}
      {category === 'crime' && <CrimePanel state={state} />}
      {category === 'talent' && <TalentPanel state={state} onChange={onSpark?.change} />}
      {category === 'study' && <StudyPanel state={state} />}
      {category === 'dating' && onSpark && (
        <SparkPanel state={state} onChange={onSpark.change} onSwipe={onSpark.swipe} onOpenChat={onSpark.openChat} />
      )}
      {category === 'money' && <MoneyPanel state={state} onMove={onMove} onChange={onSpark?.change} />}
      {category === 'business' && <BusinessPanel state={state} />}
      {category === 'home' && (
        <>
          <PetsCard state={state} />
          {/* Settings only once they matter: lifestyle needs a pay, the alarm a routine. */}
          {state.job && <LifestyleBar state={state} onChange={onLifestyle} />}
          {(state.job || state.tags.includes('has_address')) && <AlarmBar state={state} onChange={onAlarm} />}
          {/* Money facts in one row: weekly costs, bills and payday. */}
          <div className="owned">
            <span className="chip bill">📍 {neighbourhood(state).name}</span>
            {state.tags.includes('big_city') && <span className="chip bill">🌆 Big city · pay +30%</span>}
            {weekly > 0 && <span className="chip bill">Weekly costs ${weekly}</span>}
            {state.bills.map((bill) => (
              <span key={bill.id} className={`chip bill ${bill.missed > 0 ? 'overdue' : ''}`}>
                {bill.label} ${bill.amount} · due {shortDate(bill.nextDueDay)}
              </span>
            ))}
            {/* Payday next to the bills, so you can see if the money lands in time. */}
            {state.job && <span className="chip bill">Payday {shortDate(paydayOnOrAfter(state.day + 1) - 1)} night</span>}
          </div>
        </>
      )}
      {category === 'shop' && state.inventory.length > 0 && (
        <div className="owned">
          You own:{' '}
          {state.inventory.map((id) => (
            <span key={id} className="chip">
              {id.replaceAll('_', ' ')}
              {/* How long until it wears out (economy.ts), so it never just vanishes. */}
              {lifeLeft(state, id)}
            </span>
          ))}
        </div>
      )}
      {items.map((item) => {
        if (item.kind === 'card') return actionCard(item.action, () => onAction(item.action.id));
        const open = item.members.filter((m) => m.unavailableReason(state) === null);
        // Nothing available? Still openable (to browse prices and requirements).
        // Show why the first option is locked: usually the cheapest or the main one.
        // Small groups: say why the first one is locked. Big ones: invite a look.
        const lockedHint =
          item.members.length <= 3
            ? `🔒 ${item.members[0].unavailableReason(state) ?? 'Nothing available right now'}`
            : '🔒 Nothing yet · tap to see what each one needs';
        return (
          <button key={item.id} className={`card group-card ${open.length ? '' : 'locked'}`} onClick={() => setOpenGroup(item.id)}>
            <span className="card-icon" aria-hidden>
              {item.def.icon}
            </span>
            <span className="card-label">{item.def.label(item.members.map((m) => m.label), item.key)}</span>
            <span className="card-hint">
              {open.length ? `${item.def.hint} · ${open.length} of ${item.members.length} available` : lockedHint}
            </span>
          </button>
        );
      })}
      {/* The job list: every career by sector, apply right from it. */}
      {category === 'work' && <JobBrowser state={state} onApply={onAction} onGo={onGo} />}
      {picker?.kind === 'group' && (
        <Sheet
          label={picker.def.question}
          onClose={() => setOpenGroup(null)}
          footer={
            <button className="mini-btn sheet-close" onClick={() => setOpenGroup(null)}>
              Cancel
            </button>
          }
        >
          <div className="sheet-kicker">{picker.def.question}</div>
          <div className="cards">
            {picker.members.map((m) =>
              actionCard(m, () => {
                setOpenGroup(null);
                onAction(m.id);
              }),
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
