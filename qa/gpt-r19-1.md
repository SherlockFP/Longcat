# GPT-6.2 (Extra High, browser ChatGPT) review, R19 (2026-12-10)

Input: 14 phone frames (375x667) + R13-R17 notes. Four personas. Condensed by Claude.

| Presentation | Appeal | Juice | Fun | Retention | Virality | Overall |
|---:|---:|---:|---:|---:|---:|---:|
| 8.5 | 8.5 | 6.5 | 7.5 | 7 | 6.5 | 7.5 |

Persona scores: F2P 7.5, cozy 8, child 8, juice 6.5 (provisional: no motion/audio seen).

## Persona notes
- **F2P:** enough systems; stop adding horizontal content. Make "finish puzzle -> improve café" one continuous loop. Economy (coins, stars, lives, boosters, timers) risks being too complex. A visible $4.99 offer contradicts "no real-money backend". Win screen is a hierarchy problem.
- **Cozy:** café is the strongest asset but feels like an upgrade menu, not a living home. Cats need personalities, favourite furniture, spontaneous activities; each resident should feel like a character. Failure should feel forgiving. Map has too many destinations/notifications.
- **10-year-old:** loves long cats, talking cats, the fluffy boss. Confused by: why a cat can't move, two cats stuck together (pair), what happens when cushions fill. Wants: pet cats, name them, silly hats, rainbow cat from a chest. Doesn't care about times/records. Too many buttons.
- **Juice:** anticipation (crouch, ear wiggle, stretch before launch); impact (carrier bounce, thump, tiny stars, latch sound on landing); chain escalation (x5 must feel far bigger than x2); failure (blocked cat bumps, compresses, reacts; no silent rejected input). Every tap: immediate, understandable, emotional response. Localised shake for big moments only.

## Missing vs top-20
Signature animation; authored difficulty curve; emotional attachment to individual cats; effortless readability; memorable victory moments; meaningful cosmetics; share-worthy moments; real-device balancing.

## Ten changes to reach 9+ (ranked)
1. **Cat movement as the signature:** anticipation, sequential stretch, curved move, recoil, carrier landing; layered sound + haptics. Accept: feedback < 100 ms on every valid tap; no dropped input in six rapid taps; reduced motion works.
2. **Puzzle readability:** preview exit direction, destination, seats needed; mother/kitten distinct when parked. Accept: L9 shows two linked occupied seats; bench capacity matches fail message; every carrier colour has a distinct symbol.
3. **Engineer the first 20 minutes:** instant satisfaction -> decisions -> café build -> resident arrival -> boss reward. Accept: 4 of 5 first-time playtesters finish onboarding unaided and continue after the first café build.
4. **Puzzle depth, not more mechanics:** mix chain boards, tight planning boards, recovery levels; no consecutive frustration spikes. Accept: solver validates every board; tutorials solvable without boosters.
5. **Café as a living home:** petting, naming, favourite activities, resident-specific animations, furniture interactions. Accept: each starter resident has 3 distinct interactions; building furniture visibly changes the room and unlocks an activity.
6. **Simplify victories and hub:** one standout achievement, rewards, café progress, Next; secondary stats/sharing in expandable details. Accept: no overlap/clipping at 320x568 and 375x667, TR and Bigger Text included.
7. **Bosses with personalities:** distinct telegraphed rules, surrender animations, unique reward reveals. Accept: first three bosses differ in rules, intro cues, defeat reactions.
8. **Trustworthy rewards:** remove fake purchase offers; hide unavailable ads; 100-level progression possible without money.
9. **Share funny moments:** auto replay clips of big chains, funny fails, boss wins. Accept: challenge opens the identical board; old tokens work; export in <= 2 taps.
10. **Real quality gate:** local instrumentation, perf tracking, consented funnel export; real Android/iOS. Accept: p95 <= 20 ms on a mid-range phone; no lost progress on reload.

Final: stop expanding features; focus on cat movement, readability, emotional attachment, progression pacing.

## Round 2 (after R19 build): overall 7.5 -> 8

| | R1 | R2 |
|---|---:|---:|
| Presentation | 8.5 | 8.5 |
| Appeal | 8.5 | 9 |
| Juice | 6.5 | 8 |
| Fun | 7.5 | 8 |
| Retention | 7 | 7.5 |
| Virality | 6.5 | 7 |
| Overall | 7.5 | 8 |

Personas: F2P 8 (win screen still busy; zero lives + 25 min timer kills momentum; is L30-100 fun?), cozy 8.5, juice 8 (chain banner, order bubble and tutorial strip can occupy the board at once: coordinate effects).

Next eight (ranked):
1. Difficulty curve audit L1-100 (solver; tutorials solvable without boosters; no spikes).
2. Signature finale: last cat's big leap, carrier closes, cats celebrate, win card arrives in rhythm (0.8-1.2 s, tap to skip).
3. Bench clarity: displayed capacity always matches state (the fail text said 4 seats vs 5 default), pairs, carrier order.
4. Autonomous café: residents sleep/eat/explore furniture/interact (3 activities + 2 furniture interactions each).
5. Practice mode at zero lives (no duplicate rewards).
6. Notification director: one message at a time; never cover cats, carriers or buttons at 375x667 and 320x568.
7. 12+ chase-worthy collectibles (accessories, fur, animations) via baskets/milestones.
8. Viral chain highlights (two taps, deterministic board).

## Round 3 (after R20 build): overall 8 -> 8.5

| | R1 | R2 | R3 |
|---|---:|---:|---:|
| Presentation | 8.5 | 8.5 | 9 |
| Appeal | 8.5 | 9 | 9 |
| Juice | 6.5 | 8 | 8.5 |
| Fun | 7.5 | 8 | 8.5 |
| Retention | 7 | 7.5 | 8 |
| Virality | 6.5 | 7 | 7 |
| Overall | 7.5 | 8 | 8.5 |

Personas: F2P 8.5 (practice mode good; audit shows retention risk L15-19 and L41-71), cozy 9 (Mochi oversized vs furniture; big dialogue bubble covers progression info).

Difficulty audit (qa/r20-difficulty.md), top 3 board changes (needs board revision 9, old dare links keep old boards):
1. Smooth L14-19 (target safe-win 45-60%, L15 40-50%): early retention cliff.
2. Rebuild teaching levels L41, L55, L61, improve L8 (50%+, max 3 seats needed).
3. Remove spikes L30, L51 (3% safe-win), L56-57 cluster (35-50% for ordinary levels).
Use 300 sim runs per policy on revised boards.

Next six:
1. Difficulty director: rhythm of easy/tactical/hard/recovery; no adjacent normal levels below 15% safe-win; a 55%+ recovery board every 4 levels; legacy dare hashes unchanged.
2. Bosses mechanically memorable: 5 bosses with distinct rules, shown before first danger.
3. Collectible chase: 12 earnable collectibles, sets, equipped looks.
4. Forgiving recovery: after 2 fails a free contextual clue (solver-verified).
5. Café emotional memory: friendships, shared moments, memory album; fix furniture scale/layering; no dialogue over primary controls.
6. Real playtests + real-device perf (10 first-time players; p95 <= 20 ms).
Round-4 split suggested: balancing 40%, bosses 20%, collection/café 20%, playtest/perf 15%, polish 5%. Ceiling 9-9.5.

## Round 4 (after R21 difficulty wave): overall 8.5 (fun 8.5 -> 9, retention 8 -> 8.5)

Verdict: most difficulty concerns addressed; a ramp is emerging (decade safe-win ~95 / 62 / ... / 34 at 91-100).
Remaining curve issues: L13 -> L14 still 100% -> 52% (make L14 ~70%); L15-19 too uniform (alternate tactical + recovery); normal spikes L75, L82, L89, L98 at 9-14%; boss L80 46% too soft, L100 5% too harsh (both 20-35%); hard slots L25 and L67 easier than their neighbours. "Difficulty should have rhythm, not uniformity."
Next five: 1) finish the difficulty director (normals generally > 20%, teach > 50%, L80/L100 20-35%, legacy dare hashes unchanged); 2) five bosses with distinct rules, telegraphs, defeat animations; 3) collectible chase (12+); 4) café relationships + memory postcards (6 interactions, 3 friendships); 5) real playtests, real devices, p95 <= 20 ms, investigate gen-time outlier.
(The clue's text card it mentions was already removed: glow + arrow only.)
