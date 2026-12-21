// Economy and long-term systems (DESIGN-V2 section 5). Pure functions over the save data `d` and a caller-supplied `now` (ms),
// so they are testable in node. The caller passes the rollback-guarded clock (src/kit/clock.js).
import { EVENT_THEMES } from '../../data/events.js';
import { hashSeed } from '../core/rng.js';

export const MAX_LIVES = 5;
// R27: lives gate from a fixed level, never from café actions (a player who welcomes Mochi is never worse off than one who does not)
export const LIFE_FROM = 16;
export const lifeGateAt = (n) => n >= LIFE_FROM;
// R27: automatic bench seats (Purr Streak, café perk, shop cushion) total at most +1 per level. Authored boards (tutorials,
// curated set pieces: core/curated.js isAuthored) get none. Priority: the earned streak seat (the perk then turns into a
// free Hint, once per level), the free perk, the paid cushion (kept in stock while a free seat is on).
export function autoSeat({ authored, streak, cushion, perk }) {
  if (authored) return { seat: null, perkHint: false };
  const seat = streak ? 'streak' : perk ? 'perk' : cushion ? 'cushion' : null;
  return { seat, perkHint: !!perk && seat !== 'perk' };
}
export const REGEN_MS = 25 * 60 * 1000;
export const DAY_MS = 86400000;
export const INTERSTITIAL_GAP_MS = 3 * 60 * 1000;
export const FIRST_SESSION_MS = 5 * 60 * 1000;
export const INTERSTITIAL_FROM = 8;
export const HARD_FROM = 15; // first level that can be hard
export const LIFE_REFILL_COST = 300;
export const SEAT_COSTS = [120, 200, 300]; // the n-th paid seat within one level
export const SEAT_COST = SEAT_COSTS[0];
export const seatsCost = (bought, n) => { let c = 0; for (let i = 0; i < n; i++) c += SEAT_COSTS[Math.min(bought + i, SEAT_COSTS.length - 1)]; return c; }; // R26: n seats bought on one lost bench

export const dayOf = (now) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / DAY_MS);
export const dayStart = (day) => { // local midnight of a day number, in ms
  const approx = day * DAY_MS;
  return approx + new Date(approx + DAY_MS / 2).getTimezoneOffset() * 60000;
};

export function grant(d, r) {
  if (r.coins) d.coins += r.coins;
  for (const k of ['hint', 'scoop', 'undo']) if (r[k]) d.boosters[k] += r[k];
}

// ---- lives ----
export function livesTick(d, now) {
  const L = d.lives;
  if (L.n >= MAX_LIVES) { L.n = MAX_LIVES; L.t = 0; return; }
  if (!L.t || L.t > now) L.t = now; // repair, or a timer stamped in the future (clock rollback): no free time, no lockout
  const gain = Math.floor((now - L.t) / REGEN_MS);
  if (gain > 0) {
    L.n = Math.min(MAX_LIVES, L.n + gain);
    L.t = L.n >= MAX_LIVES ? 0 : L.t + gain * REGEN_MS;
  }
}
export function lives(d, now) { livesTick(d, now); return d.lives.n; }
export function livesMs(d, now) { // ms until the next life, 0 when full
  livesTick(d, now);
  return d.lives.n >= MAX_LIVES ? 0 : Math.max(0, d.lives.t + REGEN_MS - now);
}
export function loseLife(d, now) {
  livesTick(d, now);
  if (d.lives.n <= 0) return false;
  if (d.lives.n >= MAX_LIVES) d.lives.t = now;
  d.lives.n--;
  return true;
}
export function addLife(d, n = 1) {
  d.lives.n = Math.min(MAX_LIVES, d.lives.n + n);
  if (d.lives.n >= MAX_LIVES) d.lives.t = 0;
}
export function refillLives(d) { d.lives.n = MAX_LIVES; d.lives.t = 0; }

// ---- Purr Streak: 3 first-try wins -> next level starts with a Hint + a bench seat; 5 -> also a Scoop. A loss resets it. ----
export function purrWin(d, firstTry) {
  const p = d.purr;
  if (!firstTry) { p.n = 0; return; }
  p.n++;
  if (p.n >= 5) { p.pend = 2; p.n = 0; } else if (p.n === 3) p.pend = Math.max(p.pend, 1);
}
export const purrLoss = (d) => { d.purr.n = 0; };
export function purrConsume(d) { const k = d.purr.pend; d.purr.pend = 0; return k; } // 0 none, 1 hint+seat, 2 hint+seat+scoop
export const purrGoal = (d) => (d.purr.n < 3 ? 3 : 5);

// ---- daily tasks (3 a day) + chest ----
export const TASK_POOL = [
  { id: 'carriers', ev: 'carrier', need: 10, coins: 15 },
  { id: 'wins', ev: 'win', need: 3, coins: 15 },
  { id: 'hard', ev: 'hard', need: 1, coins: 25 },
  { id: 'cats', ev: 'cat', need: 50, coins: 20 },
];
export const CHEST = { coins: 40, scoop: 1 };
export const taskDef = (id) => TASK_POOL.find((x) => x.id === id);

export function questsRoll(d, day) {
  const q = d.quests;
  if (q.day >= day) return false; // same day, or the clock went back: keep the current list
  let s = (day * 2654435761) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const pool = TASK_POOL.filter((x) => x.id !== 'hard' || d.level > HARD_FROM).map((x) => x.id);
  const pick = [];
  while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  d.quests = { day, list: pick.map((id) => ({ id, p: 0, c: 0 })), chest: 0 };
  return true;
}
export function questEvent(d, ev, day, n = 1) {
  questsRoll(d, day);
  let hit = false;
  for (const x of d.quests.list) {
    const def = taskDef(x.id);
    if (def && def.ev === ev && !x.c && x.p < def.need) { x.p = Math.min(def.need, x.p + n); hit = true; }
  }
  return hit;
}
export const taskDone = (x) => !!taskDef(x.id) && x.p >= taskDef(x.id).need;
export function questClaim(d, id, day) { // -> coins paid, 0 when not claimable (no double pay)
  questsRoll(d, day);
  const x = d.quests.list.find((y) => y.id === id);
  if (!x || x.c || !taskDone(x)) return 0;
  x.c = 1;
  const c = taskDef(id).coins;
  d.coins += c;
  return c;
}
export const chestReady = (d) => !d.quests.chest && d.quests.list.length > 0 && d.quests.list.every((x) => x.c);
export function chestClaim(d) {
  if (!chestReady(d)) return null;
  d.quests.chest = 1;
  grant(d, CHEST);
  return CHEST;
}

// ---- 7-day login calendar (a missed day restarts it); day 7 unlocks the nearest resident outfit (main.js, live.giftOutfit) ----
export const LOGIN_REWARDS = [
  { coins: 20 }, { coins: 10, hint: 1 }, { coins: 40 }, { scoop: 1 }, { coins: 60, undo: 1 }, { coins: 30, hint: 1, scoop: 1 }, { coins: 100, scoop: 1, outfit: 1 },
];
export function loginState(d, day) { // -> { avail, idx }: idx = today's reward when avail, else the count already claimed this cycle
  const g = d.login;
  if (g.last >= day) return { avail: false, idx: g.idx };
  const idx = g.last === 0 || day - g.last > 1 || g.idx >= LOGIN_REWARDS.length ? 0 : g.idx;
  return { avail: true, idx };
}
export function loginClaim(d, day) {
  const s = loginState(d, day);
  if (!s.avail) return null;
  d.login.idx = s.idx + 1;
  d.login.last = day;
  const r = LOGIN_REWARDS[s.idx];
  grant(d, r);
  return r;
}

// ---- weekly Cat Show: the week clock and its theme (the boards, medals and stamps live in live.js) ----
export const THEMES = EVENT_THEMES;
export const weekOf = (day) => Math.floor((day + 3) / 7); // weeks start Monday
// R26: the Daily's three candidate levels for a day (dailyPick keeps the best). Below L120 they come from the
// player's own band (the level rounded down to 5): within [max(5, L-25), max(12, L-1)] for every level of the band, so
// friends at a similar level share the board. From L13 on that is a board the player has beaten (a replay); below L13 it
// can be a level up to L12, ahead of the player, so a board showing a piece the band has not been taught yet is left out
// (ok). From L120 on: the L100-499 pool.
// R27 (qa/codex-r26-rescore.md P0): the old +7-a-day step cycled 3 fixed candidates in a 21-level band, so one board won
// every day. Now odd days take odd levels, even days even ones (the Daily is never yesterday's board, even when the
// player's band changed overnight), and the days of one parity walk a hashed shuffle of that half three levels at a time,
// a fresh shuffle each lap: every level of the band is a candidate within a few days, so the best-scored few cannot win
// every day.
export function dailyCands(day, level, ok = () => true) {
  if (level >= 120) return [0, 1, 2].map((i) => 100 + ((day * 3 + i) % 400));
  const b = level - (level % 5);
  const all = [];
  for (let n = Math.max(5, b - 21); n <= Math.max(12, b - 1); n++) if (ok(n)) all.push(n);
  const half = all.filter((n) => n % 2 === day % 2);
  const pool = half.length ? half : all;
  if (pool.length <= 3) return [pool[Math.floor(day / 2) % pool.length]]; // a small pool (beginners) rotates, not best-of-all every day
  const k = Math.floor(day / 2), laps = Math.ceil(pool.length / 3), lap = Math.floor(k / laps), g = k % laps;
  const perm = pool.map((n) => [hashSeed('daily', lap, n), n]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  return [0, 1, 2].map((i) => perm[(3 * g + i) % perm.length]);
}
// the first level that shows each piece (check-econ holds this against the boards); a band below it never gets one
export const DAILY_TAUGHT = { fold: 7, dog: 8, yarn: 12 };
const taught = (bd, b) => (!(bd.folds || []).length || DAILY_TAUGHT.fold < b) && (bd.objs || []).every((o) => (DAILY_TAUGHT[o.kind] ?? 0) < b);
// the daily puzzle is curated: of the day's candidates, the board whose winning line holds the most decisions (bench
// chains, whole-carrier chains, lose-later traps, as measured by search.js decisions()) is kept; a hand-built set piece
// carries its own score (core/curated.js setPiece). boardAt(n) = the board
// startLevel plays (lesson and re-dealt boards differ from generate(n))
export function dailyPick(day, level, boardAt) {
  const b = level - (level % 5);
  let best = 0, bs = -1;
  for (const n of dailyCands(day, level, b < 13 ? (n) => taught(boardAt(n), b) : undefined)) { // from L13 every candidate is below the band
    const m = boardAt(n).meta;
    const s = m.dailyScore ?? 3 * (m.chains || 0) + 4 * (m.chain3 || 0) + 2 * (m.late || 0) + (m.traps || 0) + (m.band ? 2 : 0);
    if (s > bs) { bs = s; best = n; }
  }
  return best;
}
// R27: paint on the Daily (main.js startLevel) reads as a trick to a beginner: never below L10, one day in three below L40
export const dailyPaint = (day, level) => level >= 40 || (level >= 10 && day % 3 === 0);
export const themeOf = (week) => EVENT_THEMES[((week % EVENT_THEMES.length) + EVENT_THEMES.length) % EVENT_THEMES.length];
export function showRoll(d, day) {
  const w = weekOf(day);
  if (d.show.week >= w) return false; // same week, or the clock went back
  d.show.week = w;
  return true;
}
export const showEndsMs = (day, now) => Math.max(0, dayStart((weekOf(day) + 1) * 7 - 3) - now);
export const earnedDecor = (d) => Object.keys(d.show.decor); // theme ids: the café hangs one rosette per theme on its wall (gold on both Show boards of a week)

// A session on a wrong device date can leave day / week stamps in the future. The clock guard (kit/clock.js) only
// pins now() to at most 2 days ahead, so once the date is fixed these stamps would freeze the login calendar, the
// daily tasks, the weekly show and the daily streak until real time caught up. Pull them back to today.
export function clampAhead(d, day) {
  let hit = false;
  if (d.login.last > day) { d.login.last = day; hit = true; }
  if (d.quests.day > day) { d.quests.day = day; hit = true; }
  const w = weekOf(day);
  if (d.show.week > w) { d.show.week = w; hit = true; }
  for (const k of ['last', 'doneDay']) if (d.daily[k] && +d.daily[k] > day) { d.daily[k] = String(day); hit = true; }
  if (+d.cafe.hintDay > day) { d.cafe.hintDay = String(day); hit = true; }
  return hit;
}

// ---- ads: after a win only, from level 8, 1 per 3 min, none in the first 5 minutes after install, none right after a rewarded ad ----
export function interstitialOk(d, level, now) {
  if (d.ads.removeAds || level < INTERSTITIAL_FROM) return false;
  if (d.meta.firstOpen && now - d.meta.firstOpen < FIRST_SESSION_MS) return false;
  if (now - (d.ads.lastReward || 0) < INTERSTITIAL_GAP_MS) return false;
  return now - d.ads.lastInterstitial >= INTERSTITIAL_GAP_MS;
}

// ---- R17 rewarded hooks ----
// a close loss: few cats were left on the board, so a rewarded +1 seat is worth offering (once per board, main.js)
export const closeLoss = (left, total) => left > 0 && left <= Math.max(3, Math.ceil(total * 0.25));
// double coins on a first clear: the base reward is paid at once, a rewarded ad pays it again, DC_PER_DAY times a day
export const DC_PER_DAY = 5;
export const dcLeft = (d, day) => (d.ads.dc.day === day ? Math.max(0, DC_PER_DAY - d.ads.dc.n) : DC_PER_DAY);
export function dcClaim(d, day, base) { // -> coins added, 0 when today's cap is used up or there is nothing to double
  if (!(base > 0) || dcLeft(d, day) <= 0) return 0;
  if (d.ads.dc.day !== day) d.ads.dc = { day, n: 0 };
  d.ads.dc.n++;
  d.coins += base;
  return base;
}

// ---- starter bundle: offered once, after level 10 ----
export const starterDue = (d) => !d.shop.starterShown && !d.iap.owned.starter && !d.iap.owned.noads && d.level > 10;

// notification dots on the hub
export function dots(d, now) {
  const day = dayOf(now);
  questsRoll(d, day);
  showRoll(d, day);
  return {
    quests: loginState(d, day).avail || chestReady(d) || d.quests.list.some((x) => !x.c && taskDone(x)),
  };
}
