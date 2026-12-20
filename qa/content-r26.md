# Content round 26: audit, paint puddles, next ideas

## 1. Audit (L1-300, board revision 10)

How it was measured: `boardOf(n, 10)` for n = 1..300 (meta, mechanics on the board, shape, pack), plus the
`check-core.mjs` decision table for L1-600. The scratch script is a 15-line loop over `boardOf`. Its output matches
`probe-difficulty.mjs` meta.

### Where each idea comes in

| Level | New idea | Where it lives |
|---:|---|---|
| 1-7 | tutorials, mother + kitten, bench chains, first quilt | curated.js |
| 8 / 12 | sleeping dog / yarn | generate.js TEACH |
| 16 / 22 | first shaped board / first folded flap | shape.js |
| 20, every 20 | boss (12 named bosses rotate, one per 20-level chapter) | data/boss.js |
| 41 / 55 | mystery cat / frozen cat | generate.js TEACH |
| 61 / 81 | spring cat (Rainy Day pack) / swivel bed (Bakery Rush) | content-mech.js |
| 101 / 121 / 141 | padlock + key / colour gate / twins | mech3.js |
| **142-600** | **nothing new** | packs repeat their 4 themes with no lesson, bosses repeat from L260 |

### Measured shape of the curve

| Levels | cats | traps | late traps | dead-tap ratio | boards with no mechanic | what is on the boards |
|---|---:|---:|---:|---:|---:|---|
| 1-20 | 12.8 | 1.5 | 0.7 | 0.05 | 14/20 | yarn 5, dog 2 |
| 21-40 | 15.6 | 3.5 | 1.8 | 0.09 | 11/20 | yarn 9, dog 3 |
| 41-60 | 16.4 | 4.8 | 2.7 | 0.14 | 7/20 | mystery 7, yarn 5 |
| 61-80 | 16.8 | 5.5 | 2.8 | 0.15 | 0/20 | spring 18, dog 7 |
| 81-100 | 16.6 | 5.3 | 2.5 | 0.18 | 4/20 | swivel 10, spring 7 |
| 101-120 | 16.6 | 4.4 | 2.1 | 0.13 | 2/20 | spring 15, lock 10, swivel 10 |
| 121-140 | 18.0 | 4.8 | 3.1 | 0.17 | 4/20 | **gate 2**, frozen 7, yarn 7 |
| 141-160 | 16.8 | 4.8 | 2.6 | 0.20 | 1/20 | twin 8, frozen 8 |
| 161-200 | 17.6 | 4.8 | 3.0 | 0.19 | 5/40 | frozen 19, lock 12, swivel 4 |
| 201-240 | 17.3 | 4.8 | 2.9 | 0.18 | 4/40 | frozen 14, twin 12, swivel 3 |
| 241-300 | 17.6 | 5.0 | 2.9 | 0.19 | 6/60 | yarn 27, frozen 26, lock 20, swivel 3 |

The check-core table agrees for the rest of the pinned range. L100-249 normal: traps 4.66, dead 0.179.
L250-600 normal: traps 4.55, dead 0.197.

### Findings

1. **The idea curve stops at L141.** After that come 459 pinned levels and, in practice, the rest of the game
   with no new rule. Board size stops at 8x11 at L50. From L61 the decision measures are flat: about 4.8 traps,
   2.9 late traps, 0.19 dead-tap ratio and 17.5 cats. The game gets longer but not deeper.
2. **Lessons fade fast.** Gates are taught on L121 but appear on only 2 of the next 20 boards and 22 of L121-300.
   Swivels drop to 3-4 boards per 40 levels after L140. That happens because they never share a board with yarn,
   and `thinPlan` halves them. A player who meets the gate on L121 barely sees it again.
3. **The meta repeats.** Each pack lap after the first (from L141) reuses the same four themes with no lesson. The
   hosts are already in the café, so a pack clear pays 100 coins and nothing new. The 12 bosses repeat from L260.
4. **The daily puzzle shows a campaign board.** It draws from L100-499. A long-time player gets a level they
   already beat, and a newer one gets a level they will meet later.
5. **What works:** the early game is well paced, with one idea every 5-20 levels, flavours on L5-30 and handmade
   boards where they count. The search and pinned-deal tooling makes changes safe.

Constraint for this round: L1-600 are pinned (`check:deals`, `check-dare`, BOARD_REV 10). Boards that players
already have must stay identical. So the new idea goes where it changes no existing board: the campaign from
L601, and the daily puzzle, which is a separate mode.

## 2. What was built: paint puddles

**Rule (EN/TR):** a cat that runs through a puddle of paint comes out in the puddle's colour. It goes to that
colour's carrier, or waits on a cushion for it.
*Boya birikintisinden geçen kedi, birikintinin rengine boyanır.*

**Why this rule.** It is a reading and counting puzzle, unlike the nine mechanics before it, which all decide
*when* a cat can leave. On the board, a pink-looking cat that will arrive blue reads as a pink cat. To see
through it, a player either follows the lane or counts colours, since each carrier always takes three. The
moment the count comes out as four pinks and two blues is the aha. A careless tap on the "matching" cat costs a
cushion, so it is a real trap.

**Why it is safe.** The rules, the solver, the search model and the generator only read `cat.color`, which is
the colour the cat arrives in. The puddle (`board.paint`) and the coat (`cat.coat`, the colour shown before the
run) are a layer on top. Every line that won before still wins, nothing in the search memo changes, and saves
and undo are untouched. One invariant keeps the board honest in any order: every cat that can run over a puddle
(any side of a swivel bed, each twin's own lane, a kitten behind its mother) already has the puddle's colour.
Only one plain cat per puddle wears a different coat, and its lane crosses that puddle only.

**Where it shows up.**
- **Campaign:** L601 is the lesson. It is the breather after the L600 boss, the same slot as L101/121/141, and it
  comes with the tutorial line and the one-time "New!" card. After that, about 55% of L602-620 and 35% of later
  boards get 1-2 puddles (`paintPlan`). L1-600 are untouched: `paintPlan(n) = 0` there, and `check:deals` gives
  651 boards byte-identical.
- **Daily puzzle:** each day's board gets up to 2 puddles of its own, seeded by the day. A replayed campaign board
  now reads differently. The first painted board shows the rule card, wherever the player is in the campaign.

**How a coat is chosen.** `fooled()` replays the board with a colour-trusting player. That player taps a free
cat whose shown colour matches the front carrier, else the soonest one. Each puddle gets the coat that misleads
this player most. Puddles sit within 2 cells of the cat's head, so the lane reads at a glance on a phone.

**Look.** A wet paint splash in the puddle's colour, with a lighter pool, a gloss highlight and drips. It also
carries the colour's fur-pattern badge, so colour is never the only cue. The cat keeps its coat until its head
reaches the puddle. Then it splashes with sparks and a pop sound and arrives in the new colour.

**Files:** `src/core/paint.js` (rule, placement, checker, naive player), `src/core/generate.js` (one post-step
from L601), `src/game/mech3.js` (puddle art, coat colour, colour switch during the run), `src/game/game.js` (four
hooks: still board, cat colour, run colour), `src/ui/content.js` (L601 lesson line, card art, sound),
`src/i18n-content.js` (EN+TR), `src/main.js` (daily puzzle, `__qa.paint()`), `scripts/check-core.mjs`.

### Verified
- `npm run check`: all checks pass. The new paint block:
  - no puddles before L601;
  - the L601 lesson has its puddle and lesson line;
  - EN+TR strings are present;
  - every painted board in L601-640 and in 30 daily boards passes `paintErrors` and `validateBoard`;
  - each of those boards is solvable with its real bench (`searchWin`);
  - each one's stored line plays event-for-event the same as its coat-free copy;
  - daily painting is deterministic.
- `npm run check:deals`: 651 boards byte-identical to full search.
- Numbers from the check run: 15 painted boards in L601-640; 24 of 30 daily boards painted; 61 puddles. The
  colour-trusting player misread 21 taps (0 on the same boards without coats). On 80 sampled daily boards it
  loses 45 of 60 painted boards, against 38 without coats.
- Phone screenshots (iPhone 13 viewport, EN and TR) checked:
  - the L601 card and lesson line;
  - a painted cat before the tap;
  - the splash, and the cat landing on the bench in its new colour;
  - a painted daily board.
  No page errors.

### Known limits
- The whole body changes colour when the head reaches the puddle. It does not change segment by segment.
- A Scoop booster lifts a painted cat straight to its true colour, with no puddle crossed.
- A shared dare link for a daily board opens the plain campaign board. The rules are the same, but there are no
  puddles.
- About 1 daily board in 5 has no sound cell for a puddle and stays plain.

## 3. Next five content ideas (ranked)

1. **Bring a lesson into the dead stretch (L161-600) with a board revision.** This round could not do it, because
   those boards are pinned. Paint puddles are the cheapest candidate: they never change a board's lines, so a
   revision-11 pass could add coats to L161+ and keep every winning line and difficulty number. Old dare links
   would keep their boards through `linkRev`. This needs the owner's approval, because it redraws boards that
   players have not reached yet.
2. **Give pack laps 2+ their own identity.** New themes and hosts for laps II-VII, presentation only, so no board
   changes. Hosts could reuse tinted portraits, the way bosses share art. Each lap would bring a new café
   resident, a reason to push through L141-600.
3. **A handmade weekly Puzzle Lab.** One designed board a week, extending the café-memories format with
   mechanics and puddles. Each board would be checked to have a single winning opening family, with the
   colour-trusting and carrier-first policies both losing. This is the "real aha" track the generator cannot
   produce.
4. **A daily puzzle that is never a campaign board.** Use `generateVariant(n, 3, day)`, a new seed family in the
   same style, so the daily never repeats or spoils a level. The cost on a phone has to be measured first:
   unpinned boards run a full search.
5. **Keep fading lessons alive.** Give gates and swivels a floor of about 1 in 6 boards after their lesson; today
   gates appear on 2 of the 20 boards after L121. Also give bosses past lap 1 their signature rule for real. This
   needs a board revision, like idea 1.
