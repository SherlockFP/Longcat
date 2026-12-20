# Long Cat Out! — Round 26 independent review

**Reviewed HEAD `22d3222` against `ff193f9`.**

Round 26 is a substantial improvement. Cat Street finally matters, the shopkeeper puzzles demonstrate real design ambition, and the most damaging recovery bugs have been addressed.

The biggest disappointment is Daily. The new selection algorithm accidentally gives most midgame players the same puzzle every day. The campaign's fundamental strategy problem also remains completely unchanged.

## 1. Updated scores

| Area | Before | Now | Why |
|---|---:|---:|---|
| Core mechanic | 8/10 | **8.5/10** | Safer hints, smarter continues and correct Undo credit improve trust. Paint adds visual reasoning. `src/core/solver.js:215–227`, `src/core/paint.js:1–8` |
| Puzzle depth | 6/10 | **7/10** | Fifteen genuinely authored puzzles introduce meaningful decisions, although the campaign remains unchanged. `src/game/puzzles.js:16–44`, `scripts/check-campaign.mjs:75–79` |
| First session | 6/10 | **7.5/10** | The first Build invitation works, Mochi is reachable after L3, and Street opens after the Counter. `src/main.js:934–945,1388–1393`, `src/game/cafe.js:42` |
| Cat Street | 4/10 | **7/10** | A persistent, swipeable neighborhood with revisitable shops, walking cats, construction and playable chapters. `src/ui/ui.js:323–415`, `src/ui/town.css` |
| Story and characters | 6/10 | **7/10** | Five keepers acquire authored situations and puzzle payoffs. Campaign bosses and ordinary adoption stories remain largely procedural. `src/ui/puzzles.js:35–65`, `src/game/boss.js:33–69` |
| Daily retention | 5/10 | **5/10** | The shield works and beginners get easier boards, but the midgame Daily rotation is effectively broken. `src/game/live.js:179–183`, `src/game/econ.js:143–148` |
| Long-term progression | 5/10 | **6/10** | Shop chapters and gold targets add worthwhile mastery goals. Numbered duplicates, repetitive construction and endless remix laps remain. `src/game/puzzles.js:89–112`, `src/game/street.js:35–56` |
| Performance architecture | 7/10 | **8/10** | Significantly smaller startup dependency set, sleeping menu renderer and incremental offline caching. Later boards still suffer unnecessary loading dependencies. `src/game/assets.js:33–45`, `src/game/perf.js:203–245`, `vite.config.js:37–91` |

**Unweighted average: 5.9 → 7.0/10.**

These are design and engineering judgments. There is still no production cohort evidence establishing an actual retention improvement.

### What I independently verified

I reran the campaign policy analysis, evaluated the new Daily selection algorithm, replayed campaign progression using actual board payouts, tested the new puzzle boards, reproduced the previous L8 recovery cases and inspected the asset loader.

| Measurement | Before | Now |
|---|---:|---:|
| First 40 campaign boards guaranteed won by greedy policy | 35/40 | **35/40** |
| First 100 guaranteed won by greedy policy | 87/100 | **87/100** |
| R25 retuned boards guaranteed won by greedy policy | 26/26 | **26/26** |
| Authored shopkeeper puzzles | 0 | **15** |
| Shopkeeper puzzles guaranteed to defeat that greedy policy | — | **6/15** |
| Earliest Street access | L57 | **L8** |
| Earliest Bakery completion with direct spending | L72 | **L14** |
| Bakery completion following recommended builds | — | **L16** |
| Blocking first-board images | 84 | **16** |
| Blocking first-board image size | ~1.45 MB | **324 KB** |

The new shop puzzles are the strongest evidence that the team can solve the game's depth problem.

---

## 2. Status of the original ten problems

**Four fixed, four partly fixed, two still open.**

| # | Original problem | Status | Current assessment |
|---|---|---|---|
| 1 | Cat Street arrives absurdly late | **Fixed** | The Counter unlocks Street at L8. Bakery construction costs eight stars instead of eighteen. The original timing problem is gone. |
| 2 | Puzzle strategy becomes predictable | **Partly fixed** | The optional shop puzzles introduce real strategic variety. The first 100 campaign boards produce exactly the same greedy-policy results as before. |
| 3 | First meaningful café invitation disappears | **Fixed** | Build now takes precedence over adoption rewards and explicitly enters room mode. |
| 4 | Daily puzzles are inappropriate for beginners | **Partly fixed** | Progress bands eliminate the worst mismatch. Beginners can still receive unfamiliar mechanics, and the new rotation has a serious defect. |
| 5 | Too many overlapping progression systems | **Still open** | A unified construction recommendation helps navigation. Almost every existing progression system survives, alongside another collection of medals. |
| 6 | Hints, continues and Undo betray the player | **Fixed** | Both previous L8 failures are addressed. Quest credit now tracks individual cats and carriers. One solver-budget edge case remains. |
| 7 | Weekly streak shield is broken | **Fixed** | Streak length is calculated before the shield is consumed. Day-seven rewards are preserved. |
| 8 | Difficulty tuning is undermined by the economy | **Still open** | Purr, resident and shop seats continue stacking. Welcoming residents still activates the campaign life gate. |
| 9 | Bosses and long-term story lack consequences | **Partly fixed** | Shopkeepers now have playable stories. Bosses still lack distinctive mechanical identities and meaningful neighborhood consequences. |
| 10 | Low-end phones pay unnecessary startup and UI costs | **Partly fixed** | Startup and idle rendering improve substantially. Synchronous saves, repeated layout measurement, HUD polling and small board cells remain. |

### 1. Street timing is genuinely fixed

The previous review's largest criticism has been addressed.

I rebuilt progression using `boardOf(n)`, real winning moves, `rules.stars()` and the current `streetFirst()` recommendation policy.

Assuming first clears, immediate recommended spending and no bonus stars from side activities:

| Milestone | Current campaign clear |
|---|---:|
| Mochi | L3 |
| Biscuit | L5 |
| Counter complete, Street unlocked | L8 |
| Luna | L10 |
| First recommended Street construction | L10 |
| Bakery complete | L16 |
| Pudding | L20 |
| Sunny Window complete | L22 |
| Noodle | L29 |
| Pepper | L53 |
| Clover | L60 |
| Library complete | **L67** |
| Captain and rooftop complete | **L89** |

The opening is dramatically better. The second shop exposes a new pacing problem discussed below.

**Evidence:** `src/game/cafe.js:42–52`, `data/street.js:53–55`, `src/game/street.js:64–69`.

### 2. The shopkeeper puzzles are genuinely good

I applied the same exhaustive `Sim.cost()` policy from the previous review to all fifteen boards. This accounts for every tied greedy choice.

| Chapter | Guaranteed greedy wins | Guaranteed greedy losses | Mixed outcomes |
|---|---:|---:|---:|
| Bakery | 1 | 2 | 0 |
| Library | 0 | 3 | 0 |
| Flower Shop | 2 | 1 | 0 |
| Tea House | 2 | 0 | 1 |
| Toy Shop | 3 | 0 | 0 |
| **Total** | **8** | **6** | **1** |

The Library is particularly strong. All three boards defeat the dominant campaign heuristic.

The Bakery also has an excellent progression from an accessible demonstration to a genuine challenge. Among randomly selected fitting moves, the three boards have approximate win probabilities of 100%, 8% and 3%.

That difficulty jump is probably too steep, but the underlying puzzle ideas work.

The campaign is another matter. `scripts/check-campaign.mjs:75–79` still explicitly requires greedy success on every R25 retuned board. That test actively protects the weakness identified in the previous review.

### 3. The first Build invitation is fixed

The relevant changes hold up under inspection.

- `src/ui/ui.js:637` removes the adoption exclusion.
- `src/ui/ui.js:675,685` prioritizes Build on the compact card.
- `src/ui/ui.js:700–701` does the same on the large card.
- `src/main.js:1388–1393` explicitly selects room mode.

The old synthetic L6 browser test still exists at `scripts/qa-fast.mjs:596–600`. I would add a real fresh-save L1–3 progression test.

### 4. Beginner Daily is substantially easier

The previous L100–499 selection pool now applies from L120 onward. Earlier players receive candidates from more appropriate bands.

However, at L4 the selected boards over an eight-day cycle included L5, L8, L9 and L12. Seven of those eight Daily selections received paint in my sample.

That means a player who just learned the basic bench can receive sleeping dogs, yarn, the curated pair challenge and misleading coat colors.

`src/main.js:722–727` suppresses ordinary campaign lessons on special boards. The paint introduction gets its own card, but the dog and yarn lessons do not.

The beginner experience needs a mechanic-eligibility filter.

### 5. Progression remains overcrowded

The new recommendation logic is useful. It resolves one construction decision.

The surrounding game still contains:

- Campaign stars, performance paws, IQ, records and medals.
- Purr Streak, Daily streak and the login calendar.
- Jobs, requests, quests, baskets and the tip jar.
- Memories, adoption sets, postcards and shopkeeper puzzles.
- Cat Show, Rush, pop-up events and archives.
- Café interiors, renovations, rooftop parties and Street construction.

`src/main.js:437–496` still ranks competing goals, suppresses duplicates and budgets badges. That complexity reflects the underlying product problem.

Round 26 improved prioritization without simplifying the economy.

### 6. Recovery fixes pass the previous reproductions

| Previous reproduction | Current result |
|---|---|
| L8, `2 → 3 → 4 → 9 → 7` | `sureHint()` returns `{ id: null, status: 'lost' }` |
| L8, `2 → 3 → 5 → 9 → 7 → 10 → 4` | Two pending cats detected. `seatsToSave()` returns `2` |
| Undo followed by genuinely new moves | New cat and carrier IDs remain eligible for credit |

The second case now costs 320 coins at the initial seat prices. That is expensive, but the player receives both required seats.

I also sampled 6,578 failed campaign states across L1–600. None of the offered seat counts in that sample exhausted the solver budget.

**Evidence:** `src/core/solver.js:215–227`, `src/game/game.js:386–408`, `src/main.js:770–774,1900–1912,2163`.

### 7. Streak shielding works

I reproduced a six-day streak followed by one missed day.

| Reward | Before | Now |
|---|---:|---:|
| Streak | 1 | **7** |
| Coins | Inconsistent | **120** |
| Scoop | 0 | **1** |
| Undo | 0 | **1** |

`src/game/live.js:179–183` correctly calculates the streak before mutating `shieldW`.

The separate analytics correction is also valid. `src/kit/analytics.js:29–37` now compares exact local calendar days for D1, D7 and D30.

### 8. The assistance economy remains fundamentally wrong

`src/main.js:685–711` still grants potentially overlapping seats from Purr Streak, resident perks and shop cushions.

The L4 teaching inconsistency survives. `src/main.js:2227–2229` can still display the fixed “4 of 5 seats” message on a larger bench.

More importantly, `src/main.js:211,563,1333` still ties the campaign life gate to resident ownership.

Round 26 makes the first resident easier and more attractive to obtain. That makes the punishment for engaging with the café more relevant.

### 9. Character writing has improved more than campaign storytelling

The shopkeeper chapters introduce situations with recognizable premises and resolutions.

Frozen butter, stuck storybook pages, tea deliveries and flower beds are much more memorable than another generic delivery request.

The limitation is structural. These stories sit in an optional screen, and their main consequences are coins, stars and stamps.

`src/game/boss.js` and `src/game/orders.js` retain the earlier approach. The campaign still needs characters who affect the puzzle rules and the world after a victory.

### 10. Performance improvements are real

The following changes deserve credit:

- L1 waits for 16 images totaling 323,564 bytes.
- The covered demo renderer can sleep instead of continuously requesting frames.
- The service worker precaches the shell and incrementally fills the remaining assets.
- Unchanged cached files can survive subsequent deployments.
- Preview canvases redraw after deferred artwork arrives.

The following costs remain:

| Issue | Evidence |
|---|---|
| IQ clock measures DOM geometry every 100 ms | `src/ui/iq.js:90–106,149–162` |
| Analytics immediately serializes the full save | `src/kit/analytics.js:7–11`, `src/kit/save.js:289–295` |
| HUD polling continues every 250 ms | `src/main.js:2214–2262` |
| Small-phone board geometry remains constrained | `src/game/game.js:134–176` |
| Returning boards wait on unrelated artwork | `src/game/assets.js:33–45` |

I would retain the current Canvas2D default until physical-device measurements justify changing it.

---

## 3. New problems introduced by round 26

### P0 — 1. The Daily puzzle repeats indefinitely across most midgame levels

**Files:** `src/game/econ.js:143–148`, `src/main.js:129–143`, `scripts/check-econ.mjs:678`

This is the most serious new defect.

For campaign bands from L30 through L119, the candidate span is exactly 21 levels.

The selection formula is:

```js
lo + ((day * 7 + Math.floor((i * span) / 3)) % span)
```

With a span of 21, the three candidate offsets are 0, 7 and 14. Advancing one day adds seven.

The result is the same three candidates in a different order. The scoring function then generally chooses the same winner.

I evaluated every five-level band.

| Player level | Seven consecutive Daily selections |
|---|---|
| L30 | 23, 23, 23, 23, 23, 23, 23 |
| L40 | 19, 19, 19, 19, 19, 19, 19 |
| L50 | 36, 36, 36, 36, 36, 36, 36 |
| L60 | 46, 46, 46, 46, 46, 46, 46 |
| L80 | 66, 66, 66, 66, 66, 66, 66 |
| L100 | 79, 79, 79, 79, 79, 79, 79 |
| L110 | 96, 103, 96, 96, 103, 96, 96 |
| L115 | 108, 108, 108, 108, 108, 108, 108 |

**Seventeen of eighteen tested bands from L30 to L119 select one underlying board indefinitely while the player stays in that band.**

Paint can vary the visual presentation. The winning moves remain identical.

The regression test at `scripts/check-econ.mjs:678` compares the ordered candidate arrays. A rotation passes that assertion.

This is exactly the sort of bug that can survive a green test suite while destroying a retention feature.

### P1 — 2. QR codes and typed Daily challenges lose the paint

**Files:** `src/kit/dare.js:67–90`, `src/main.js:667–668,1193–1199`

The full link stores the Daily puzzle's day in the optional JSON extras.

`shortCode()` omits it. `qrCode()` starts from `shortCode()` and only adds reply information.

I reproduced the difference directly.

| Sharing method | Decoded paint day |
|---|---|
| Full link | `20800` |
| Typed code | Missing |
| QR code | Missing |

A friend scanning the painted Daily challenge receives an unpainted board.

The underlying solution remains valid, but the friend faces an easier visual challenge and sees a different board from the sender's clip.

`scripts/qa-fast.mjs:1560–1569` tests the full encoded link exclusively.

### P1 — 3. The second shop arrives painfully late

**Files:** `src/game/street.js:64–69`, `src/game/cafe.js:45–52`, `data/street.js:53–55`

Following recommended construction with campaign stars alone:

- Bakery finishes after L16.
- Library finishes after L67.
- The gap is **51 campaign levels**.

The cheaper Bakery creates a compelling opening. Subsequent shop construction returns to the older pricing model while competing against café tasks.

The player gets three Bakery puzzles and then potentially waits ten days at five levels per day for another chapter.

The Library happens to contain the strongest strategic puzzles in the entire new set.

Players can manually prioritize Street or earn extra stars from side activities, so this delay is avoidable. It remains a poor default progression path.

### P1 — 4. The recommendation system's pacing test uses incorrect star payouts

**Files:** `scripts/check-econ.mjs:38–46`, `src/core/generate.js:39–42`, `src/core/curated.js:299–309`, `src/core/rules.js:146–149`

The new pacing simulation calls `levelKind(n)`.

The actual game uses the played board's metadata.

At L10 these differ:

| Source | L10 classification | Stars |
|---|---|---:|
| `levelKind(10)` | Normal | 1 |
| `boardOf(10).meta.kind` | Boss | 3 |

This changes the reported milestones.

| Milestone | Repository simulation | Actual-board simulation |
|---|---:|---:|
| Luna | L11 | **L10** |
| First Street piece | L12 | **L10** |
| Bakery | L18 | **L16** |
| Sunny Window | L24 | **L22** |
| Rooftop | L91 | **L89** |

The same classification problem affects the resident countdown calculation at `src/main.js:321`.

Round 26 fixed the Daily scoring mismatch between generated and played boards. The economy simulation still makes essentially the same mistake.

### P1 — 5. Deferred artwork can block a fully loaded playable board

**Files:** `src/game/assets.js:33–45`, `src/game/game.js:458`, `src/game/perf.js:241–245`

The loader recognizes two readiness states:

1. All colors belong to the initial loading set.
2. Every background image has settled.

It does not track readiness per color.

I simulated L1 loading successfully, followed by every background image settling except a red cat head.

L2 uses orange and blue. All its required images were ready.

`artFor(L2)` still returned `false`.

When the unrelated red image settled, it immediately returned `true`.

The spinner improves feedback, but a slow or hanging request can still prevent play unnecessarily. Returning players opening from the café are especially exposed because their initial color set is empty.

### P1 — 6. Paint can change previously shared campaign boards

**Files:** `src/core/generate.js:1096–1100`, `src/core/curated.js:6–20,367–374`

Paint is applied during generation after L600 for schedule versions other than the oldest version.

The board revision remains 10. New high-level challenges continue using the existing revision selection.

Consequently, an existing revision-7 campaign challenge for a suitable L601+ level can now acquire paint that did not exist when it was shared.

The rules and solution are preserved. Visual difficulty and exact replay compatibility are not.

Paint needs explicit revision handling if the product promises identical shared puzzles.

### P2 — 7. Paint deliberately creates mistakes without creating new solutions

**Files:** `src/core/paint.js:1–8,67–82,114–125`

The implementation explicitly scores possible coat colors using:

```js
10 * f.misread + (f.lost ? 5 : 0) + f.peak
```

The chosen coat maximizes mistakes by a color-trusting simulated player.

That is an understandable way to generate visual challenges. It is a questionable objective for a beginner Daily.

The generator rewards:

- Incorrect assumptions about boarding.
- Higher bench pressure.
- Failure caused by a visual misread.

It never creates a different strategic solution.

Paint is a useful occasional reading mechanic. Making it a frequent beginner Daily ingredient risks turning a clear, tactile puzzle into a visual trick.

### P2 — 8. Shopkeeper puzzles can tell players they performed a trick they never performed

**Files:** `src/game/puzzles.js:7,23–24`, `src/ui/puzzles.js:41,104`, `scripts/check-puzzles.mjs:110–120`

The puzzle source claims the intended twist occurs on every winning line.

The test actually guarantees that only for gold clears.

Two boards allow ordinary victories without their intended twist:

- `thaw3`
- `page1`

For `page1`, I verified this winning sequence:

```text
8 → 0 → 3 → 1 → 2 → 5 → 6 → 7
```

The first tap opens one page. The second opens another. The player wins with a peak of three seats.

The story then announces that both pages flipped at once.

This is a minor writing bug with a larger design implication. Story payoffs should reflect the player's actual achievement, especially when the story is supposed to teach a mechanic.

### P2 — 9. The gold target disappears during shopkeeper puzzles

**Files:** `src/main.js:174–177,1419–1425`, `src/ui/ui.js:575–576`, `src/game/puzzles.js:100–111`

The shopkeeper chapter advertises a maximum-seat gold target.

The puzzle launch does not provide a `goal` object. Consequently, `goalPill()` returns null and the HUD displays no live target.

Players must memorize the target from the chapter page and independently track their peak bench usage.

The existing Memories and Show goal infrastructure already provides most of what is needed.

### P2 — 10. The paid-seat implementation accepts an inconclusive solver result

**Files:** `src/core/solver.js:222–227`, `src/main.js:1900–1912`

Paid hints require a proven winning line.

Seat purchases accept any status except `'lost'`:

```js
solveFrom(s, budget).status !== 'lost'
```

That includes `'unknown'`, meaning the solver exhausted its search budget.

I did not reproduce an incorrect purchase in the 6,578 failed states sampled. This is a latent correctness risk, not a demonstrated widespread failure.

The remedy is straightforward. Require a proven win after a deeper search before taking currency.

---

## 4. Top five priorities for round 27

### 1. Repair Daily rotation and challenge reproducibility

**Priority: Critical**

Fix the feature before adding more Daily content.

- Replace the repeating candidate arithmetic with deterministic sampling across the eligible pool.
- Prevent recent underlying boards from repeating unnecessarily.
- Restrict beginner candidates to mechanics already taught.
- Make paint occasional during early progression.
- Preserve paint in full links, compact codes and QR challenges.
- Version campaign paint for existing challenge compatibility.

**Acceptance criteria**

- Every L30–119 band produces at least ten distinct underlying boards over thirty days.
- No consecutive identical underlying boards where sufficient eligible content exists.
- New players encounter no unexplained required mechanics.
- Full links, QR codes and typed codes reproduce identical painted layouts.

### 2. Bring the shopkeeper puzzle design into the campaign

**Priority: Very high**

The team has demonstrated that it can build strategically interesting boards. Put those ideas where everyone plays.

I would author twelve campaign set pieces across L5–40, including:

| Level | Proposed decision |
|---|---|
| L6 | Deliberately park two cats to enable a chain |
| L9 | Preserve the existing family-seat lesson |
| L10 | Bakery opening with a required delivery chain |
| L14 | Choose between two apparently equivalent exits |
| L18 | A tempting immediate boarding move creates a later trap |
| L20 | First district boss with a distinctive bench rule |
| L25 | Two competing routes through the same obstruction |
| L30 | A character-driven double-departure puzzle |
| L35 | A limited-capacity delivery |
| L40 | A district finale combining earlier lessons |

Replace the blanket greedy-success assertion with different requirements for teaching, challenge and recovery boards.

**Acceptance criterion:** Reduce guaranteed greedy victories across the first 40 levels from 35 to approximately 27–30 while preserving a forgiving opening and proven solvability.

### 3. Fix Street pacing and make the neighborhood the default home

**Priority: Very high**

Street now has enough substance to carry the game's identity.

The current return path still explicitly selects the map through `src/main.js:628` and `src/ui/hub.js:39–48`.

Make Street the home destination once the Counter is complete. Place campaign navigation behind a prominent Play button and a secondary map action.

Rebalance the recommended construction schedule.

| Milestone | Current recommended path | Suggested target |
|---|---:|---:|
| Street unlock | L8 | L6–8 |
| Bakery | L16 | L12–16 |
| Library | L67 | L25–30 |
| Flower Shop | Later | L40–45 |
| Tea House | Later | L55–60 |
| Toy Shop | Later | L70–80 |

Use actual played-board payouts in the pacing simulator.

Give each shop a visible permanent change after its puzzle chapter is completed. A Bakery display full of pastries or a Library reading corner would make solving the chapter feel consequential.

### 4. Simplify the assistance economy and remove the resident life penalty

**Priority: High**

The current difficulty model rewards already successful players with larger benches and makes relationship progression activate a punishment.

I would implement four changes:

1. Keep authored teaching and mastery boards at their designed bench capacities.
2. Limit automatic assistance to one additional seat across all sources.
3. Replace overlapping seat bonuses with free hints, recovery options or cosmetic benefits.
4. Disconnect campaign life restrictions from resident ownership.

Also require solver-proven continues and make all tutorial seat counts dynamic.

**Acceptance criterion:** A player welcoming Mochi never becomes worse off than a player who ignores the café.

### 5. Consolidate daily systems and finish the mobile performance work

**Priority: High**

Freeze new reward tracks for one round.

Merge the existing systems into three clearly understandable destinations.

| Destination | Consolidate |
|---|---|
| Neighborhood requests | Daily quests, resident jobs and requests |
| Daily Rescue | Daily streak, login calendar and permanent Daily record |
| Cat Street scrapbook | Memories, adoption sets, postcards and shopkeeper achievements |

Use the freed development time to address the remaining technical costs:

- Track image readiness by color.
- Stop measuring IQ clock geometry every 100 ms.
- Batch noncritical analytics writes.
- Update HUD components when their values change.
- Benchmark 360 × 640 and 375 × 667 physical devices.
- Add genuine fresh-save progression and multi-day Daily tests.

### Verification limits

The campaign, economy, challenge, persistence, playtest, Memories and shopkeeper puzzle checks passed. The core suite initially exceeded its 60 ms generation threshold once at L208, then passed on rerun.

The environment rejected the approval request for the complete `npm run check` suite, which needs temporary-file access for its service-worker test. I therefore ran the independent read-only checks and simulations. I did not verify browser screenshots, physical-device performance or the complete service-worker deployment test.

---

## Final verdict

**Round 26 moves Long Cat Out! from a promising puzzle game with a buried identity to a substantially more coherent game with a recognizable neighborhood.**

The Bakery and Library puzzles are the most encouraging additions. They prove the existing mechanics can support considerably deeper gameplay without another large subsystem.

The biggest remaining mistake would be spending round 27 building more features around a campaign that still rewards the same strategy on 87% of its first hundred boards.

Fix Daily. Bring the good puzzles forward. Let players spend time in the town they are rebuilding.
