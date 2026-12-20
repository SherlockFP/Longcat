# Long Cat Out! — Independent design and technical review

## Executive verdict

**The game has a strong puzzle foundation, a genuinely charming cast, and far too many competing reasons to play.**

The most promising version of this game is one where players solve clever spatial puzzles, discover satisfying carrier chains, and watch a little neighborhood of cats grow because of their decisions.

The current implementation spends too much effort distributing rewards across separate systems. Its strongest emotional content, the resident stories and Cat Street, sits behind weaker progression systems.

| Area | Score | Assessment |
|---|---:|---|
| Core mechanic | 8/10 | Immediately understandable, excellent potential for satisfying chains |
| Puzzle depth | 6/10 | Sophisticated generator, surprisingly predictable winning strategy |
| First session | 6/10 | Attractive opening, broken transition into meaningful progression |
| Cat Street | 4/10 | Excellent premise, buried behind dozens of levels |
| Story and characters | 6/10 | Good writing in places, weak connection to campaign progression |
| Daily retention | 5/10 | Plenty of incentives, insufficiently distinctive daily experience |
| Long-term progression | 5/10 | Lots of content, increasingly repetitive motivation |
| Performance architecture | 7/10 | Thoughtful rendering optimizations, avoidable loading and main-thread work |

**My recommendation is to freeze new reward systems, fix the progression and recovery bugs, and spend the next development cycle on authored puzzle experiences and Cat Street.**

### Review methodology

I inspected the design documents, current board generation and solver, campaign progression, economy, UI, rendering, persistence and PWA implementation.

I also ran `scripts/check-campaign.mjs --report` and `scripts/check-memories.mjs`, extended the campaign policy analysis across the first 100 boards, evaluated the complete Daily selection cycle, and built five temporary puzzle prototypes against the existing solver.

The retention rankings below are design judgments. The repository has no production cohort data establishing actual D1, D7 or D30 retention. Phone performance findings are code and layout analysis, with physical-device profiling still required.

---

# 1. The 10 biggest problems

Ranked by expected combined impact on retention and fun.

| Rank | Problem | D1 | D7 | D30 |
|---:|---|:---:|:---:|:---:|
| 1 | Cat Street arrives absurdly late | Critical | Critical | High |
| 2 | The puzzle strategy becomes predictable | High | Critical | Critical |
| 3 | The first meaningful café invitation can disappear | Critical | High | Medium |
| 4 | Daily puzzles are inappropriate for new players | Critical | Critical | High |
| 5 | Too many overlapping progression systems | High | Critical | Critical |
| 6 | Hints, continues and Undo can betray the player | High | High | High |
| 7 | The weekly streak shield is broken | Medium | Critical | High |
| 8 | Difficulty tuning is undermined by the economy | High | High | High |
| 9 | Bosses and long-term story lack meaningful consequences | Medium | High | Critical |
| 10 | Low-end phones pay unnecessary startup and UI costs | High | High | Medium |

## 1. Cat Street arrives absurdly late

**The owner's intended main town is effectively endgame content.**

The game already introduces Crumb, the Bakery and shop adoption orders during the opening campaign. Players cannot meaningfully build those shops until they finish the entire café.

I calculated the actual progression using current task prices and campaign star payouts.

| Milestone | Cumulative stars required | Earliest campaign clear |
|---|---:|---:|
| Complete Counter | 8 | L8 |
| Complete Sunny Window | 19 | L16 |
| Complete all five café rooms | 67 | L57 |
| Complete the first Bakery | 85 | L72 |

These estimates assume every available star goes directly into progression.

A player completing five levels a day could spend nearly two weeks waiting to build the first shop they met on day one.

Even after unlocking it, Cat Street displays a previous building, current construction and next silhouette. The first five of eight construction tasks are shared across shops. Later progression includes numbered duplicate houses and recolored festival facades.

**Evidence**

- `src/main.js:574–577,1444–1447` — Street access requires `cafe.partyOpen()`.
- `src/game/cafe.js:19–38` — that requires every café task.
- `data/cafe.json:12–545` — 30 construction tasks costing 67 stars.
- `data/street.js:5–14,53–55,103–120` — common tasks, prices and remix structure.
- `src/ui/ui.js:307–334` — three-building street composition.
- `src/ui/hub.js:39–49` — returning home selects the level map.

**Impact:** The game postpones its best opportunity to establish emotional ownership.

## 2. The puzzle strategy becomes predictable

The generator is substantially more sophisticated than the experience it produces.

I extended the repository's exhaustive policy test across the current campaign.

| Measurement | Result |
|---|---:|
| First 40 levels guaranteed won by the tested greedy policy | **35/40** |
| First 100 levels guaranteed won by that policy | **87/100** |
| Recently retuned R25 boards guaranteed won | **26/26** |
| R25 boards with a losing opening move | **0/26** |

The policy prioritizes immediate boarding, then cats whose carriers arrive soonest, while rejecting immediate overflow. It makes no deeper strategic search.

The standard policy knows the entire queue and hidden colors. I also tested the first 40 levels with carrier-distance information limited to the visible three carriers. The result remained **35/40**.

That's a serious depth problem. Players can master the dominant heuristic quickly. More cats, more folds and more obstacles then increase scanning work without necessarily increasing reasoning.

The latest campaign test explicitly requires every changed board to be completely beatable by that heuristic.

**Evidence**

- `src/core/search.js:244–260` — greedy move cost.
- `scripts/check-campaign.mjs:11–41,75–79` — policy evaluation and mandatory greedy success.
- `src/core/generate.js:891–913` — candidate scoring.
- `src/core/curated.js:301–363` — recent authored boards.

**Impact:** Experienced players run out of new things to learn.

## 3. The first meaningful café invitation can disappear

There is a concrete conflict in the first-session reward flow.

On a normal fresh-save progression:

1. L3 is cleared and the player reaches L4.
2. The café becomes available.
3. The game identifies the first affordable construction and consumes `buildNudge`.
4. The ordinary adoption reward supplies `quickAdopt`.
5. The win UI suppresses the Build action whenever an adoption reward exists.

The game can therefore record its one-time Build invitation as spent without displaying it.

The existing QA check starts at L6 with a synthetic save, which does not reproduce the normal sequence of prior adoptions.

There is another problem. The Build handler calls `startHome()`, which selects the level map. It never explicitly selects room mode.

**Evidence**

- `src/main.js:905–920,930` — eligibility and consumption of the invitation.
- `src/ui/orders.js:206–223` — ordinary clears populate `quickAdopt`.
- `src/ui/ui.js:535–551` — `!info.adopt` is required for Build.
- `src/main.js:1345–1349` and `src/ui/hub.js:39–49` — map selection.
- `scripts/qa-fast.mjs:590–597` — synthetic L6 test.

**Impact:** A player can complete the tutorial without discovering why the stars matter.

## 4. The Daily puzzle is inappropriate for new players

The Daily selects three candidates from **L100–499**, retaining the candidate with the most chains, traps and late decisions.

It ignores the player's campaign progress.

I evaluated the complete 400-day selection cycle.

| Daily characteristic | Days |
|---|---:|
| Contains a spring, swivel, lock, gate or twin | 271/400 |
| Contains at least three distinct mechanic markers, including folds | 176/400 |
| Uses a boss board | 38/400 |
| Unique level numbers across the cycle | 201 |

A player who has just learned the basic bench can encounter content normally introduced after L100.

Some mechanics receive introductory cards, but the Daily skips the usual campaign teaching flow. Retries are free, which helps. The underlying difficulty mismatch remains.

**Evidence**

- `src/main.js:114–129` — selection algorithm.
- `src/main.js:662–708,730–734` — special-board teaching behavior.
- `src/core/generate.js:66–73` — intended mechanic ramp.
- `src/ui/content.js:77–102` — first-seen mechanic cards.

**Impact:** The feature intended to create a daily habit can become the most intimidating activity in the game.

## 5. Too many overlapping progression systems

The accumulated feature count is excessive for a portrait-phone puzzle game.

The player can currently progress through:

- Campaign stars and performance paws.
- Level times, medals, Cat IQ and Record Run.
- Purr Streak and Daily streak.
- Daily quests and login calendar.
- Resident jobs, requests, affection, treats and outfits.
- Tip jar and timed baskets.
- Milestone chests and boss chests.
- Adoption sets, postcards and café Memories.
- Cat Show, Café Rush, pop-up events and archived events.
- Café rooms, renovations, rooftop parties and Cat Street.
- Shop cosmetics and collectible accessories.

Several systems reward the same action. The code then needs priority sorting, badge budgets, display suppression and separate claim flows to make the result manageable.

The clearest example is resident jobs and resident requests. Both track substantially the same gameplay events.

**Evidence**

- `src/main.js:226–238,428–494` — overlapping progress updates and hub prioritization.
- `src/game/live.js:274–297` — seven competing goal categories.
- `src/game/r10.js:1–13` — jobs, records, postcards and pop-ups.
- `src/game/basket.js:1–19` — another independent reward schedule.
- `src/game/iq.js:1–13` — additional progression and competition.

**Impact:** Every new reward makes the previous rewards less important.

## 6. Hints, continues and Undo can betray the player

I reproduced three significant problems.

### A. A paid Hint can recommend immediate failure

When no safe move exists, `hint()` ultimately returns the first free cat.

On the current five-seat L8, tap cat IDs:

`2 → 3 → 4 → 9 → 7`

The solver's Hint returns cat `1`. Tapping it immediately overflows the bench.

The payment code only checks whether the returned ID is null.

**Evidence:** `src/core/solver.js:191–208`, `src/main.js:1896–1911`.

### B. Buying an extra seat can immediately lose again

On L8, tap:

`2 → 3 → 5 → 9 → 7 → 10 → 4`

The last move leaves two cats waiting for seats. Purchasing one seat accommodates the first cat and immediately fails on the second.

The game has already deducted the coins and increased the next seat price.

**Evidence:** `src/core/rules.js:257–263,382–392`, `src/game/game.js:383–399`, `src/main.js:1838–1851`.

### C. Undo suppresses legitimate quest progress

`S.undid` is a persistent flag for the remainder of the attempt. Once set, subsequent cat and carrier progress stops counting, including genuinely new moves.

**Evidence:** `src/main.js:659,751–754,1796–1798,1870–1876,2097`.

**Impact:** These are trust-breaking bugs. Fix them before expanding monetization.

## 7. The weekly streak shield is broken

This is a particularly damaging retention bug.

The game promises to protect one missed day each week. On a qualifying Daily win, it:

1. Records the shield as used.
2. Recalculates the existing streak.
3. Finds that the shield is no longer available.
4. Resets the streak to one.

I reproduced the calculation with a six-day streak and a single missed day.

| Expected | Actual |
|---|---|
| Seven-day streak | One-day streak |
| Day-seven Scoop and Undo | Neither booster |

The coin reward is calculated earlier, so the player can receive the higher coin payout while losing the streak and corresponding boosters.

**Evidence**

- `src/main.js:131–138` — shield eligibility.
- `src/main.js:858,874–882` — incorrect mutation order.
- `src/game/live.js:161–167` — streak rewards.
- `src/i18n-live.js:25` — promise made to players.

**Impact:** The game punishes precisely the player who returned after missing a day.

## 8. Difficulty tuning is undermined by the economy

The generator carefully tunes the bench. Several independent systems then change its capacity.

- Purr Streak grants a seat.
- Residents grant seats.
- The shop grants cushions.
- Continues add seats.

I measured the effect using the repository's random policy among currently fitting moves.

| Level | Base bench | +1 seat | +2 seats |
|---|---:|---:|---:|
| L9 | 84% | 91% | 100% |
| L15 | 49% | 49% | 83% |
| L20 | 31% | 47% | 60% |
| L40 | 32% | 60% | 72% |

These are simulated win probabilities.

Even the tutorial is affected. Three first-try wins grant a sixth seat on L4, while its teaching message explicitly says four of five seats are occupied.

The lives system also creates a perverse incentive. Players who avoid welcoming their first resident avoid the campaign life gate.

**Evidence**

- `src/main.js:201,664–695,1290`
- `src/game/econ.js:56–65`
- `src/i18n.js:181–182`
- `src/core/generate.js:119–122,167`
- `src/game/r11-fun.js:347–349`

**Impact:** The hardest puzzles become easier for successful, established players, while struggling players experience the harsher version.

## 9. Bosses and long-term story lack meaningful consequences

Bosses have portraits, HP, taunts, reactions, defeat animations and chests. Their actual puzzle identity is weak.

The boss's signature rule is selected from the board's existing features. Its HP reflects delivery progress. Defeating it does not fundamentally change the neighborhood or relationship with that character.

Similarly, adoption orders rotate shopkeepers on a schedule and select their reasons and cat names by hash.

The strongest writing is already elsewhere. The twelve café Memories have recognizable situations, visual themes, personal stakes and payoffs. Their final story even calls back to the first.

That material should be central to the campaign.

**Evidence**

- `src/game/boss.js:33–69` — boss identity and presentational rule selection.
- `src/game/orders.js:25–38,55–77` — procedural order and adoption structure.
- `src/ui/memories.js:29–70` — authored story scenes.
- `src/game/memories.js:10–47,67–84` — twelve playable story puzzles.
- `data/content.js:1–30` — recurring themed packs.

**Impact:** Players accumulate rewards without developing much curiosity about what happens next.

## 10. Low-end phones pay unnecessary startup and UI costs

The existing rendering optimization work is good. In particular, the baked layers, partial redraws and idle frame gating deserve to stay.

There are still several avoidable costs.

| Hot spot | Evidence | Problem |
|---|---|---|
| Blocking image load | `src/game/assets.js:7–18,37–62`, `src/main.js:2131–2144` | 84 images totaling approximately 1.45 MB must finish loading before the first board |
| Full PWA precache | `vite.config.js:25–38` | Every build precaches essentially everything. `public/` alone contains 466 files totaling 16.1 MB |
| Repeated layout measurement | `src/ui/iq.js:90–108,149–162` | The clock updates and measures DOM geometry every 100 ms |
| Synchronous save writes | `src/kit/analytics.js:6–10`, `src/kit/save.js:286–300` | Analytics events immediately serialize and write the entire save |
| Repeated HUD work | `src/main.js:2145–2193`, `src/ui/ui.js:487–515` | HUD polling and DOM updates four times per second |
| Small board cells | `src/game/game.js:134–176` | Large boards fall below the design's readability target |

I evaluated the layout calculation with the current room artwork enabled and zero safe-area insets.

| Portrait viewport | L15 | L20 | L40 |
|---|---:|---:|---:|
| 375 × 667 | 35 px | 30 px | 30 px |
| 360 × 640 | 32 px | 27 px | 27 px |
| 375 × 812 | 45 px | 40 px | 36 px |

`DESIGN-V2.md:18` specifies a minimum of 40 CSS pixels at 375-wide.

Also, **Canvas2D is currently the default renderer**. PixiJS is an optional renderer for selected layers, as established in `src/game/perf.js:16–17,39–48,174–194`.

I would retain that fallback and benchmark both paths before making any renderer-default decision.

---

# 2. The eight highest-impact improvements

## 1. Make Cat Street the home screen from L4

**Impact — D1, D7, D30**

The street should be the game's identity.

Give the player a tiny unfinished neighborhood with the café in the center, a bakery under construction and a mysterious locked shop nearby.

### Proposed progression

| Level | Meaningful event |
|---|---|
| L1–3 | Rescue the first cats |
| L4 | Arrive on Cat Street and welcome Mochi |
| L5 | Repair the Bakery entrance |
| L7 | Crumb opens for business |
| L10 | Mini-boss threatens the grand opening |
| L11 | Library becomes available |
| L15 | First neighborhood celebration |
| L20 | Defeat the district boss and reveal another street |

Keep café interiors as explorable buildings. Put the level map behind a secondary button.

Allow players to revisit every completed shop, see adopted cats and choose cosmetic details that remain visible.

**Implementation**

- `src/main.js` — change `startHome()`, `streetInfo()` and `streetbuild()`.
- `src/ui/hub.js` — replace map-first navigation with Street-first navigation.
- `src/ui/ui.js` — replace `streetHtml()` with a persistent, scrollable neighborhood.
- `src/game/street.js`, `data/street.js` — introduce early milestone-based construction and reduce opening costs.
- `src/kit/save.js` — migrate existing buildings and preserve purchases.

Use the existing façade, keeper, resident and decoration assets for the first version.

## 2. Create a campaign of authored puzzle ideas

**Impact — D7, D30, fun**

Give each ten-level chapter an identifiable subject.

Example Bakery chapter:

| Level | Puzzle idea |
|---|---|
| 1 | Immediate boarding |
| 2 | First automatic bench chain |
| 3 | Family pairs |
| 4 | Choosing which color waits |
| 5 | Deliberate triple chain |
| 6 | Two competing routes |
| 7 | A folded delivery route |
| 8 | A sleeping dog blocking the obvious solution |
| 9 | A tempting pair that must wait |
| 10 | A Bakery boss combining the chapter's lessons |

Use generated boards between authored moments.

My initial target would be **three authored puzzles per ten levels**, including the chapter climax.

Add new generator evaluation criteria:

- Does the obvious carrier-first strategy sometimes fail?
- Can the player infer the better move from visible information?
- Does an alternative opening lead to a meaningfully different solution?
- Does the special mechanic actually change which move is best?
- Is the last third of the board still interesting?

**Implementation**

- `src/core/curated.js` — add revisioned authored chapters.
- `src/core/search.js` — expose policy comparisons and decision-depth metrics.
- `src/core/generate.js` — score candidates against chapter-specific targets.
- `scripts/check-campaign.mjs` — remove universal greedy success as a requirement for challenge boards.
- `data/deals.js` — precompute selected deals offline.

Preserve existing shared-board revisions.

## 3. Turn the Daily into a distinctive daily ritual

**Impact — D1, D7, D30**

Give players one memorable puzzle each day, presented as a small incident on Cat Street.

Examples:

- Monday — Crumb's missing breakfast.
- Tuesday — The library's sleeping visitor.
- Wednesday — A runaway yarn delivery.
- Thursday — A difficult two-cushion challenge.
- Friday — A spectacular chain puzzle.
- Weekend — A two-stage neighborhood rescue.

Offer two difficulty versions when needed.

- **Daily Rescue** uses mechanics already introduced to the player.
- **Expert Rescue** offers the tougher shared challenge.

Both complete the day's streak. Expert completion earns a cosmetic distinction.

A week's rescues should create something visible in town, such as a flower stall, lantern festival or completed mural.

**Implementation**

- `src/main.js` — replace `dailyLevel()` with a versioned daily-board lookup.
- `data/daily.js` — add a 28-day authored schedule with beginner and expert variants.
- `src/game/live.js` — centralize streak calculation and reward settlement.
- `src/ui/live.js` — show the incident, objective and town reward.
- `src/core/solver.js` — validate both difficulty versions.

## 4. Fix recovery and make failure educational

**Impact — D1, D7**

The existing `winnableBack()` functionality is excellent. Make it the centerpiece of failure recovery.

When the bench overflows:

1. Highlight the move that made the puzzle unwinnable.
2. Briefly show which carrier the parked cat needed.
3. Offer **Rewind to here**.
4. Offer Retry.
5. Keep paid assistance behind an optional secondary action.

A purchased Hint must lead to a verified winning continuation. When none exists, offer a rewind without consuming the Hint.

**Implementation**

- `src/core/solver.js` — distinguish proven win, proven loss and search-budget exhaustion.
- `src/core/r11-fun.js` — reuse `winnableBack()` for stuck positions.
- `src/core/rules.js` — simulate seat additions before committing them.
- `src/main.js` — charge only after verifying recovery and replace `S.undid` with per-attempt credited cat and carrier IDs.
- `scripts/check-core.mjs` — add the reproduced L8 sequences.
- `scripts/check-econ.mjs` — add shield, payment and quest-credit regression tests.

Remove the life gate during the first two chapters. Never attach it to welcoming a resident.

## 5. Replace overlapping meta systems with one coherent progression loop

**Impact — D7, D30**

The player should understand the entire game through three questions:

- Which puzzle am I solving?
- Who am I helping?
- What changes in my town when I win?

The primary loop should be:

**Solve → Deliver cats → Earn stars → Improve a shop → Meet a character → Unlock a story puzzle**

Keep three meaningful resources:

| Resource | Purpose |
|---|---|
| Stars | Permanent neighborhood construction |
| Coins | Optional assistance and cosmetic choices |
| Affection | Character stories, expressions and personal items |

Automatic rewards should be credited immediately. Require a claim action only when the player is making a choice or opening something genuinely special.

**Implementation**

- `src/game/econ.js`, `src/game/live.js`, `src/game/r10.js` — unify daily task progress.
- `src/main.js` — replace competing goal and reward calculations with one progression result.
- `src/ui/ui.js`, `src/ui/live.js` — show one next objective.
- `src/kit/save.js` — migrate outstanding balances and rewards.

## 6. Turn Memories into the campaign's story engine

**Impact — D7, D30, presentation**

The existing Memories system is the best foundation for differentiation.

Build recurring character arcs across several chapters.

### Example — Crumb and Bun

**Chapter 1:** Crumb wants to reopen the bakery but keeps burning the bread.

**Chapter 2:** A kitten secretly leaves perfect pastries outside the door.

**Chapter 3:** The player discovers Bun practicing at night.

**Chapter 4:** Bun becomes the apprentice. The Bakery permanently gains a little flour-covered kitten in the window.

Each stage gets a short scene, a themed board and a persistent environmental change.

Give bosses a role in these arcs. A defeated boss might become a grumpy regular customer, start helping with deliveries or unlock a difficult optional rematch.

**Implementation**

- `src/game/memories.js` — support story prerequisites and persistent outcomes.
- `src/ui/memories.js` — reuse the existing setup/payoff structure.
- `data/orders.js`, `data/street.js`, `data/boss.js` — connect characters across systems.
- `src/game/orders.js` — replace hashed dialogue at major milestones with authored scenes.
- `src/ui/talk.js` — add dialogue reflecting past events.

The existing twelve Memories all passed their solvability and gold-objective tests. Expand this system first.

## 7. Simplify presentation and protect board readability

**Impact — D1, fun**

Keep the warm room artwork, expressive faces, patterned cats and satisfying carrier animations.

Reduce everything competing with them.

### Gameplay

- Remove the permanent campaign stopwatch.
- Keep the selected carrier visually dominant.
- Always make the next two carriers readable.
- Show pair seat costs whenever a pair could create pressure.
- Make the hold preview consistently discoverable.
- Reserve badges and chatter for moments when they explain something useful.

### Win screen

Display:

- The rescued character or best chain.
- Stars and coins earned.
- One visible neighborhood improvement or story milestone.
- One primary action.

Move timing medals, statistics and sharing tools into optional views.

### Phone layout

Target 36 CSS pixels as a practical absolute floor for normal gameplay, with 40 preferred. Redesign the largest boss boards into two connected phases where necessary.

**Implementation**

- `src/game/game.js` — revise `layout()`, preview and hit-testing rules.
- `src/ui/iq.js` — disable automatic campaign clock insertion.
- `src/ui/ui.js` — consolidate win-card composition.
- `src/ui/notice.js` — prioritize gameplay information.
- `src/ui/r7.css`, `src/ui/r19-ui.css`, `src/ui/r24-ui.css` — consolidate overlapping presentation rules.
- `scripts/qa-fast.mjs` — test 360×640, 375×667 and 390×844 in English and Turkish.

## 8. Establish a genuine low-end performance budget

**Impact — D1, D7**

Prioritize a midrange-to-low-end Android device throughout development.

| Metric | Proposed target |
|---|---:|
| First playable board, cold 4G | Under 3 seconds |
| First playable board, warm cache | Under 1 second |
| Tap to visible response | Under 50 ms |
| Active gameplay p95 frame time | Under 33 ms on low-end hardware |
| Idle gameplay | 15–30 FPS |
| Covered gameplay | No unnecessary rendering |
| Synchronous storage writes during ordinary taps | Zero |

**Implementation**

1. `src/game/assets.js` — split assets into first-board, gameplay and town bundles. Load the first playable set immediately.
2. `vite.config.js` — precache the essential shell and progressively cache remaining content for offline use.
3. `src/kit/analytics.js` — use deferred writes for ordinary counters.
4. `src/kit/save.js` — preserve immediate commits for purchases, wins and important progression.
5. `src/ui/iq.js` — eliminate repeated layout measurement.
6. `src/main.js` — update the HUD on state changes and reserve timers for actual countdowns.
7. `src/game/perf.js` — add adaptive resolution and effects based on sustained frame time.
8. `src/core/generate.js` — continue offline deal selection and move expensive uncached generation into a worker.

Keep Canvas2D available even if PixiJS wins on higher-end devices.

---

# 3. Five original, solver-proven puzzle mechanics

The existing solver has an important architectural advantage.

It can represent board state through remaining cat units, bench color counts and derived obstacle state. This makes deterministic interactions particularly attractive.

**Evidence:** `src/core/search.js:1–5,24–86,222–241`.

I designed and tested the following five puzzle concepts as temporary boards using the current `validateBoard()`, `solve()` and `replay()` functions. All five passed without modifying the solver.

They introduce new puzzle behaviors through combinations of existing primitives, keeping implementation risk low.

| Rank | Mechanic | Prototype | Peak bench | Solver result |
|---:|---|---|---:|---|
| 1 | The Double Thaw | 6×5, six cats | 2/2 | Solved |
| 2 | The Split Ticket | 5×5, six cats | 1/2 | Solved |
| 3 | The Domino Departure | 6×6, nine cats | 3/4 | Solved |
| 4 | The Double Page | 6×6, nine cats | 2/2 | Solved |
| 5 | The Family Hurdle | 6×7, nine cats | 1/2 | Solved |

## 1. The Double Thaw

**Two cats are the key to two different locks.**

Place a pair of blue twins between two frozen orange cats. Both twins touch both frozen cats.

Sending the twins:

- Consumes two bench seats.
- Produces two thaw reactions on each frozen cat.
- Releases both orange cats simultaneously.
- Allows the orange carrier to depart and the twins to board.

A tempting single blue cat can ruin the plan by taking one of the two required seats.

**Player discovery:** Sometimes spending every remaining seat is the safest move.

**Presentation:** Both ice blocks crack in sync, with the twins exchanging a high-five on the bench.

**Implementation:** Combine `mech: 'twin'` with edge-neighbor frozen cats in `src/core/curated.js`.

Existing support lives in `src/core/rules.js:153–160,182–194` and `src/core/mech3.js:36–50`.

---

## 2. The Split Ticket

**A mother and kitten must travel in separate departures.**

Introduce an express carrier with one available place.

The queue is:

**Orange ×1 → Blue ×3 → Orange ×2**

A single tap sends an orange mother and kitten. The mother takes the final express seat. The kitten waits on the bench while blue boards.

The remaining orange cat is behind a blue departure gate.

**Player discovery:** Matching the front carrier does not guarantee that the entire family fits.

**Presentation:** The mother waves from the express carrier while the kitten waits, then they reunite at the Bakery.

**Implementation:** Use the existing variable `cap` field and normal family placement. Add visible capacity indicators to preview carriers.

Existing support lives in `src/core/rules.js:213–265` and `src/core/search.js:156–191`.

Keep the total cat count per color at three.

---

## 3. The Domino Departure

**One carefully prepared tap opens an entire building.**

Three blue cats guard three orange cats. The final green delivery is trapped behind orange and blue departure gates.

The player must deliberately park all three blues, then finish the orange carrier.

The result:

1. Orange departs.
2. The first gate opens.
3. Three parked blues automatically board.
4. Blue immediately departs.
5. The remaining gates open.
6. The final delivery becomes accessible.

**Player discovery:** A bench chain can operate as a remote switch for the board.

**Presentation:** Three shop shutters fly open to the rising carrier-boop sequence.

**Implementation:** Build an authored gate arrangement in `src/core/curated.js`, using the existing queue-driven gate synchronization in `src/core/mech3.js:62–69,95–105`.

This would make an excellent early boss puzzle.

---

## 4. The Double Page

**One family can reveal two layers of the board at once.**

The Library contains two folded pages.

- Page one opens after one cat exits.
- Page two opens after two cats exit.

A blue mother and kitten can open both pages in a single tap, using the entire two-seat bench.

Alternatively, players can open the pages separately, uncovering another route.

**Player discovery:** The important number is how many cats leave, regardless of how many taps it takes.

**Presentation:** Two illustrated book pages flip open together. A hidden illustration appears beneath them.

**Implementation:** Author two folds with different `need` values and a strategically positioned family.

Existing support lives in `src/core/shape.js:182–206,218–233`.

I verified both the solver's selected solution and the family-first double-unfold solution.

---

## 5. The Family Hurdle

**A very long obstacle can be easier to jump than two short ones.**

Place an orange spring cat behind a blue mother and kitten, with a separate pink cat blocking the same exit route.

The spring cat cannot initially leave because there are two independent blockers.

Removing the pink cat exposes the trick. The entire mother-and-kitten unit counts as one obstacle, allowing the spring cat to leap over both.

Parking the blue family instead consumes valuable bench space.

**Player discovery:** Count independent blocking units, not occupied cells.

**Presentation:** Show the spring cat bouncing over the sleeping family, with the kitten briefly opening one eye.

**Implementation:** Use the unit-root behavior already implemented in `src/core/content-mech.js:20–24,66–79`.

### Production acceptance criteria for all five

Before adding these to the campaign:

- Validate board geometry and carrier capacity.
- Require a successful real-rules replay.
- Verify that the intended interaction occurs on a winning path.
- Verify that the interaction meaningfully affects the decision.
- Add a gentle teaching board followed by a harder application.
- Preserve revision compatibility for shared puzzles.

The prototypes establish solvability. They still need visual implementation and player testing for readability and difficulty.

---

# 4. What to cut, merge and protect

## Cut or retire

| System | Decision | Reason |
|---|---|---|
| Cat IQ score | Cut | Arbitrary intelligence rating adds pressure and little useful progression |
| Permanent campaign stopwatch | Cut | Encourages rushing in a game that should reward planning |
| Timed baskets | Cut | Adds waiting, slots and claim management to an already crowded economy |
| Separate seven-day login calendar | Cut | Duplicates the Daily streak |
| Rooftop party star exchange | Cut | Competes directly with town construction |
| Numbered duplicate shop houses | Cut | Repetition becomes visible to the player |
| Endless recolor-only progression | Retire as primary content | Cosmetic rotations can remain optional |
| Campaign life gate tied to resident ownership | Cut | Punishes engagement with the game's emotional content |

## Merge

| Existing systems | Replacement |
|---|---|
| Daily quests + resident jobs + requests | One daily neighborhood request board |
| Daily streak + calendar + permanent Daily record | One Daily Rescue calendar with lifetime milestones |
| Adoption sets + postcards + Memories | One illustrated Cat Street scrapbook |
| Cat Show + pop-up weeks + Café Rush | One rotating weekly festival |
| Record Run + time medals + timed challenges | Optional challenge mode |
| Café + house + Street + map | One neighborhood with accessible interiors and a secondary level map |
| Affection + treats + petting + outfits + accessories | One resident relationship and wardrobe system |
| Shop cushion + Purr seat + resident seat perks | One clearly defined assistance system |

## Protect and expand

These are the strongest parts of the current game.

- **Automatic bench chains.** The signature payoff.
- **The deterministic solver and real-rules replay.** An excellent foundation for reliable puzzle content.
- **The press-and-hold destination preview.** Particularly valuable for mobile puzzle planning.
- **The solver-backed rewind.** Potentially a defining feature.
- **Named residents and their personalities.**
- **The authored Memories puzzles.**
- **The shaped boards and unfolding sections.**
- **The warm, tactile carrier and cat animations.**
- **Friend challenges that reproduce the exact shared board.**
- **The existing rendering caches and fallback architecture.**

---

# 5. Recommended delivery order

| Priority | Work | Success criterion |
|---|---|---|
| **P0** | Fix Build invitation, streak shield, unsafe Hint, failed seat purchase and Undo tracking | All reproduced cases pass regression tests |
| **P0** | Correct retention measurement | Reliable exact-day return measurements |
| **P1** | Cat Street from L4 and first resident story | Players understand the neighborhood after the opening session |
| **P1** | Author the first 30 levels around distinct decisions | Players encounter multiple strategies and memorable chain setups |
| **P1** | Beginner-appropriate Daily Rescue | Players can complete their first Daily without encountering unexplained advanced mechanics |
| **P2** | Merge reward systems and simplify UI | One obvious next objective on every home visit |
| **P2** | Reduce startup and rendering costs | Meet physical low-end device performance budgets |
| **P3** | Expand story arcs, festivals and optional expert puzzles | Players have meaningful reasons to return after completing the opening districts |

### Fix the measurement before trusting retention results

`src/kit/analytics.js:26–36` currently records D1 and D7 when elapsed days are **greater than or equal to** those thresholds.

A player who disappears for ten days and returns once can satisfy both proxies. D30 is absent.

The opt-in playtest log is local and bounded to five sessions in `src/kit/playtest.js:1–5`.

Track these metrics separately:

| Metric | What it tells you |
|---|---|
| Exact D1, D7 and D30 returns | Actual retention |
| First resident reached | Emotional introduction effectiveness |
| First voluntary town revisit | Whether players care about the neighborhood |
| First deliberate triple chain | Whether players understand the deeper mechanic |
| Failure followed by immediate retry | Whether difficulty feels fair |
| Daily attempted and completed by campaign level | Whether the daily experience fits the player |
| Story completion and voluntary replay | Whether characters and mastery are motivating |
| Frame-time p95 and first playable time by device tier | Whether performance is costing players |

---

# Final recommendation

The game already has enough systems to sustain a substantial audience. Adding another currency, reward track or timer is unlikely to solve its retention problem.

The strongest direction is a **character-driven puzzle game about rebuilding a neighborhood, where every shop teaches a different way to think about the bench and carriers.**

Make the player remember three things after their first session:

1. *I figured out how to make three cats jump into a carrier together.*
2. *Mochi lives in the little café I helped repair.*
3. *Tomorrow I can find out who has been stealing Crumb's pastries.*

That is the foundation I would build the next year of Long Cat Out! around.
