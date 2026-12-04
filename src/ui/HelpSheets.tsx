// "How to play" and "What's new": the onboarding the game was missing.
// Both are bottom sheets, like the job offers popup.

import { useEffect, type ReactNode } from 'react';
import { CHANGELOG } from '../changelog';
import { GROCERY_MEALS, GROCERY_PRICE } from '../engine/food';
import { ROOM_DEPOSIT, ROOM_RENT } from '../engine/housing';

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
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
        {children}
        <button className="primary sheet-close" onClick={onClose}>
          Got it
        </button>
      </section>
    </div>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="How to play" onClose={onClose}>
      <div className="sheet-kicker">How to play</div>
      <p className="sheet-text">
        You've been kicked out with a few dollars. Survive, build a life, and when you die, carry on as your child.
        There's no winning: your legacy is what you leave behind.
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
        missing. <strong>Day / Week / Month</strong> runs your routine (eat, sleep, work, class) and stops as soon as
        something needs you.
      </p>

      <h3>People</h3>
      <p className="sheet-text">
        You start with a family (People tab). Call them: close relatives can lend money, put you up for a while, or
        leave you something one day. Friends and family with jobs can put in a word for you at their work.
      </p>

      <h3>A good first week</h3>
      <ol className="help-list">
        <li>Street: day labour (6:00–9:00, $70 cash) or begging. Sleep at the shelter before 20:00.</li>
        <li>Work: the notice board is free. The diner hires without an address.</li>
        <li>
          Home: save ${ROOM_RENT + ROOM_DEPOSIT} for a room (${ROOM_RENT}/week). An address opens most jobs. Keep
          some money for food until payday (Friday night).
        </li>
        <li>
          Care: groceries are the cheapest food — {GROCERY_MEALS} meals for ${GROCERY_PRICE} once you have a kitchen. Fast food
          is $6 a meal. The soup kitchen is free.
        </li>
      </ol>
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
