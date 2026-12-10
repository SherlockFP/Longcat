## 1. Soft launch

**No. Ready for a closed phone cohort.** Before opening traffic, fix the notice leak and the PWA update path that can reload an active puzzle. Fill the public privacy page’s date and contact fields. Verify the standalone build on iPhone and midrange Android, and collect first-session results. Current analytics are device-local totals, and the desktop generation check missed its 60 ms budget once at 262 ms. Web and dare checks passed. [PWA update code](/C:/Users/Admin/Documents/Msjelly/studio/long-cat-out/src/kit/pwa.js:34) · [Privacy page](/C:/Users/Admin/Documents/Msjelly/studio/long-cat-out/public/privacy.html:15)

## 2. Scores

| Presentation | Appeal | Juice | Fun | Retention | Virality | Overall |
|---:|---:|---:|---:|---:|---:|---:|
| 9 | 9.5 | 8.5 | 8.5 | 8 | 7 | **8.5** |

Juice is provisional from stills and implementation notes. The long cats, carriers and café give the game a recognizable identity.

## 3. Problems, ranked

1. **Messages obscure playable information.** L14’s order strip covers bottom-row cats, and L41’s lesson crowds the exit arrows. I reproduced `notice.reset()` promoting a queued order while clearing the screen, which can leak into the finale. [Notice director](/C:/Users/Admin/Documents/Msjelly/studio/long-cat-out/src/ui/notice.js:80)
2. **The first lives cliff survives the retune.** Simulated safe-win drops from 100% at L13 to 52% at L14, then stays at 48–55% through L19. Practice replays cleared boards while campaign progress still needs a life. [Difficulty audit](/C:/Users/Admin/Documents/Msjelly/studio/long-cat-out/qa/r21-difficulty.md)
3. **The win card makes players sort rewards.** L6 has a timer, basket drop, chain badge, replay, share nudge and café progress before Next. “Build!” beside “one more win” muddles what’s affordable.
4. **Sharing has two starts.** The thumbnail and Dare button lead to different flows. The deterministic dare is worth sharing, but delivery through phone messaging apps remains unverified.
5. **The character polish is uneven.** Mochi dwarfs the stools, the café toast covers the build area, and the chef’s spoon crosses his eyes during the surrender gag.

## 4. Six one-day changes

1. **Reserve space for notices.** Size the board with a fixed message lane and clear queued notices before hiding the active one. **Accept when** L14 and L41 notices clear cats, arrows and controls at 320×568 and 375×667 in EN/TR with Bigger Text, and finale reset leaves zero notices.
2. **Add one guided recovery on L14–19.** After two losses on a level, offer one free retry with the existing solver glow, even at zero lives. **Accept when** it works once per level, rewards pay once on clear, and existing dare hashes match.
3. **Rebuild the win card around one next action.** Show one achievement, one reward row and one primary button. On the first affordable café build, route Build to the exact upgrade. **Accept when** Next or Build fits without scrolling at 320×568 and Build opens the item it names.
4. **Make the playable dare the share action.** Use the existing direct-link flow and put clip export behind it as an option. **Accept when** iMessage and WhatsApp recipients open the same board and goal and can start in one tap from the landing screen.
5. **Apply PWA updates at Home.** Defer reload while a puzzle or result is open. **Accept when** a staged deploy preserves the active attempt, saved rewards survive the subsequent update, and the updated build starts offline.
6. **Add an opt-in playtest export.** Capture per-level attempts, bench failures, clue use, first café build, dare handoff and frame timing. **Accept when** ten first-time phone testers can export those events and the run reports p95 frame time against a 20 ms target.