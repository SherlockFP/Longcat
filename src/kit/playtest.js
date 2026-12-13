// R24 opt-in playtest log. Off unless ?playtest=1 or a 5-tap on the Settings credits line. Local only (its own
// localStorage key, never the save, never the network); the Export button downloads it as JSON.
// Bounded: 5 sessions, 150 events each, 900 frame samples.
const KEY = 'lco-playtest';
const MAX_SESSIONS = 5, MAX_EV = 150, RING = 900;
const load = () => {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && Array.isArray(o.sessions)) return { on: o.on === true, sessions: o.sessions.slice(-MAX_SESSIONS) };
  } catch { /* none yet */ }
  return { on: false, sessions: [] };
};
const st = load();
let s = null; // this session
const ring = new Float32Array(RING);
let rn = 0, last = null, raf = 0;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* full: the log is best-effort */ } };

function frames() { // nearest-rank p95 of the last RING visible frame intervals (ms)
  const a = Array.from(ring.subarray(0, Math.min(rn, RING))).sort((x, y) => x - y);
  const ms = (v) => v ? +v.toFixed(1) : 0;
  return { n: a.length, p95: ms(a[Math.ceil(a.length * 0.95) - 1]), max: ms(a.at(-1)), target: 20 };
}
function loop(t) {
  if (!st.on || document.hidden) return;
  // Keep genuine visible stalls. A visibility change resets last, excluding the gap.
  if (last != null && t > last) ring[rn++ % RING] = t - last;
  last = t;
  raf = requestAnimationFrame(loop);
}
function session() {
  if (!s) {
    s = { t0: Date.now(), levelScope: 'campaign', levels: {}, firstBuild: null, dare: null, ev: [] };
    st.sessions.push(s);
    if (st.sessions.length > MAX_SESSIONS) st.sessions.shift();
  }
  return s;
}
function run() {
  cancelAnimationFrame(raf);
  last = null;
  if (st.on && !document.hidden) raf = requestAnimationFrame(loop);
}

// Other events reuse n for chain length, coins or a milestone. Only these name a campaign board.
const boardEvents = new Set(['level_start', 'level_win', 'bench_full', 'clue_shown', 'level_quit', 'recovery_used']);

export const playtest = {
  on: () => st.on,
  init() {
    if (new URLSearchParams(location.search).get('playtest') === '1') st.on = true;
    if (st.on) { session(); persist(); }
    run();
    document.addEventListener('visibilitychange', () => {
      if (!st.on) return;
      if (s && document.hidden) { s.frame = frames(); persist(); }
      run();
    });
  },
  set(on) {
    if (st.on && !on && s) s.frame = frames();
    st.on = !!on;
    if (on) session();
    persist();
    run();
  },
  // called from analytics.track: only the milestones the testers are asked about
  rec(name, p = {}) {
    if (!st.on) return;
    const x = session(), t = Math.round((Date.now() - x.t0) / 1000);
    let n = null;
    if (boardEvents.has(name)) {
      if (p.show || p.daily || !Number.isSafeInteger(p.n) || p.n < 1) return;
      n = p.n;
      const lv = x.levels[n] ??= { attempts: 0, wins: 0, benchFails: 0, clues: 0, quits: 0 };
      if (name === 'level_start') lv.attempts++;
      else if (name === 'level_win') lv.wins++;
      else if (name === 'bench_full') lv.benchFails++; // level_fail is emitted on the same loss
      else if (name === 'level_quit') lv.quits++;
      else if (name === 'clue_shown') lv.clues++;
      else if (name === 'recovery_used') lv.recovery = true;
    } else if (name === 'task_done' && !x.firstBuild) {
      x.firstBuild = { id: p.id, t };
    } else if (name === 'dare_handoff' && !x.dare && p.how !== 'cancel' && p.how !== 'nocopy') {
      x.dare = { via: p.via, how: p.how, t };
    } else return;
    if (x.ev.length < MAX_EV) x.ev.push([t, name, n]);
    persist();
  },
  data() {
    if (s) s.frame = frames();
    return { v: 1, game: 'long-cat-out', exportedAt: new Date().toISOString(), sessions: st.sessions };
  },
  download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(playtest.data(), null, 1)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'long-cat-out-playtest.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },
};
