# Legacy

Text-based sandbox life sim: start on the streets with $25 and build a life.

See [design.md](design.md) for the full game design.

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # engine tests
npm run build   # production build into dist/
```

## Structure

- `src/engine/` — game rules. `tick(state, actionId)` is the pure core; no React here.
  Systems: needs, housing, purchases, food, careers, education, talents, crime, people, pets, age, legacy, autopilot (skip).
- `src/data/` — content as JSON (careers, items, storylets, talents, crimes, education, traits, backgrounds). Add content here, not in code.
- `src/ui/` — text interface components.
