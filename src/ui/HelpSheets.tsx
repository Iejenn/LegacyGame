// "How to play" and "What's new": the onboarding the game was missing.
// Both are bottom sheets, like the job offers popup.

import { PARENTS_BOARD } from '../engine/home';
import { useEffect, useState, type ReactNode } from 'react';
import { CHANGELOG } from '../changelog';
import { GROCERY_MEALS, GROCERY_PRICE } from '../engine/food';
import { ROOM_DEPOSIT, ROOM_RENT } from '../engine/housing';
import { START_MONEY } from '../engine/newGame';

export function Sheet({ label, onClose, children, footer }: { label: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  // Lock the page behind the popup so only the popup scrolls.
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <section className="sheet help" onClick={(e) => e.stopPropagation()}>
        {/* Close at the top too, so long sheets (What's new) don't need scrolling to the end. */}
        <button className="sheet-x" onClick={onClose} aria-label="Close">
          ✕
        </button>
        {children}
        {footer ?? (
          <button className="primary sheet-close" onClick={onClose}>
            Got it
          </button>
        )}
      </section>
    </div>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="How to play" onClose={onClose}>
      <div className="sheet-kicker">How to play</div>
      <p className="sheet-text">
        At 18 you still live with your parents (${PARENTS_BOARD} a week), with ${START_MONEY} and your phone, or whatever you
        saved if you played your childhood. In Rags to riches you're on the street with nothing. Find a job and your people,
        get a place of your own, build a life, and when you die, carry on as your child. There's no
        winning: your legacy is what you leave behind.
      </p>

      <h3>The five bars</h3>
      <ul className="help-list">
        <li>
          <strong>❤️ Health</strong> — at 0 you die. It drops every hour that Food or Energy is at 0.
        </li>
        <li>
          <strong>🍞 Food</strong> and <strong>⚡ Energy</strong> — eat and sleep before they run out.
        </li>
        <li>
          <strong>🧼 Hygiene</strong> — employers and landlords check it. Wash before interviews.
        </li>
        <li>
          <strong>🙂 Mood</strong> — helps interviews and work. Low mood makes everything harder.
        </li>
      </ul>

      <h3>Time</h3>
      <p className="sheet-text">
        Every action takes hours. Shops, kitchens and employers keep opening times. A 🔒 on a tile always says what's
        missing. <strong>Day</strong> runs your routine (eat, sleep, work, class) and stops as soon as something needs
        you. <strong>Week / Month / Year</strong> make small decisions for you (the safe choice) and only stop for big
        things: losing your job or home, jail, a birth, a death, or your health getting low.
      </p>

      <h3>People</h3>
      <p className="sheet-text">
        You start with a family (they're in Wazzapp). Text them: close relatives can lend money, put you up for a while, or
        leave you something one day. Friends and family with jobs can put in a word for you at their work.
      </p>

      <h3>Moving through time</h3>
      <p className="sheet-text">
        Everything happens on your <strong>phone</strong>: tap an app (Jobs, Money, People, Home…) to open it. Play hour by
        hour when it matters, then skip a <strong>Day, Week, Month or Year</strong>: after a week or more you get an overview
        of your money and what happened. The You app shows your next goals, your health and your family line.
      </p>
      <p className="sheet-text">
        <strong>💬 Wazzapp</strong>: the people you know text you now and then. Answering costs no time and keeps you
        close; some ask for money. Events with someone you know show up in their chat, and from a chat you can send a
        message, hang out or ask them for help. Your <strong>📖 Diary</strong> keeps the whole story.
      </p>

      <h3>A long life</h3>
      <p className="sheet-text">
        Habits add up over years: smoking, drinking and fast food lower your maximum health, running and the gym raise it.
        Time with your children (reading, sports, music) shapes who your heir becomes. Kids who barely know you won't
        carry on your name.
      </p>

      <h3>A good first week</h3>
      <ol className="help-list">
        <li>
          Jobs first: living at home you already have an address, a bed and a kitchen. When you can, move out: a room
          costs ${ROOM_RENT + ROOM_DEPOSIT} to move into (${ROOM_RENT}/week). Short on cash? Day labour on the Street pays $70 (6:00–9:00).
        </li>
        <li>Jobs app: every job by sector, with what you're missing. You can send 3 applications a week. Your family may know someone (Wazzapp).</li>
        <li>Keep some money for food until your first payday (Friday night).</li>
        <li>
          Care: groceries are the cheapest food — {GROCERY_MEALS} meals for ${GROCERY_PRICE} once you have a kitchen. Fast food
          is $6 a meal. The soup kitchen is free.
        </li>
      </ol>
    </Sheet>
  );
}

/** Shown before a year skip: a year is a big piece of one life. */
export function YearWarning({ onConfirm, onClose }: { onConfirm: (dontAsk: boolean) => void; onClose: () => void }) {
  const [dontAsk, setDontAsk] = useState(false);
  return (
    <Sheet
      label="Skip a year?"
      onClose={onClose}
      footer={
        <>
          <label className="year-dontask">
            <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} /> Don't ask again
          </label>
          <div className="year-buttons">
            <button className="mini-btn" onClick={onClose}>
              Cancel
            </button>
            <button className="primary" onClick={() => onConfirm(dontAsk)}>
              Skip a year
            </button>
          </div>
        </>
      }
    >
      <div className="sheet-kicker">Skip a whole year?</div>
      <ul className="help-list">
        <li>Your routine runs for 365 days: work, eat, sleep, classes, bills.</li>
        <li>
          <strong>Decisions are made for you.</strong> It always picks the safe option, so you'll miss chances (and
          risks). You can read what it chose in the log.
        </li>
        <li>No job hunting, moving, shopping, dating or crime while skipping.</li>
        <li>
          It only stops for big things: losing your job or home, jail, a birth, a death in the family, serious illness,
          or your own death.
        </li>
        <li>Relationships cool down if you never talk. Send your family a message (Wazzapp).</li>
      </ul>
    </Sheet>
  );
}

export function WhatsNew({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="What's new" onClose={onClose}>
      <div className="sheet-kicker">What's new</div>
      {CHANGELOG.map((r) => (
        <div key={r.version} className="release">
          <h3>
            v{r.version} · {r.title}
          </h3>
          <ul className="help-list">
            {r.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ))}
    </Sheet>
  );
}

/** "Are you sure?" for big, hard-to-undo actions (ActionDef.confirm). */
export function ConfirmSheet({ title, lines, onConfirm, onClose }: { title: string; lines: string[]; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet
      label={title}
      onClose={onClose}
      footer={
        <div className="year-buttons">
          <button className="mini-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" onClick={onConfirm}>
            Yes, do it
          </button>
        </div>
      }
    >
      <div className="sheet-kicker">{title}?</div>
      <ul className="help-list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Sheet>
  );
}
