// R24 opt-in playtest log. Off unless ?playtest=1 or a 5-tap on the Settings credits line. Local only (its own
// localStorage key, never the save, never the network); the Export button downloads it as JSON.
// Bounded: 5 sessions, 150 events each, 900 frame samples.
const KEY = 'lco-playtest';
const MAX_SESSIONS = 5, MAX_EV = 150, RING = 900;
const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Array.isArray(o.sessions)) return o; } catch { /* none yet */ } return { on: false, sessions: [] }; };
const st = load();
let s = null; // this session
const ring = new Float32Array(RING);
let rn = 0, last = 0, raf = 0;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* full: the log is best-effort */ } };

function frames() { // p95 of the frame times (ms) sampled this session
  const a = Array.from(ring.subarray(0, Math.min(rn, RING))).sort((x, y) => x - y);
  return { n: a.length, p95: a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * 0.95))].toFixed(1) : 0, target: 20 };
}
function loop(t) {
  if (last) { const d = t - last; if (d < 250) ring[rn++ % RING] = d; } // a backgrounded tab's long gap is not a frame
  last = t;
  raf = requestAnimationFrame(loop);
}
function session() {
  if (!s) {
    s = { t0: Date.now(), levels: {}, firstBuild: null, dare: null, ev: [] };
    st.sessions.push(s);
    if (st.sessions.length > MAX_SESSIONS) st.sessions.shift();
  }
  return s;
}
function run() {
  cancelAnimationFrame(raf);
  last = 0;
  if (st.on) raf = requestAnimationFrame(loop);
}

export const playtest = {
  on: () => st.on,
  init() {
    if (new URLSearchParams(location.search).get('playtest') === '1') st.on = true;
    if (st.on) { session(); persist(); }
    run();
    document.addEventListener('visibilitychange', () => { if (st.on && s && document.hidden) { s.frame = frames(); persist(); } });
  },
  set(on) { st.on = !!on; if (on) session(); persist(); run(); },
  // called from analytics.track: only the milestones the testers are asked about
  rec(name, p = {}) {
    if (!st.on) return;
    const x = session(), n = p.n, lv = n != null ? (x.levels[n] = x.levels[n] || { attempts: 0, wins: 0, benchFails: 0, clues: 0 }) : null;
    if (name === 'level_start' && lv) lv.attempts++;
    else if (name === 'level_win' && lv) lv.wins++;
    else if (name === 'bench_full' && lv) lv.benchFails++;
    else if (name === 'clue_shown' && lv) lv.clues++;
    else if (name === 'task_done') { if (x.firstBuild) return; x.firstBuild = { id: p.id, t: Math.round((Date.now() - x.t0) / 1000) }; }
    else if (name === 'dare_handoff') { if (x.dare) return; x.dare = { via: p.via, t: Math.round((Date.now() - x.t0) / 1000) }; }
    else if (name === 'recovery_used' && lv) lv.recovery = true;
    else return;
    if (x.ev.length < MAX_EV) x.ev.push([Math.round((Date.now() - x.t0) / 1000), name, n ?? null]);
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
