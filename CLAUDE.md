# Legacy — notes for Claude

Text-based life sim. React 19 + TypeScript (strict) + Vite. Live at https://iejenn.github.io/LegacyGame/ (GitHub Pages deploys on every push to `main`).

## Workflow (Ian's rules)

- Work on a feature branch and open a PR. **Never merge or push to `main` unless Ian says so.**
- Every player-facing change gets a line in `src/changelog.ts` and a version bump in `package.json`.
- Before pushing, run all four: `npx tsc -b` · `npx vitest run` · `npx oxlint src` · `npx vite build`.
- Ian is learning React/TS: short comments that say *why* something changed.

## Layout

- `src/engine/` — pure game logic (no React). Seeded RNG (`rng.ts`): same seed + same actions = same life.
- `src/data/*.json` — content: careers, businesses, items, storylets (events), talents.
- `src/ui/` — components. The home screen is a **phone**: every app is a tile (`ui/Phone.tsx`).
- Apps = `ActionCategory` (`engine/actions.ts`) + `CATEGORIES` (`ui/ActionList.tsx`). Wazzapp and Diary are apps that aren't categories.
- Lore: every adult life has a phone (all apps live on it). You leave home with cash, your clothes and your phone.

## Changed A? Then check B

When you move, rename, remove or replace something, other places usually still point at the old version.
**Always grep the old name across `src/` including the JSON** (`grep -rn "old name" src`), then go through this list.

**An action moves to another app (its `category` changes)**
- `ui/order.ts` (card order per app) and `ui/groups.ts` (cards grouped behind one button)
- `engine/goals.ts` — each goal's `tab` opens an app
- Every text that tells the player where to go: `engine/skills.ts` (`SKILL_INFO.how`, "how to train"), `ui/HelpSheets.tsx`, log lines in the engine ("(Wazzapp)", "(Jobs app)"), storylet texts in `data/storylets.json`, health tips (`engine/health.ts`)
- Tests that call `groupActions('<app>', …)`

**An app is added, renamed or removed**
- `ActionCategory` type, `CATEGORIES` (icon, label, colour), the order on the phone (`ui/Phone.tsx`)
- `appSubtitle` in `App.tsx`, the panel switch in `ActionList.tsx`
- Every "(X app)" text: see the list above. Old names: "tab", "People", "Work", "Study", "Activities"

**An action is removed**
- Storylets that use it (`afterAction`, conditions), `engine/autopilot.ts` (the skip routine), `engine/health.ts` habits, goals, tests

**An item changes (price, lifespan, what tags it grants)**
- `engine/economy.ts` wear and tear, weekly costs (phone plan…)
- Requirement labels (`careers.ts` tag names, `hireBlocker`), storylets and talents that need the tag

**A new field on `GameState` or `Person`**
- Make it optional so old saves still load; add a migration in `src/saves.ts` if old saves need a value
- Heirs: `engine/legacy.ts` `continueAsHeir` (carry over or reset?)

**Starting conditions change (money, items, tags)**
- All three starts: `engine/newGame.ts`, `engine/childhood.ts` `finishChildhood`, `engine/legacy.ts` `continueAsHeir`
- Old saves (`saves.ts` load), and the intro text that describes what you have

**A requirement changes (e.g. pets now need a home)**
- The hint text on the card, help texts, and tests that relied on the old rule

## Pitfalls we've hit

- **`useEffect` must return nothing or a cleanup function.** Write `useEffect(() => { doThing(); }, [...])` with braces, never `useEffect(() => doThing(), ...)`. Newer browsers make `scrollIntoView()` return a Promise, and React then crashes with a black screen ("destroy is not a function").
- **Circular imports** make constants `undefined` at load time ("X is not iterable"). Small shared basics (like `ROOM_TAGS`, living with parents) live in leaf modules with no game imports (`engine/home.ts`).
- **Tests that need a homeless start** use `homeless(newGame(n))` from `engine/testing.ts`: most lives start at home with the parents.
- **The deploy runs the tests first** (GitHub Actions: `npm test`, then build). A failing *or slow* test blocks the release, and GitHub's machines are slower than ours. Keep heavy simulations (year skips) to a seed or two; `vite.config.ts` sets `testTimeout: 30000`. After merging, check the run: `gh run list -R Iejenn/LegacyGame -L 1`.
