# R20 difficulty audit, L1-100 (read-only, boards as `boardOf(n)` at BOARD_REV 8)

Method: one node process, `scripts` helpers not edited. Per level: `searchWin` (src/core/search.js) with the real bench = solvable; smallest bench size k with a win = **seats needed** (all 100 levels resolved inside the node budget, all solvable). 30 playouts per policy:
- **safe%** (novice proxy, the one to read): random free cat, never a tap that fails right now (what the red press preview teaches).
- **greedy%**: always the cheapest tap by `Sim.cost` (front-carrier colour first), random tie-break. Bimodal (0 or ~100): it says whether the obvious "feed the front carrier" line works, not how hard the level feels.
- **rand%**: uniform random tap, any bench overflow loses. Floor measure only.
Not measured: real players, boosters, Take back. 30 runs = about +-9 points of noise per cell. Probe script was run from the scratchpad, nothing in the repo changed.

## Decade summary
| Levels | safe% avg | rand% | greedy% | seats avg | cats avg | seats>=4 | safe<=15 |
|---|--:|--:|--:|--:|--:|--:|--:|
| 1-10 | 95 | 70 | 95 | 1.5 | 10.8 | 1 | 0 |
| 11-20 | 61 | 20 | 93 | 2.6 | 14.7 | 3 | 1 |
| 21-30 | 46 | 18 | 75 | 3.0 | 15.0 | 3 | 1 |
| 31-40 | 52 | 12 | 96 | 2.3 | 16.2 | 1 | 0 |
| 41-50 | 36 | 5 | 75 | 2.4 | 15.6 | 0 | 2 |
| 51-60 | 35 | 5 | 60 | 2.5 | 17.1 | 2 | 4 |
| 61-70 | 43 | 6 | 64 | 2.6 | 16.2 | 3 | 3 |
| 71-80 | 38 | 5 | 65 | 2.6 | 17.4 | 2 | 1 |
| 81-90 | 52 | 10 | 77 | 2.6 | 16.2 | 1 | 0 |
| 91-100 | 39 | 5 | 69 | 2.3 | 17.1 | 0 | 2 |

## Per level
Columns: cats, board, mechanics on the board (dog/yarn/fold/mystery/frozen/spring/swivel + count), seats needed / bench size, then the three win rates. Flags: BOSS, hard (scheduled hard), TEACH (new-mechanic level), SPIKE (safe<=10 from L15), spike? (<=20), tight (seats needed >= 4), lax (seats needed <= 1 from L15).

| L | cats | board | mechs | seats | safe% | greedy% | rand% | flag |
|--:|--:|---|---|--:|--:|--:|--:|---|
| 1 | 9 | 5x6 | - | 0/5 | 100 | 100 | 100 | 
| 2 | 9 | 5x6 | - | 1/5 | 100 | 100 | 100 | 
| 3 | 9 | 7x6 | - | 1/5 | 100 | 100 | 90 | 
| 4 | 12 | 5x6 | - | 4/5 | 93 | 53 | 77 | tight(4/5) |
| 5 | 9 | 5x7 | - | 3/5 | 100 | 100 | 100 | 
| 6 | 9 | 6x7 | - | 3/5 | 100 | 100 | 70 | 
| 7 | 12 | 6x7 | fold1 | 0/5 | 100 | 100 | 47 | 
| 8 | 12 | 6x8 | dog1 | 1/5 | 63 | 100 | 50 | TEACH |
| 9 | 12 | 6x8 | - | 2/5 | 93 | 100 | 23 | 
| 10 | 15 | 7x7 | - | 0/5 | 100 | 100 | 47 | 
| 11 | 12 | 6x7 | - | 4/5 | 87 | 70 | 23 | tight(4/5) |
| 12 | 12 | 6x8 | yarn1 | 4/5 | 100 | 100 | 40 | tight(4/5) TEACH |
| 13 | 12 | 6x8 | - | 1/5 | 100 | 100 | 47 | 
| 14 | 15 | 7x9 | yarn2 | 2/5 | 60 | 100 | 13 | 
| 15 | 15 | 7x9 | - | 3/5 | 27 | 100 | 0 | hard |
| 16 | 12 | 8x9 | - | 2/5 | 100 | 100 | 60 | 
| 17 | 15 | 7x9 | yarn1 | 3/5 | 27 | 100 | 7 | 
| 18 | 15 | 7x9 | dog1,yarn1 | 4/5 | 13 | 63 | 3 | spike? tight(4/5) |
| 19 | 15 | 8x10 | - | 2/5 | 20 | 100 | 0 | spike? |
| 20 | 24 | 8x11 | - | 1/5 | 73 | 100 | 3 | BOSS lax |
| 21 | 15 | 7x10 | yarn2 | 4/5 | 30 | 100 | 13 | tight(4/5) |
| 22 | 15 | 7x9 | dog1,yarn1,fold1 | 2/5 | 67 | 0 | 20 | 
| 23 | 15 | 7x10 | yarn2 | 2/5 | 17 | 93 | 10 | spike? |
| 24 | 15 | 7x10 | - | 3/5 | 27 | 93 | 0 | 
| 25 | 15 | 8x9 | - | 2/5 | 70 | 100 | 13 | hard |
| 26 | 15 | 7x10 | yarn2 | 3/5 | 83 | 100 | 37 | 
| 27 | 15 | 7x9 | fold1 | 4/5 | 27 | 100 | 23 | tight(4/5) |
| 28 | 15 | 9x7 | - | 3/5 | 93 | 100 | 53 | 
| 29 | 15 | 7x10 | - | 3/5 | 40 | 60 | 3 | 
| 30 | 15 | 7x9 | - | 4/5 | 3 | 0 | 10 | SPIKE tight(4/5) |
| 31 | 15 | 9x7 | - | 3/5 | 20 | 60 | 7 | spike? |
| 32 | 15 | 7x10 | yarn2,fold1 | 4/5 | 100 | 100 | 13 | tight(4/5) |
| 33 | 15 | 7x9 | - | 2/5 | 53 | 100 | 0 | 
| 34 | 15 | 9x10 | yarn2 | 3/5 | 30 | 100 | 10 | hard |
| 35 | 15 | 8x10 | dog1,yarn1 | 3/5 | 53 | 100 | 30 | 
| 36 | 15 | 8x10 | - | 3/5 | 33 | 100 | 0 | 
| 37 | 15 | 7x10 | yarn1,fold1 | 2/5 | 60 | 100 | 37 | 
| 38 | 15 | 7x10 | - | 1/5 | 57 | 100 | 10 | lax |
| 39 | 18 | 8x10 | dog1,yarn1 | 2/5 | 53 | 100 | 13 | 
| 40 | 24 | 9x11 | - | 0/4 | 57 | 97 | 0 | BOSS lax |
| 41 | 15 | 8x10 | mystery1 | 3/5 | 10 | 0 | 3 | SPIKE TEACH |
| 42 | 15 | 7x9 | dog1,yarn3 | 3/5 | 33 | 97 | 0 | 
| 43 | 15 | 8x9 | mystery1 | 1/5 | 80 | 100 | 33 | lax |
| 44 | 15 | 9x8 | yarn2 | 3/5 | 30 | 100 | 7 | 
| 45 | 15 | 7x10 | mystery1 | 2/5 | 57 | 100 | 0 | 
| 46 | 15 | 8x9 | mystery1,dog1,yarn1 | 2/5 | 17 | 93 | 0 | spike? |
| 47 | 15 | 7x10 | - | 2/5 | 17 | 63 | 0 | spike? |
| 48 | 18 | 9x8 | mystery2,dog1 | 2/5 | 50 | 87 | 0 | 
| 49 | 15 | 9x8 | - | 3/5 | 10 | 100 | 7 | SPIKE |
| 50 | 18 | 9x9 | mystery1 | 3/5 | 57 | 13 | 3 | 
| 51 | 15 | 8x11 | - | 4/5 | 3 | 93 | 0 | SPIKE tight(4/5) |
| 52 | 15 | 9x9 | mystery1 | 0/5 | 100 | 100 | 20 | hard lax |
| 53 | 18 | 8x10 | - | 1/5 | 63 | 27 | 0 | lax |
| 54 | 15 | 9x9 | yarn2 | 3/5 | 37 | 100 | 3 | 
| 55 | 18 | 8x11 | frozen1 | 4/5 | 13 | 3 | 3 | spike? tight(4/5) TEACH |
| 56 | 15 | 9x9 | frozen1 | 3/5 | 10 | 97 | 7 | SPIKE |
| 57 | 18 | 8x11 | yarn2 | 3/5 | 7 | 0 | 0 | SPIKE |
| 58 | 18 | 9x10 | - | 3/5 | 23 | 80 | 0 | 
| 59 | 15 | 9x10 | - | 1/5 | 73 | 100 | 13 | lax |
| 60 | 24 | 9x11 | - | 3/4 | 23 | 0 | 0 | BOSS |
| 61 | 18 | 8x11 | spring1 | 2/5 | 33 | 0 | 0 | TEACH |
| 62 | 15 | 9x9 | spring1,fold1 | 4/5 | 10 | 100 | 0 | SPIKE tight(4/5) |
| 63 | 18 | 8x10 | spring1 | 3/5 | 50 | 3 | 0 | 
| 64 | 18 | 8x10 | spring2 | 2/5 | 40 | 100 | 3 | 
| 65 | 15 | 9x9 | spring2 | 3/5 | 10 | 33 | 0 | SPIKE |
| 66 | 15 | 9x9 | dog1 | 4/5 | 30 | 100 | 0 | tight(4/5) |
| 67 | 15 | 7x9 | frozen1,spring1 | 1/5 | 77 | 100 | 10 | hard lax |
| 68 | 15 | 9x8 | spring2 | 1/5 | 80 | 100 | 20 | lax |
| 69 | 18 | 8x11 | spring1 | 2/5 | 13 | 0 | 0 | spike? |
| 70 | 15 | 9x10 | spring1,frozen1 | 4/5 | 87 | 100 | 27 | tight(4/5) |
| 71 | 15 | 9x10 | spring1 | 3/5 | 13 | 0 | 3 | spike? |
| 72 | 15 | 8x10 | spring1,dog1,fold1 | 4/5 | 27 | 100 | 13 | tight(4/5) |
| 73 | 15 | 9x9 | dog1 | 3/5 | 30 | 0 | 0 | 
| 74 | 15 | 9x10 | frozen1,spring1,dog1 | 2/5 | 37 | 100 | 13 | 
| 75 | 18 | 8x11 | spring2,dog1 | 3/5 | 20 | 40 | 0 | spike? |
| 76 | 18 | 9x10 | spring1 | 2/5 | 43 | 13 | 0 | 
| 77 | 15 | 8x10 | spring1,fold1 | 4/5 | 37 | 100 | 7 | tight(4/5) |
| 78 | 18 | 9x9 | spring1,dog1 | 2/5 | 83 | 97 | 10 | 
| 79 | 18 | 9x10 | spring1 | 2/5 | 57 | 100 | 3 | 
| 80 | 27 | 9x11 | spring1,dog1 | 1/4 | 37 | 100 | 0 | BOSS lax |
| 81 | 18 | 8x11 | swivel1 | 2/5 | 60 | 0 | 0 | TEACH |
| 82 | 15 | 8x10 | fold1 | 4/5 | 20 | 97 | 10 | spike? tight(4/5) |
| 83 | 18 | 9x9 | swivel1 | 1/5 | 67 | 93 | 3 | lax |
| 84 | 15 | 9x10 | swivel1 | 2/5 | 53 | 100 | 3 | 
| 85 | 15 | 9x10 | - | 3/5 | 77 | 100 | 7 | 
| 86 | 15 | 9x9 | spring1 | 3/5 | 40 | 83 | 7 | 
| 87 | 15 | 8x10 | spring1 | 3/5 | 100 | 100 | 70 | hard |
| 88 | 18 | 9x10 | spring1,swivel1 | 2/5 | 47 | 0 | 0 | 
| 89 | 15 | 8x9 | spring1 | 3/5 | 17 | 100 | 3 | spike? |
| 90 | 18 | 9x10 | spring1 | 3/5 | 37 | 93 | 0 | 
| 91 | 15 | 8x10 | spring1,swivel1 | 1/5 | 63 | 100 | 7 | lax |
| 92 | 18 | 9x10 | swivel1,fold1 | 3/5 | 43 | 93 | 0 | 
| 93 | 15 | 7x9 | swivel1 | 3/5 | 33 | 90 | 0 | 
| 94 | 15 | 9x10 | swivel1,dog1 | 2/5 | 50 | 100 | 10 | 
| 95 | 15 | 9x8 | - | 3/5 | 37 | 13 | 0 | 
| 96 | 15 | 9x10 | spring1,dog1 | 1/5 | 73 | 100 | 7 | hard lax |
| 97 | 15 | 9x9 | fold1 | 3/5 | 40 | 10 | 27 | 
| 98 | 18 | 9x10 | swivel1 | 2/5 | 13 | 63 | 0 | spike? |
| 99 | 18 | 8x10 | mystery1 | 3/5 | 23 | 100 | 0 | 
| 100 | 27 | 9x11 | swivel1 | 2/4 | 10 | 17 | 0 | BOSS SPIKE |

## Findings (ranked)

**1. The curve is flat, not a ramp, from L21 to L100.** Safe-random win rate sits at 35-52% in every decade after L20 and seats needed stays 2.3-3.0; cats only go 15 -> 17 avg. L11-L20 already drops from 95% to 61% and then nothing climbs. The code confirms it (boss-notes: "difficulty stops climbing at about L100-250"). 80 levels (L21-100) feel the same by these numbers: the flat-stretch problem is the whole back 80%.

**2. Spikes (a level far harder than its neighbours; safe% vs median of the 3 levels either side):**
- L30 normal: safe 3%, greedy 0%, seats 4/5. Neighbours about 53%. Worst spike in L1-100.
- L51 normal: safe 3%, seats 4/5 (neighbours about 57%).
- L41 mystery TEACH: safe 10%, greedy 0%. The lesson level is the hardest of its neighbourhood (L40 boss 57, L42 33).
- L55 frozen TEACH: safe 13%, greedy 3%, seats 4/5 (tight). Taught on the hardest-feeling level near it.
- L57 (7%, greedy 0), L56 (10%), L49 (10%), L65 (10%), L62 (10%), L69 (13%, vs 77), L23 (17%), L47 (17%), L46 (17%), L71 (13%), L89 (17%): a cluster L41-L71 with ten levels at <=17% and no breather.
- L14-L19: abrupt drop from L13 (100%) to L14 60, L15 27 (hard), L17 27, L18 13, L19 20. A cliff right where schedule 2/3 starts (SCHED_FROM 15), after 13 levels of 87-100%.

**3. Hard and boss slots are not harder than normals.** Scheduled hard levels: L15 27, L25 70, L34 30, L52 **100** (0 seats needed), L67 77, L87 **100**, L96 73. Four of seven are easier than the median normal. Bosses (L20/40/60/80/100): safe 73 / 57 / 23 / 37 / 10; seats 1 / 0 / 3 / 1 / 2 (bench 5 at L20, else 4). L20 (73%, greedy 100, needs 1 seat) and L40 (**0 seats needed**, 57%) are easier than the normals next to them (L17-19: 27/13/20; L38-39: 57/53 with L41 10). Bosses have 24-27 cats vs 15-18 and bench 4, but the line is mostly arrow order, so the big board looks scary and plays gentle. Only L60 and L100 earn the boss name.

**4. Tutorials and teaching levels, solvable without boosters: yes (all solved, none needs more than the bench).** Concerns:
- L4: seats 4/5, greedy only 53%, rand 77. The first real bench choice leaves one spare seat; the only tutorial where the obvious line can lose.
- L8 (dog teach): safe 63% is the lowest of L1-13, 5 pts under any neighbour; the lesson level is a mini-spike (the dog blocks, fail text matters). L11 curated "now" (seats 4/5, greedy 70) and L12 yarn teach (seats 4/5) both need 4 of 5 seats: three tight levels in a row 11-12 after L10, L13 at 1 seat.
- L41 / L55 as above (teach levels that are hard). L61 spring teach: safe 33, greedy 0 (obvious line loses). L81 swivel teach: safe 60, greedy 0. The generator pins teach levels to "gentle" band (pAbsorb 0.6, detourP 0.2) but not to a solvability floor for novices.
- L7 (fold) needs 0 seats, L10 needs 0 seats: free wins, no lesson on the bench at all (fine as breathers, but they teach nothing).

**5. Obvious-line traps (greedy 0%)**: L22, 30, 41, 57, 60, 61, 69, 71, 73, 81, 88. By design the traps ("a tempting tap that loses") but 11 levels in a row of the same flavour (greedy 0-13 vs safe 13-60) means the novice loses with a rule that works 100% on the other 85 levels. Fine if cadence is meant, but it clusters at L57-L73 (6 of 17 levels).

**6. Too lax from L15** (seats needed <= 1, so the bench barely matters): L20B, 38, 40B, 43, 52, 53, 59, 67, 68, 80B, 83, 91, 96. L52 and L87 are "hard" and 100% safe-win.

## Proposed changes for a FUTURE board revision (ranked)
Boards change => new dare revision digit: bump `BOARD_REV` 8 -> 9 in src/core/curated.js, add a `boardOf` branch (`rev >= 9 && R15[n]` or a generate schedule 4 gate), extend `linkRev(n)` so a link made on a changed level returns 9 and every other level keeps its 7/8 digit, and teach src/kit/dare.js the new token digit (scripts/check-dare.mjs must still prove old tokens open the old board). Keep changed levels in an explicit list (like R14) so unchanged levels stay byte-identical.

1. **Retune L30 and L51 down** (safe 3% -> about 35-50%): same size, less deep dependency / fewer late traps. Cheapest gain: single worst spikes.
2. **Make the teach levels gentle for real: L41, L55 (and L61, L8)**: re-draw with a safe% floor of about 50 and seats <= 3, so the new rule is the only hard thing. Today the mystery and frozen lessons are the hardest levels around them.
3. **Fix the L14-L19 cliff**: ease L15 (hard) and L17-L19 to 45-60%, or add a medium step at L14-16; the first hard slot should be about 40-50% after a 100% L13.
4. **Make hard slots bite and breathers breathe**: L52 and L87 (100%) and L25 (70), L67 (77), L96 (73) should land at about 15-30% safe, the levels after them at about 60%+. Today "hard" has no signal.
5. **Re-tune bosses L20, L40, L80 to the L60/L100 level** (target safe 15-30%, seats 3+): L20 and L40 should need 2-3 seats, not 0-1. Keep bench 4 at L40+; the boss band is not raising the dead-tap floor. Combine with the per-boss rules noted in the GPT review (#7).
6. **Add a real ramp L21-L100**: today seats and safe% are flat. Target safe% drifting 55 -> 30 across L21-L100 with the valleys at breathers (about 10 levels each) and seats-needed rising 2 -> 3+; spread the L41-L71 cluster of ten sub-17% levels with at least one 55%+ level in every four.
7. **Tight 4/5 clusters L11-L12**: pull one of L11 / L12 to 3 seats so there are not two tight levels in a row right after the curve starts.
8. **L7 / L10** (0 seats needed): optional; add one spare bench decision so they lead into L8 / L11.

Low-risk bonus (no new rev): put the safe% / seats columns above into scripts/check-core.mjs as a soft report so a future generator retune can be checked against the same gates (teach levels safe >= 50, boss seats >= 2, no two safe <= 15 levels adjacent).

Probe script kept outside the repo ($TEMP/lc/diff.mjs); say if you want it moved to scripts/ after the merge.
