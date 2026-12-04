# Legacy — Game Design

> **Pitch:** BitLife's format, RimWorld's consequences.
> A text/menu-driven life sim where every system connects, every item matters, and death is part of the game.

---

## 1. Premise

- Short intro: you lost your job, your parents kicked you out. You're alone on the streets with **$25**.
- Goal: survive and build a life. You *will* die eventually — the question is what you leave behind.
- Fully sandbox: beg, commit crimes, find a job, build a career, rent, buy, build a house, find a partner (any gender), have kids, own pets.

## 2. Design pillars

1. **Everything connects.** Rent, job, debt, pets, partner all pull on the same money and time. A feature that doesn't connect to other systems is just a random popup — cut it.
2. **Everything has a function.** Every item, document or possession must **unlock** something, **change** something, or carry a **cost/risk**. If it does none of these, it doesn't go in the game.
3. **Readable cause and effect.** Outcomes must be traceable ("interview failed because you slept rough and hygiene was 20"). Players accept losing when they understand why.
4. **Time that feels right.** Hours/days when survival is tight; speed up to weeks/months once life is stable. Homeless should feel slow and hard.
5. **Death has a point.** The Legacy mechanic: when you die, continue as your child/heir, who inherits part of your house, money and reputation.
6. **Fair monetisation.** No BitLife-style paywalls on core features ("God Mode", bitizenship) or ad spam.

## 3. How we beat BitLife

| BitLife | Legacy |
|---|---|
| A year per tap, choices barely felt | Hour/day granularity when it matters, faster when stable |
| Items are mostly status symbols | Items grant tags that unlock jobs, travel, events |
| Outcomes feel like coin flips | Outcomes trace back to stats/needs |
| Choices are isolated | Choices stack and compete for money/time |
| Death = game over | Death = handover to heir (Legacy) |
| Heavy paywalls/ads | Fair model |

## 4. Architecture: code systems, not stories

- **No AI narrator running the game.** It can't be trusted with rules (forgets money, contradicts itself), costs money per turn, and is slow.
- AI is optional **flavour only**: rewriting event text for variety, or writing a life story at death. The game decides *what* happens; AI only phrases it.
- Core logic is a pure function: `tick(state, action) => newState`. Content lives in JSON data files.
- Seeded RNG so runs are reproducible (debugging, future leaderboards).
- Stack: React/TypeScript + Vite, single-player and client-side to start. Supabase only later for cloud saves/leaderboards (which would bring anti-cheat back into play — server-side logic at that point).

### Three layers

1. **Simulation core** — clock (hours/days), needs (hunger, sleep, health, hygiene, mood, money), skills/stats, reputation (street, police, work). Every action costs time and changes numbers.
2. **Storylets (content engine)** — small events as data with conditions + effects. E.g. *if homeless AND night AND mood < 30 → "A stranger offers you a bed…"*. Add hundreds without touching the engine.
3. **Generated people & places** — NPCs with random traits, moods and relationship scores. Partners, kids and pets are entities with needs that tie into yours.

## 5. Tags & capabilities (the "everything has a function" system)

Items don't run special code. They **grant tags and modifiers**; every other system checks for tags.

| Thing | Unlocks | Changes | Cost / risk |
|---|---|---|---|
| Bike | Bike courier job, jobs across town | Travel time −50% | Stolen without a lock |
| E-scooter | As bike + faster delivery tier | Travel −70%, less tiredness | Needs charging → needs housing with power |
| Driver's license | Driving jobs, buying a car | — | Costs money/lessons, can be revoked |
| Phone | Online job board, contacting NPCs | More job offers per search | Monthly bill |
| Address | Warehouse/retail jobs | — | Rent |
| Dog | Companion events | Mood up, safer sleeping rough | Food, vet, banned from some shelters |

Example item:

```json
{
  "id": "e_scooter",
  "price": 350,
  "grants": ["has_vehicle", "fast_vehicle"],
  "modifiers": { "travelTime": -0.7, "energyCostTravel": -0.3 },
  "upkeep": { "requiresTag": "has_power_outlet" },
  "risks": [{ "event": "vehicle_stolen", "chancePerDay": 0.02, "unless": "has_lock" }]
}
```

Rule: requirements check **tags, never specific items** (`"requires": { "tags": ["has_vehicle"] }`). A new item (e.g. moped) automatically works with every existing job, storylet and location.

This creates progression chains: rent a room → can charge a scooter → faster deliveries → more money → save for a license.

## 6. Careers (data-driven pool)

- Build the **career system once**; careers themselves are data entries in a pool.
- **Job search:** filter pool by player situation → weight → offer **3**.
  - No address / bad hygiene → cash-in-hand only (dishwasher, flyering, day labour).
  - Rent a room → warehouse, retail.
  - Diploma/skills → office jobs.
- Careers have levels (promotions), requirements, pay, skills gained, and `eventTags` linking to storylets (back injury, coworker offering stolen goods, strike).
- **Crime uses the same system:** pickpocket, dealer, burglar = careers with risk instead of fixed pay, police reputation instead of promotion.

Example career:

```json
{
  "id": "warehouse",
  "name": "Warehouse Worker",
  "requires": { "hasAddress": true, "hygiene": 40 },
  "levels": [
    { "title": "Picker", "payPerShift": 70, "hours": 8, "promoteAfter": 20 },
    { "title": "Forklift Driver", "payPerShift": 95, "requiresSkill": { "driving": 2 } },
    { "title": "Shift Lead", "payPerShift": 130, "requiresSkill": { "leadership": 3 } }
  ],
  "skillsGained": ["fitness", "discipline"],
  "eventTags": ["warehouse", "physical_work"]
}
```

Build order for careers:
1. Generic engine: requirements, shifts, promotions, firing, 3-pick job board.
2. 2–3 careers in depth that feel very different (dishwasher, warehouse, retail → store manager) to find engine gaps.
3. Then widen the pool — mostly JSON + a few storylets per job.

## 7. Replayability

- Fixed intro, but randomised traits, city, season, starting items.
- Multiple viable paths with real trade-offs (crime = fast money + risk; career = slow + stable).
- World events: recession, heatwave, police crackdown.
- Legacy inheritance across generations.

## 8. Roadmap

- **v0.1** — one city, survival loop (begging, odd jobs), shelter tiers (street → shelter → motel → rented room), needs, death.
- **v0.2** — career engine + 1 career path + 1 crime path, ~50 storylets.
- **v0.3** — relationships + a dog.
- **Later** — housing/building a house, kids, Legacy inheritance, more careers/items/storylets.

After v0.2 the engine should barely change — most work becomes content.

## 9. Decisions

- **Presentation: text and menus only.** No visual assets — keeps scope small and all effort goes into systems and content. (Decided 2026-12-01.)

- **Time & pacing: simulate day by day, pause on events (like FIFA career mode).** (Decided 2026-12-01.)
  - The engine always simulates **one day at a time**. The player chooses how far to go: **Next day**, **Next week** or **Next month**.
  - While skipping, a **routine** runs automatically (work your shifts, eat, sleep, pay rent).
  - The sim **pauses and asks for input** when something important happens: a choice event, a need dropping to critical, money running out, a job offer, a relationship moment.
  - Trade-off is the player's: playing day by day = full control; skipping = faster but you may miss opportunities and react later to problems.
  - Within a day, hour-based actions (beg, wash, buy) still exist for the survival phase.
- **Layout** (2026-12-01): header across the top; a full-height menu column on the left (You first, then Street, Home, Work, Crime, Care, Shop); right column = story feed, then skip buttons, then the selected tab.
- **UI: compact sticky header** (name, clock, cash, one row of needs) so the screen stays free for story and actions as the game grows. Inventory lives in its own tab, not the header.

- **Finding work: leads, not open applications.** (Decided 2026-12-01.) You can only apply where you have a lead. Supermarket notice board = 1 offer (free), newspaper = 2 ($2), job sites on a phone = 3. Each method once a day; leads last 3 days; one interview per lead.
- **Careers are lifetime ladders, top not guaranteed.** Promotion = time at level + performance + skills + outside requirements (certificates, license, degree) + a weekly opening chance that shrinks higher up. Current careers: warehouse (7 levels), diner (6), courier (5, needs a bike), retail (6), security (5, needs a license).

- **Random starts.** (Decided 2026-12-01.) Same intro, but every life rolls 1 background (laid off, ex-cook, former courier, dropout, gym rat, retail veteran) and 2 traits (strong back, smooth talker, quick learner, light sleeper, optimist/gloomy, bad lungs, frail, cousin in town, hidden stash, clumsy). Backgrounds give head starts toward specific careers; traits work through `trait_*` tags that systems check.
- **Choice events.** (Decided 2026-12-01.) Storylets can have 2–3 options; the game pauses until you answer. Options can be locked (shown with reason) or risky (success/fail roll). Choices hand out tags (`knows_dealer`, `thief`, `snitch`, `good_samaritan`, `friend_jamie`) that later open or close paths. These are also the natural pause points for the day/week/month skip.
- **Crime: several ladders, each with its own character.** (Petty, drugs and cyber built 2026-12-01.) Drugs are a secret path, opened only through a contact (`knows_dealer` from choice events); cyber needs a laptop and tech skill (honest route: the library). Rep per path unlocks rungs; heat (0–100) raises catch chance and cools 3/day; first offence with low heat can be a fine, otherwise jail (job lost, rent keeps running, record). Records block security hiring and retail/courier management. Same ladder engine as legal careers, but risk/heat instead of fixed pay, and getting caught → fines, a record, jail. Planned paths:
  - *Petty crime* — pickpocketing → shoplifting rings → burglary. Low skill to start, high catch rate.
  - *Drug trade* — runner → street dealer → supplier. Entry via the `knows_dealer` contact. Big money, violence and debt risk.
  - *Cybercrime* — scams → card fraud → hacking crew. Needs a phone/laptop and skill; low violence, long sentences when caught.
  - A criminal record closes some legal careers (security, retail management) — paths genuinely diverge.

- **Talents: freelance creative work.** (Built 2026-12-01.) Singing (free), guitar, drums, painting, writing, photography — each needs its own gear. Practise anytime (diminishing returns after 2 sessions a day; best mood boost in the game). Gigs unlock by skill + fame, have cooldowns (bars every 3 days, festivals monthly) and fame caps per gig type (busking = local fame only). Fame fades if you stop performing. Breakthrough choice events: talent scout, viral video, gallery owner. Balance: a perfect full-time singer plays bars after ~2 months, festivals after ~7–8 months, ~$35k year one.

- **Age, birthdays, dates.** (Built 2026-12-01.) Start aged 18–26 with a random birthday; the game starts Monday 1 March, year 1; dates shown as "Mon 3 Mar". Birthdays are a small log moment (friends/coworkers make it better). Next: age matters (health in old age, death).
- **Food variety.** (Built 2026-12-01.) Bins (free, food poisoning risk), soup kitchen (free, meal times), fast food ($6, health −1), groceries ($25 = 7 meals, cook at home, needs the room's kitchen; builds cooking), healthy bowl ($12), restaurant ($35, big mood), energy drink ($3, health −3). Routine cooks if it can, uses the soup kitchen when broke.

- **Education.** (Built 2026-12-01.) Study tab: night-school diploma ($300), coding bootcamp ($4k, needs laptop → IT career), culinary diploma ($3k), college degree ($16k, needs diploma). Pay up front or take a student loan (needs an address and no bad credit). Weekday evening classes; graduating grants the tag that opens jobs and top career levels. Loans are bills with an end; missing them adds late fees and `bad_credit`.
- **IT career.** BrightByte Solutions: helpdesk → CTO; needs the bootcamp certificate.
- **Homes and a car.** (Built 2026-12-01.) Room → apartment ($1,100/month, needs a job) → house ($55k cash, or 20% down + mortgage; foreclosure if you miss payments; property tax). Better homes rest better. Car ($3,500, needs a license): counts as a vehicle, weekly insurance (lapse = impounded), you can sleep in it.
- **Pets.** (Built 2026-12-01.) Dog (guards you sleeping rough, +30% begging, walks; shelters ban dogs), cat and guinea pig (need a home; mood). Weekly food bills; animal services take neglected pets; pets age and die.
- **Relationships.** (Built 2026-12-01.) People with closeness, age and role. Meet them at bars, on a dating app (phone), through coworkers or events (Jamie, Lena, Dennis). Hang out, ask out, commit, move in (needs an apartment/house; partner shares income), propose, try for a baby, break up/divorce (half your money). Neglect makes friends drift and partners leave. Babies come with an 18-year childcare bill; kids move out at 18.
- **Ageing, death, Legacy.** (Built 2026-12-01.) Health ceiling drops from 45. Old-age death ~2%/yr at 70, ~6% at 80, ~18% at 90. With children you continue as an heir: 70% of the money, the house, the car and belongings, 20% of the skills, new traits; siblings and the other parent stay as friends; young heirs take over at 18.
- **Routine (autopilot) rules** learned from simulation: work before breakfast, eat before the shift, never start a sleep that runs past the next shift, always allowed to go to bed at night. A settled worker auto-played to 60 misses zero shifts.

- **Cost of living.** (Built 2026-12-01, after a simulated warehouse worker retired with $1.5M.) Progressive income tax on wages (10/22/32%); cash work, gigs and crime untaxed. Weekly costs by home (room $25, apartment $80, house $120) plus phone plan ($20) and car upkeep ($30). Rent +3%/year, wages +2%/year. Lifestyle setting (Frugal 15% / Normal 50% / Comfortable 75% of pay *above essentials*, trading savings for mood). Medical bills more likely with age and poor health; insurance ($35/week) covers 90%; unpaid bills become medical debt. Things wear out (phone 3y, laptop 4y, bike 5y…), clothes wear out after ~8 months and hurt interviews and office work. Result at 65: stuck at entry level ≈ $40k in day-1 money; manager in a room ≈ $430k; manager with apartment, phone and car ≈ $260k.

- **World events.** (Built 2026-12-01.) About one every four months, lasting weeks: recession (fewer hires, lower pay, layoffs, markets −15%), boom, heatwave, cold snap (rough sleeping dangerous, shelters full), police crackdown, festival season, flu season. Shown in the header; systems read `worldMod()`.
- **Events.** 80 storylets. Conditions can check your partner/children/friends, your age, a child's age and the world event; `{partner}`/`{child}`/`{friend}`/`{pet}` are filled with real names; effects can change closeness. Choice events have cooldowns (default 30 days) and never appear when every option is locked.
- **Money tab.** (Built 2026-12-01.) Net worth; savings (~3%/yr, needs an address), index fund (~7%/yr average, swings), crypto (wild, can crash) — instant deposits/withdrawals; house value tracked and sellable. Heirs inherit 70% of accounts. While skipping, the routine dips into savings when cash runs short.
- **Businesses.** (Built 2026-12-01.) Dog-walking ($500), cleaning ($2.5k), taco truck ($8k), recording studio ($25k), security firm ($40k), restaurant ($120k), each with requirements. Weekly profit from reputation × economy × luck; work there 2+ days a week or hire a manager; neglect loses money; bankruptcy if you can't cover a loss. At 3 days/week: taco truck ~$30k/yr, studio ~$60k/yr, restaurant ~$240k/yr. Passed on to heirs.
- **Debt.** Missing payments on a debt adds payments to the end (linear) instead of compounding fees.
- **Playtest round 1 (v0.8, 2026-12-02).** An outside player found the honest start too steep, the mid-game a treadmill and luck worth more than work. Simulated with an honest-player bot (40 lives, 150 days): before, 17/40 never got a room (autopilot spent savings on motels) and 6/40 starved, often right after getting a job (rent took everything, first pay a week away). After: every bot gets a room (median ~day 5) and a job, 0 deaths, ~$100/week saved on Normal lifestyle. Changes: room $110/week + $110 deposit; entry pay +$7–10 and first promotion ≥ +25%; $60 pay advance when hired broke; day labour $70; pickpocket $0–20 with 15% catch; small lottery/found-cash/tax events; wallet return usually rewarded. Death is never silent: health warnings at 50 and 30 with the cause, skips stop below 40, no shifts when too weak, hunger hurts 1/h asleep instead of 3, dumpster poisoning can't kill. Rules up front: interview odds with tips, landlord hygiene, shelter odds, class/shift clashes. Job switching without quitting. How to play guide (auto-opens on the first life), version + changelog (`src/changelog.ts`), desktop layout with the log as a side column.
- **Playtest round 2 (v0.9, 2026-12-04).** The real trap was rent due a day before the first paycheck (evicted, deposit lost). Weekly rent now always falls on a payday midnight (Sat 00:00, wages processed first), first due 7–13 days after moving in; "Pay rent now" for catching up. Payday log shows what's left after this week's rent and bills. Promotions: +15% opening chance per qualifying Friday review missed, odds shown. Autopilot buys groceries before fast food (~$3.60 vs $6 a meal) and does day labour when unemployed. Alarm clock caps any sleep. Room deposit $150 (bot median room day 6, was 3–5). Non-choice storylets default to a 14-day cooldown. `needsAbove` is inclusive. Goals (`goals.ts`): the next 3 suggested steps with cost and unlock; 13 milestones per life (counters `ms_*`), listed on the death screen; You tab shows what an heir would inherit today. Bot (40 lives, 150 days): 0 deaths, 0 evictions, ~$108/week saved, fast food 268 meals vs 9,766 home-cooked.
- **Variety (v0.10, 2026-12-04).** Names: 60 first × 60 last (`family.ts`). Starting family: 1–2 parents (closeness 5–45; you were kicked out), 0–2 siblings (2–4 with Big family), 50% a grandparent (warm). Foster kids have no parents. Family never drifts away (−1/week after 30 days apart); parents/grandparents die with age, close ones (40+) may leave $500–$12,000. Interactions: call (free), ask for money (50+, every 60 days), stay a while (60+, 14 couch nights), job tip (45+, any friend/family whose occupation is a career → referral lead, +20% interview), borrow $300 (60+, 10 weekly payments). References: quit with perf 70+ after 60 days → +10% interviews for a year; fired → −10% for 180 days; a record → −10% unless you did the reentry program. Roommate halves apartment rent; stepchild (25% of partners 24+) arrives on move-in; adoption $2,500; divorce/partner leaving: each child at home 50% goes with the ex → $60/week child support. Heirs keep one parent trait 60% of the time. Careers 6 → 20 (care, trades, trucking, office, teaching, police, mechanic, salon, gym, bank, real estate, news, fire, hotel) with branches between ladders. Crime: cars path (chop shop), boss rungs, loan shark (Sal), laundering, 60-day probation with weekly check-ins (routine does them), reentry program. Big city: pay ×1.3, +$60/week. Conditions gained `employed`, `minCounter`, `daysSince`; effects `markDay`, `addChild`. Storylets 86 → 203; non-choice default cooldown 14 days; choice events at most one per 6 days (counter `last_choice_day`), measured ~2.6 a month while skipping. Bot: 0 deaths/evictions in 40 lives × 200 days. Career pacing: promotion day-gates scaled so the whole ladder takes ~8,000 days (≈22 years) at best; review pity +5% per wait, capped at 3× base. Simulated perfect worker from 20 with all certificates and no layoffs reaches the top at 42–44 (before: 24–28).
- **Depth (v0.11, 2026-12-04).** Parenting (`people.ts` parenting interactions → `Person.upbringing`): reading/sport/music/warmth points become heir skill xp (×10–15) and traits at 40+ (quick learner, strong back; optimist when loved; gloomy if closeness <25); closeness <10 → the child refuses to inherit. Dynasty (`dynasty.ts`): `lineage` of LifeRecords carried to heirs, dynasty score = Σ(net worth/1000 + 25×milestones + 50); family reputation from the last life (infamous: record + 30 rep → knows_dealer, −5% interviews; respected: $50k+ or 8 milestones → +5%). Hall of Fame + 15 achievements in localStorage (`metaStore.ts`), challenge starts (`meta.ts`). Health (`health.ts`): habits 0–100 from actions, −3/week fade; weeks above a threshold become conditions (lungs 5y, liver 3y, overweight 2y: −15/−15/−10 max health; fit 16 weeks: +10); burnout after 3 weeks of 6+ shifts (−2 performance per shift) cured by a $300 week off (booked leave, no no-shows); injuries give 10 days sick leave. Neighbourhoods from housing (Eastside/Midtown/Parkside $1,700); Parkside/house kids +1 reading a week. Rentals as businesses ($45k flat, $130k house). Majors replace generic degree gates for nurse/teacher/loan officer; law career; scholarship halves college for Discipline 4+. Personalities on every person; rival role cuts promotion odds ×0.7 while you share a workplace. Eras (`era.ts`): automation per career from 2035–2048 (fewer leads, rare automation layoffs with $1,000 severance). Calendar years/months; conditions `months`, `monthDays`, `minYear`, `partnerIs`. Weekly history (≤400 points) for the life chart. Storylets 244. Bot: 0 deaths/evictions in 30 × 200 days; year-skips ~0.4 s each.
- **Breadth (v0.12, 2026-12-04).** Weak spots vs BitLife addressed. Childhood (`childhood.ts`): an overlay on the future adult state; one tap per year with a focus (skill xp) and an age-gated moment (11 moments); 6+ study years → diploma, trouble 20%/year → record; ends at `startAge` (18 for heirs). Heirs under 18 offer "play childhood" or skip; new lives can start "from birth". Name/gender choice; Looks 20–90 (dating +/-, interviews ±5%), heirs inherit looks ±15. Careers 23: sports (minSkills fitness 5, maxAge 27) and politics. Talents 8: content (phone) and acting. Activities (`activities.ts`): roulette/blackjack (21+, evenings, gambling counter), lottery 1/day (1:50 $20, 1:200k $250k), three trips (booked leave, 90-day cooldown), doctor ($80, insured $8), therapy (12 sessions lift Gloomy), cosmetic surgery (looks +15, 8% botched). Luxury items with events. Life title "remembered as" + share (Web Share API, clipboard fallback). Jail: workout, crew, night escape (25%+ stealth; fail +180 days). Backups: JSON download/import in `saves.ts`. Storylets 273. Hire rules gained `minSkills`, `maxAge`. Start money $25 → $250 (Ian: $25 felt like nothing); the honest bot now rents a room on day 1–2, so the street phase is mostly for the Rags to riches challenge ($0). From-birth lives leave home with their childhood savings ($15/year pocket money from 6, plus the weekend job); skipping the childhood gives $250.

## 10. Open questions

- Setting: real-world currency/city (US $ / Dutch €) or fictional?
- Platform: web first, mobile wrapper later?
