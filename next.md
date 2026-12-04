# Next: more breadth and living off your own business

Status: most of this shipped in v0.14 (2026-12-04). Open items are unchecked.

Ian's wishes (2026-12-04): more hobbies, more careers, more businesses to start, and a deeper business system, so that in the end your own business can be enough to live off without a job.

## 1. Deeper businesses (the main goal)

Today a business is a single weekly number. Reputation goes up if you or a manager look after it. The best case is about $4,800/week for a restaurant you run yourself at 100 reputation.

- [x] **Business levels.** Each business can grow from small to large to a chain (e.g. food truck → restaurant → chain of 3). Each step costs money, raises revenue and costs, and needs a manager or your own leadership.
  - Show "Grow to …" with the price and the expected weekly profit after.
- [x] **Staff instead of one manager.** Hire 1–5 employees: more revenue, more costs. A good manager (paid more) keeps reputation higher.
  - Optional: employees with a name and a skill level, quitting when underpaid.
- [x] **Choices per business, once a week or month.** Price (cheap, normal, premium), marketing budget, quality vs cost. Each has a visible effect on reputation and profit.
  - Business events as storylets: a bad review, a big order, a health inspection, a competitor opening next door, an employee stealing.
- [x] **Living off it.**
  - A business counts as income for landlords, banks and dating. (Done in v0.13.2.)
  - A "weekly income" overview in the Money tab: job + businesses + rentals − bills. Show when passive income alone covers your weekly costs ("You could quit your job").
  - Achievement: "Financially free" (passive income > weekly costs for 3 months).
  - Retire: stop working, and the skip routine does hobbies and family instead of shifts.
- [x] **More than one rental.** Buy several flats or houses; each pays rent, needs repairs, and can have bad tenants.
- [ ] **Sell or pass on.** Businesses are already inherited; show the value on the death screen and let the heir sell.

## 2. More businesses to start

Today there are 8: dog walking, cleaning, taco truck, recording studio, security firm, restaurant, buy-to-let flat, rental house.

Ideas, each tied to a skill or talent so different lives lead to different businesses:
- [x] Coffee bar (cooking), bakery (cooking)
- [x] Barber or salon (hair certificate)
- [x] Bike repair shop (handiwork), car garage (handiwork + mechanic level)
- [x] Gym (fitness + trainer certificate)
- [x] IT consultancy or app studio (tech)
- [x] Photo studio (photography), art gallery (painting)
- [x] Music school (guitar, drums, singing)
- [x] Bar or nightclub (Social, people skill)
- [x] Online shop (content + tech)
- [x] Construction company (trades level + leadership)

## 3. More careers

Today there are 23 careers. Missing paths that fit the game:
- [x] Chef / kitchen (separate from the diner): line cook → head chef
- [x] Nurse / hospital (uses the nursing degree)
- [x] Software developer (separate from helpdesk IT)
- [x] Musician / band (talent → career)
- [ ] Pilot or train driver, postal worker, farmer, scientist, journalist (already: news), artist, game developer
- [ ] Each new career: 5–6 levels, a shift, skills per shift, and a branch to and from an existing career.

## 4. More hobbies (talents)

Today there are 8 talents: singing, writing, drums, painting, guitar, photography, content and acting.
- [x] Cooking as a hobby (dinner parties, a food blog, a cooking contest)
- [x] Gaming / esports (streaming, tournaments)
- [x] Chess (clubs, tournaments, prize money)
- [ ] Gardening (not yet) (vegetables save food money, garden shows)
- [x] DJ-ing (parties, club nights)
- [x] Dance (classes, competitions, music videos)
- [ ] Sports as a hobby: football, boxing, marathon running
- [ ] Each hobby: practice + 3–4 gigs, gear in the Shop, and a "Find a gig" group (already works generically).

## Process reminder

Feature branch → PR → Ian tests the deploy → merge only when Ian says yes. Add a changelog entry in `src/changelog.ts`.
