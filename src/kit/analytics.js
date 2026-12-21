// Local analytics stub: console + counters in the save. Funnel = first time each milestone was reached (a timestamp, for D1/D7 style reads).
import { save } from './save.js';
import { now } from './clock.js';
import { playtest } from './playtest.js';
import { dayOf } from '../game/econ.js';

const NOW = /^(iap|shop_(pack|bundle|deal|cosmetic)|level_win|funnel_|retention_|street_|task_done|puzzle_clear|rush_win|show_board_win|memory_clear|resident_arrive|login_claim|life_)/;

export function track(name, props = {}) {
  const c = save.data.counters;
  c[name] = (c[name] || 0) + 1;
  // R27 perf: a commit stringifies the whole save; counters batch, money / wins / progression write at once
  if (NOW.test(name)) save.commit(); else save.commitSoon();
  playtest.rec(name, props); // R24: a no-op unless the opt-in playtest log is on
  if (import.meta.env?.DEV) console.log('[an]', name, JSON.stringify(props));
}

// R17 ad placements: one counter per placement and step (ad_offer_life, ad_accept_life, ad_complete_life,
// ad_nofill_life, ad_grant_life ...), kept local like every other counter
export const adEvent = (placement, ev) => track(`ad_${ev}_${placement}`);

// session-1 funnel milestones: l1, l3, first_resident, l10
export function funnel(step) {
  const f = save.data.meta.funnel;
  if (f[step]) return;
  f[step] = now();
  track('funnel_' + step, { session: save.data.meta.sessions });
}

// D1 / D7 / D30: the player opened the game on exactly that calendar day after the first open (R26: not "that day or
// later", so a single return on day 10 no longer counts as D1 and D7), checked on every app open
export function retention(t = now()) {
  const m = save.data.meta;
  if (!m.firstOpen) return;
  const days = dayOf(t) - dayOf(m.firstOpen);
  for (const [k, n] of [['d1', 1], ['d7', 7], ['d30', 30]]) {
    if (days === n && !m.ret[k]) {
      m.ret[k] = t;
      track('retention_' + k, { days });
    }
  }
}
