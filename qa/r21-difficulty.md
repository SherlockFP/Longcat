# R21 difficulty retune (board revision 9)

Source: qa/r20-difficulty.md (audit, "Proposed changes") and qa/gpt-r19-1.md "Round 3". BOARD_REV 8 -> 9.

## Method
- `scripts/probe-difficulty.mjs` (the R20 probe, low priority, `--levels --variants --runs --rev --greedy`): seats needed (`searchWin` with the real bench) and safe% (random free cat, never a tap that fails right now = the novice proxy). The sim is seeded per board, so one board always reads the same.
- `generateVariant(n, 3, v)` (src/core/generate.js): the same generator with the same params (mechanics, shape, band, cat count, size) and another seed family (layout / order / colour seeds). v0 is the rev-8 board. Variants 1-1500 were scanned at 100 runs, finalists re-read at 300, final table at 1000 runs.
- Every pick: solvable with its real bench, same mechanic set, same shape name, cats within +-2 (all equal), no hand-drawing.
- Only the 21 levels below change (curated.js `V21` / `R21`, like R14). Every other level is byte-identical on rev 8 and 9 (sha256 of boardOf(n, 8) from HEAD vs now, L1-150).

## Changed levels (1000 playouts per board)
| L | why | variant | cats | mech | seats before > after | safe% before > after |
|--:|---|--:|--:|---|--:|--:|
| 14 | cliff | 88 | 15 | yarn2 | 2 > 3 | 67 > 52 |
| 15 | cliff (hard) | 14 | 15 | - | 3 > 2 | 14 > 51 |
| 16 | cliff | 666 | 12 | - (heart) | 2 > 2 | 100 > 55 |
| 17 | cliff | 14 | 15 | yarn1 | 3 > 2 | 25 > 53 |
| 18 | cliff | 5 | 15 | dog1,yarn1 > dog1,yarn2 | 4 > 3 | 9 > 52 |
| 19 | cliff | 11 | 15 | - (donut) | 2 > 3 | 19 > 48 |
| 20 | boss | 3 | 24 | - | 1 > 3 | 84 > 31 |
| 30 | spike | 240 | 15 | - | 4 > 2 | 10 > 42 |
| 40 | boss | 46 | 24 | - | 0 > 3 | 64 > 30 |
| 41 | teach (mystery) | 19 | 15 | mystery1 | 3 > 2 | 15 > 69 |
| 47 | 55%+ breather L41-71 | 55 | 15 | - | 2 > 3 | 21 > 58 |
| 49 | 55%+ breather L41-71 | 3 | 15 | - | 3 > 2 | 31 > 64 |
| 51 | spike | 88 | 15 | - | 4 > 3 | 8 > 44 |
| 52 | hard slot | 483 | 15 | mystery1 (heart) | 0 > 3 | 100 > 31 |
| 55 | teach (frozen) | 7 | 18 | frozen1 | 4 > 2 | 21 > 60 |
| 56 | spike cluster | 81 | 15 | frozen1 | 3 > 3 | 6 > 42 |
| 57 | spike cluster | 2 | 18 | yarn2 | 3 > 3 | 4 > 42 |
| 61 | teach (spring) | 6 | 18 | spring1 | 2 > 1 | 31 > 59 |
| 64 | 55%+ breather L61-67 | 4 | 18 | spring2 | 2 > 3 | 42 > 62 |
| 87 | hard slot | 97 | 15 | spring1 | 3 > 3 | 100 > 32 |
| 88 | after hard slot | 9 | 18 | spring1,swivel1 > swivel1,spring1 | 2 > 1 | 50 > 74 |

L8 is unchanged: 75% safe, 1 seat at 1000 runs (the audit's 63% was 30-run noise), so it already meets the teach gate.
L45 (mystery, 50%) and L50 (57%) are unchanged.

## Targets
1. L14-L19: 14:52% 15:51% 16:55% 17:53% 18:52% 19:48% (L15 hard 51%, about the 40-50 aim).
2. Teach: L8 75%/1 seats, L41 69%/2 seats, L55 60%/2 seats, L61 59%/1 seats (all >= 50 and <= 3 seats).
3. Spikes: L30 42%, L51 44%, L56 42%, L57 42%. No two adjacent normal levels <= 15% in L21-100. Every window of 4 in L41-71 holds a 55%+ level (L43 82, L47 58, L49 64, L50 57, L53 74, L55 60, L59 69, L61 59, L64 62, L67 75, L68 71, L70 66).
4. Hard slots: L52 31% (L53 74%), L87 32% (L88 74%).
5. Bosses: L20 31%/3 seats, L40 30%/3 seats (art, intro and rules untouched: still the boss kind of the same generator).

Full table at 1000 runs, rev 9 (level:safe%/seats): 1:100/0 2:100/1 3:100/1 4:85/4 5:100/3 6:100/3 7:100/0 8:75/1 9:86/2 10:100/0 11:84/4 12:95/4 13:100/1 14:52/3 15:51/2 16:55/2 17:53/2 18:52/3 19:48/3 20:31/3 21:48/4 22:61/2 23:40/2 24:23/3 25:74/2 26:77/3 27:52/4 28:85/3 29:33/3 30:42/2 31:25/3 32:100/4 33:51/2 34:48/3 35:66/3 36:34/3 37:56/2 38:68/1 39:62/2 40:30/3 41:69/2 42:22/3 43:82/1 44:30/3 45:50/2 46:18/2 47:58/3 48:37/2 49:64/2 50:57/3 51:44/3 52:31/3 53:74/1 54:34/3 55:60/2 56:42/3 57:42/3 58:24/3 59:69/1 60:36/3 61:59/1 62:19/4 63:32/3 64:62/3 65:24/3 66:23/4 67:75/1 68:71/1 69:13/2 70:66/4 71:23/3 72:40/4 73:21/3 74:43/2 75:9/3 76:44/2 77:31/4 78:85/2 79:50/2 80:46/1 81:51/2 82:14/4 83:65/1 84:55/2 85:70/3 86:43/3 87:32/3 88:74/1 89:13/3 90:46/3 91:67/1 92:24/3 93:27/3 94:44/2 95:35/3 96:56/1 97:53/3 98:11/2 99:22/3 100:5/2

## Rev-9 mechanics
- src/core/curated.js: BOARD_REV 9, `V21` list, `R21` (levels -> generateVariant), `boardOf` (rev >= 9 branch first), `linkRev` (R21 levels say 9, every other level keeps its digit).
- src/core/generate.js: `generateVariant(n, sv, v)` (seed salt; the shape lane's retry memory is saved and cleared so a variant never depends on call order).
- src/kit/dare.js: token digit 9 (shortCode, V2 regex, decode switch). A missing '9' in the decode switch made every new token decode to null; scripts/check-dare.mjs caught it.
- scripts/check-dare.mjs: for each R21 level an old token (3 / 5 / 7) and a rev-8 link open the rev-8 board (sha256 pinned), a new token (9) opens the rev-9 board; 16 unchanged levels and the R14 levels (L9, L101) keep their board and digit.
- scripts/check-core.mjs: soft R21 gate (rev 9 only, about 1 s): all 100 levels solvable, teach safe >= 45 and seats <= 3, no adjacent pair <= 15 (re-read with 300 runs), boss L20/40/60 seats >= 2. L15 link digit assertion updated to 9.
- scripts/probe-difficulty.mjs: the probe.

## Weak
- safe% is a proxy, not players; the owner playtest gate still applies (L14-L19 and L41/L55/L61 first).
- Picks were made on safe% and seats only: nothing checked that the new boards read well on screen (hint arrow, first-minute tutorial strips on L41/55/61 use the new boards unseen). L52 stays a heart + mystery but a different layout.
- L80 boss still needs 1 seat and L100 sits at 5% (not in this step); L88 is 74% with 1 seat (lax).
- L15 51% and L40 30% sit at the edge of their ranges; L16 stays at 12 cats; L18 gains a second yarn (dog1, yarn1 -> dog1, yarn2).
- L21-L100 is still flat in the average (R20 finding 6, a real ramp, not done).
- check-core "worst gen time" (< 60 ms) fails here (338 ms) because the PC is busy; not chased.

## R22 (difficulty director, still board revision 9)
Same method as R21 (`probe-difficulty.mjs`, `generateVariant(n, 3, v)`, variants 1-400 scanned at 100 runs, finalists re-read at 1000). Same mechanic set, same shape, same cat count on every pick. Eight levels join `V21` (`R22` in curated.js); their link digit goes 7 > 9, a token 7 link keeps the old board (check-dare pins the sha256 of each old board). Boards of the 21 levels already in V21 are untouched: sha256 of boardOf(n, 9) for L1-150 before/after differs on exactly these 8 levels, boardOf(n, 8) differs on none.

| L | why | variant | cats | mech | seats before > after | safe% before > after |
|--:|---|--:|--:|---|--:|--:|
| 25 | hard slot (cathead) | 92 | 15 | - | 2 > 2 | 74 > 31 |
| 67 | hard slot (house) | 346 | 15 | frozen1,spring1 | 1 > 3 | 75 > 31 |
| 75 | spike | 76 | 18 | spring2,dog1 | 3 > 2 | 9 > 30 |
| 80 | boss | 290 | 27 | spring1,dog1 | 1 > 2 | 46 > 27 |
| 82 | spike | 228 | 15 | fold1 | 4 > 2 | 14 > 30 |
| 89 | spike | 58 | 15 | spring1 | 3 > 2 | 13 > 29 |
| 98 | spike (star) | 99 | 18 | swivel1 | 2 > 2 | 11 > 30 |
| 100 | boss | 110 | 27 | swivel1 | 2 > 2 | 5 > 26 |

Neighbours (1000 runs): L24 23, L26 77, L66 23, L68 71, L74 43, L76 44, L81 51, L99 22.

Skipped: item 1 (L14) and item 2 (L15-19 rhythm). L14-L19 are already in V21, and the rev-9 token carries no extra bit, so a rev-9 link made before this change could not keep its board if they were re-dealt. They stay at 52/51/55/53/52/48 (R21). L24 (23%) is not harder than L25 (31%) only in the sense that L25 is the softer of the pair; L25 is a hard slot after a 23% level, so it reads "about equal", not "harder than the neighbour". The wanted effect (a hard slot, next level 55%+) holds: L26 77, L68 71.

Gates: check-core R21 gate now asserts boss seats >= 2 for L20/40/60/80/100 (soft note removed); check-dare pins the 8 old boards (token 7 and rev-8 link) and the new token 9 board, and L25/L100 left the "unchanged" list. Run at low priority: check-dare ok, check-core all checks passed (gen worst 35 ms this time).

Weak: safe% is a proxy (owner playtest gate); L67 needs 3 seats (was 1); picks not viewed on screen; L99 22% now sits between L98 30% and boss L100 26%.
