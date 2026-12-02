# Next: playtest round 2 (v0.8 → v0.9)

Feedback from 2026-12-02: about 16 minutes on v0.8, one main life to day 78 plus two short ones.
The verdict was a big step forward: the start is doable, warnings come on time, and the rules are visible.
One real trap is left: rent falling due before the first pay.

## 1. Must fix (bugs and traps)

- [ ] **Rent is due before the first paycheck.**
  - What happened: hired mid-week, rented a room Wednesday, and the $110 rent was due before the first payday. She had $89, was evicted Friday at 00:00 and lost the deposit. The $158 pay arrived about a day later.
  - Fix: the first rent falls due after the next payday (or one week's grace on the first payment), plus a "Pay rent now" button.
  - Also show the rent due date next to the payday (Home tab and Work tab).
- [ ] **The first promotion never comes.** "Decided at the Friday review" showed, but nothing happened after 3+ reviews, with no chance or timeline shown.
  - Check the review logic in careers.ts (performance threshold? promoteAfter?).
  - Show "Promotion chance X%" or a bar like "Promotion in ~2 reviews", plus what's holding it back.
- [ ] **The payday line looks too rosy.** "$310 − tax − living = $158 saved" ignores rent, which is charged separately.
  - Make the weekly summary truly net, including rent and bills (or say "before rent").
- [ ] **Autopilot eats fast food 11–12×/week**, which leaves only ~$24–30/week.
  - Prefer buying groceries and cooking whenever there's a kitchen (buy groceries itself, not only when you already have them).
  - Do day labour when unemployed (routineAction has it, but in practice it never happened: check the wake-up time vs the 6–9 pickup).
- [ ] **An evening shift blocks day labour.** Working 16:00–0:00, then 8h of sleep, means waking at 08:00 and missing the 6–9 pickup.
  - Options: flexible sleep, or an alarm option ("wake at 5:30").
- [ ] **Small things:**
  - [ ] Rosa's cake message came back 4× in 5 days (needs a cooldown; check every non-choice storylet without `cooldownDays`).
  - [ ] Double shift asked for "energy 50+" and later "30+" (inconsistent texts or thresholds).
  - [ ] Day labour logs at 08:00 while you start at 6:00 (the log time is the end of the action, so show the start time or say "8 hours" in the text).
  - [ ] The health warning names only food when energy was also at 0 (name both).
- [ ] **The scam phone took all your money ($500).** After that, a week without money only took health from 100 to 87, which is milder than expected.
  - Cap the scam loss (e.g. max $150 or 30%).
  - Look at whether being broke without food should hurt faster (it shouldn't, if you have soup kitchen meals).

## 2. Balance

- [ ] **The start is now a bit too easy:** with day labour you have a room by day 3.
  - Target ~day 5–8. Options: deposit $110 → $150, or day labour not every day (the foreman picks fewer people).
  - Rerun the honest-player bot after the change (40 lives, 150 days; see design.md "Playtest round 1").
- [ ] **Weeks 4–10 on autopilot are flat:** promotion is out of your hands and there's no goal after the next licence. See the goals in section 3.

## 3. UX

- [ ] On desktop, put the start screen in the wider layout too (it's still a narrow column).

## 4. Feature ideas (from the tester)

- [ ] **Mid-game goals:** e.g. "Save $1000 for your own apartment", a used car that opens new jobs, a bootcamp to the $110 helpdesk job, each with a visible reward. Maybe a "Goals" card in the You tab with 1–3 suggested next goals.
- [ ] **Savings and small loans.** Savings with interest already exist (Money tab); the tester didn't find them, so make them more visible. A small loan with risk is new.
- [ ] **Relationships with consequences:** a friend who sorts you a job, a roommate who splits the rent, later a partner and kids. Partners and kids exist; the job tip and roommate are new.
- [ ] **Inheritance:** already built (heir gets 70% of the money, the house and belongings). Make it more visible: the death screen/start screen should show what the next life inherits.
- [ ] **Milestones/achievements:** "First room", "100 days without a record", "Own home", plus a life summary on the end screen.
- [ ] **Weekly random events with bigger stakes,** rather than lots of $5–$40 choices.

## 5. Not tested yet

The tester didn't get to these in v0.8 and offered to test them next time: the skip pausing below health 40, "too weak to work", the sandwich in evening class, returning a wallet, and the death message when you die at home.

## Process reminder

Feature branch → PR → Ian tests the deploy → merge only when Ian says yes. Add a v0.9 entry to `src/changelog.ts`.
