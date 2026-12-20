# R26 perf: first load, menus that idle, a lighter public/

Probe: `node scripts/perf-r26.mjs load <origin>` (production build: `npx vite build && npx vite preview`) and
`node scripts/perf-r26.mjs run <origin>` (vite dev, needs `window.__qa`). Playwright Chromium headless, iPhone 13
profile (390 wide, DPR 3), CPU x4 (`Emulation.setCPUThrottlingRate`). Load runs use Lighthouse "slow 4G" (150 ms RTT,
1.6 Mbps down) on a fresh profile; medians of 3. Before = `HEAD` of this branch's base (ff193f9), built and served side by
side with the after build on the same machine.

## Results

### Cold first visit (new player, lands on L1), slow 4G + CPU x4

| | before | after |
|---|---:|---:|
| first contentful paint | 1.36 s | 1.36 s |
| L1 board takes taps (loader gone, HUD on) | **12.7 s** | **5.1 s** |
| bytes until then | 2137 KB (103 requests) | 747 KB (30 requests) |
| of which images | 1815 KB | 425 KB |
| service worker install download | 485 files, 17.2 MB | 12 files, 1.1 MB (the rest fills in afterwards, one file at a time) |

### Cold visit of a returning player (save at L20, caches wiped: lands on the café hub)

| | before | after |
|---|---:|---:|
| hub on screen | 12.0 s | **4.3 s** |
| bytes until then | 2146 KB | 633 KB |

### Steady state, CPU x4, 4 s per scene (median of 3 runs)

main-thread busy % / style recalcs per s / style ms per s / script ms per s / board frames drawn per s

| scene | before | after |
|---|---|---|
| café hub | 21% / 61 / 74 / 12 / 0 | **6% / 9 / 24 / 6 / 0** |
| shop sheet | 27% / 61 / 121 / 15 / 0 | **8% / 12 / 41 / 6 / 0** |
| Residents | 85% / 10 / 5 / 157 / **41.5** | **2% / 5 / 2 / 3 / 0** |
| L1 idle | 98% / 14 / 47 / 83 / 33.5 | 98% / 12.5 / 43 / 77 / 33.8 |
| L60 idle (boss) | 96% / 66 / 85 / 72 / 28.8 | 96% / 63 / 88 / 74 / 28.5 |

The board scenes are unchanged on purpose (R10/R11/R16 already tuned them). Headless Chromium here has no GPU, so its 2D
canvases are software and ~75% of an idle board's main thread is `Commit` (copying canvas pixels to the compositor);
a phone with GPU canvas does not pay that. L60's 63 restyles/s are the boss frame's `bfGlow` (box-shadow, 4 runs, then it stops).

### Build

| | before | after |
|---|---:|---:|
| public/ | 17 MB | 13 MB |
| dist/ | 18 MB | 14 MB |
| JS (gzip) main / content / puzzles / pixi (lazy) | 176 / 44 / 31 / 72 KB | 176 / 44 / 31 / 72 KB |

## What was slow

1. **The first board waited for 84 preloaded images.** `assets.js` loaded every colour's art (48 files) plus 26 fallbacks the
   r7 renderer never draws (r1 and v2 heads, kittens, v2 carriers and cushion, teal tile, ui_*.webp as canvas images)
   before L1 could take a tap. L1 is all orange. The four pack rooms (300 KB, `content.js preload`) downloaded at the
   same time, for levels 61+.
2. **The service worker precached all of dist (485 files, 17 MB)** right after the first load, on a phone's data plan.
   Also: module scripts missed its cache on hosts that send `Vary: Origin` (vite preview), so offline start failed there
   (`npm run qa:production`-style test: the original build stuck on the loader offline in this environment).
3. **Menus never let the main thread rest.** The game loop asked for a frame every vsync even under the café hub (it
   skipped the draw). Any rAF loop makes the browser run a main frame, and each one restyled every CSS-animated element
   (pulse, idle7, craneSwing, hmBob, bmBob): ~61 style recalcs a second for transform-only, compositor animations.
   Measured on a bare page: a transform animation costs 0 restyles/s alone, 60/s next to an empty rAF loop.
4. **Residents, Shop-over-Residents, Quests, Settings drew the board underneath at 35-41 fps.** The cover check only
   knew linear gradients; their `.cafe-bg` is a (fully opaque) radial gradient. Residents: 85% busy at x4.
5. ~4 MB of files nothing references.

## What changed

- `src/game/assets.js`: preloads only the art the board draws (58 files, fallbacks dropped with their derived canvases
  and the dead `head_ginger`). `loadAssets(progress, colors)` waits only for the first board's colours (L1-3: from
  `boardOf`, the café hub: none) and loads the other colours right after. `artFor(board)`: while a board's colour is still
  on the way (very slow first visit), `perf.js` hides the board layers and skips its frames, and `game.js onPointer` takes
  no taps, so no frame ever shows stand-in art or a stale board. `booted` promise: the pack rooms (`ui/content.js`) now
  load after the first screen's art.
- `vite.config.js` service worker: install precaches the shell (page, entry JS/CSS, fonts, manifest, icons). Runtime
  cache for everything fetched; the page posts its own resource list (`pwa.js`, at load and when hidden) so art loaded
  before the worker took over is cached from the HTTP cache; then the worker fills the remaining files one at a time,
  skipped on Data Saver / 2G / 3G. `ignoreVary` on matches. Never caches a 206 or an error response.
- `src/game/perf.js` + `game.js`: a covered demo board returns gate 3 and the loop sleeps (no rAF) until a `#ui`
  mutation or a 500 ms poll wakes it. The cover check accepts radial gradients without transparency. Hub to Play: the
  board's first frame comes as fast as before (median of 2: 0.50 s vs 0.47 s click-to-frame incl. waits).
- `game.js` DPR: capped at 2 (as before) and at a ~3 M device-px budget per layer: phones unchanged (390x844 and
  430x932 stay at 2), an iPad Pro column (768x1366) draws at 1.5 instead of 2.
- Deleted (no reference in src, data, index.html, scripts or the manifest, dynamic name patterns checked:
  `room_${id}_bare` but no `_shell`, `res7_` but no `res_`, `cafe_*` from cafe.json, `v2/`+file only for cafe.json
  sprites): `assets/icon-1024.png`, `assets/icon-512.png`, `v2/app_icon_1024.png`, `v2/app_icon_512.png`, `bg_room.jpg`,
  `tail_orange.webp`, the four `ui_*.png` duplicates, the six r1 `head_*.webp`, `kitten_red/blue.webp`, `bg_teal.webp`,
  24 `v2/res_*.webp`, `v2/ui_medal.webp`, `v2/head_orange_sleepy.webp`, `v2/carrier_open/closed.webp`,
  `v2/cushion.webp`, `v2/obst_ice.webp`, 5 `r7/room_*_shell.webp`, `r7/guest_doorstep.webp`, `r7/badge_honey.webp`
  (56 files, 4.1 MB). `logo_b.webp` stays (scripts/store-shots.mjs).

## Checked

- `npm run check` passes.
- Screens identical before/after at DPR 1 (L1, L30, hub, Residents, L121 starry pack room): pixel diffs only where
  idle animations were at a different phase.
- Production offline (qa-fast `production` flow replayed with playwright): L1 cleared by touch, network off + HTTP
  cache off, reload: L2 board, its blue art and Fredoka from the worker. A cold hub session, offline reload, Play L20:
  the boss card, the board art and the booster icons all from the worker.
- Slow art (other colours delayed 6 s by a route): L1 plays at once; `level(30)` right away shows the HUD over the
  plain background for ~5 s (no frames, taps ignored), then the full board.

## Not done / risks

- No image recompression: every webp is already lossy (~q85-90); q80 re-encodes save 15-20% at a generation of loss,
  and nothing left on screen is far larger than its on-screen size x2 (bg 1024x1536 covers a 780x1688 DPR-2 phone,
  carriers 384 px for ~240 device px). Desktop-only `look-desk-*.webp` (2400x1350, 870 KB) load only on wide screens.
- No more code splitting: main.js / game.js / ui.js are 70% of the 176 KB main chunk and wired through `init()`
  calls; the next candidate would be `kit/clip.js` + `kit/qr.js` (share clip, ~10 KB gz) behind the win card.
- A player who opens the Shop in the first seconds of a cold hub visit on a very slow network may see its carrier
  previews without art until it is reopened (they draw once; the art is loading in the background).
- Offline after a first visit on Data Saver / 2G / 3G: only what that session loaded is cached (the board, the HUD,
  the screens seen), not every hub area.
- Real low-end Android timing is still unmeasured; headless here is software-canvas only.
