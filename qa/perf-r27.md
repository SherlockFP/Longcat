# R27 perf (review section 2, item 10)

Method: headless Chromium, iPhone 13 viewport (DSF 1), CDP Performance metrics over 8 s, CPU throttling x4, dev server,
level-70 save. Shared 4-core machine with other agents running, so busy % is noisy (two runs each, both listed);
the per-second counts and the profile are the reliable figures. Software rendering: busy % is not a phone number.

| screen | busy % before -> after | script % | style recalcs/s | layouts/s |
|---|---|---|---|---|
| L20 | 75 / 94 -> 59 / 71 | 12-16 -> 10-12 | 30-48 -> 38-41 (no clear change) | 12-13 -> 0 |
| L60 | 84 / 90 -> 52 / 67 | 15-17 -> 8-11 | 31-47 -> 36-43 (no clear change) | 13 -> 0 |
| hub | 10 / 12 -> 8 / 7 | 0.7 -> 0.7-0.9 | 10 -> 7 | 1 -> 0 |

Profile, L20/L60 over 8 s before: `get offsetParent` 710-920 ms + `getBoundingClientRect` 340-390 ms (the level clock's
dock() every 100 ms). After: both gone.

Changes
- Campaign levels show no stopwatch; the time is still recorded for Records. The clock DOM and dock() are deleted.
- HUD (polled every 250 ms) writes the DOM only when a value changes; same for the lives timer.
- Analytics counters batch through save.commitSoon (1.5 s); purchases, wins and progression commit at once; a pending
  write also flushes on visibilitychange:hidden and pagehide.

Left: drawQueueRest (src/game/game.js, board renderer) is now the top script cost on levels (~250 ms of 8 s);
style recalcs on levels come from running animations. Not measured on a physical phone.
