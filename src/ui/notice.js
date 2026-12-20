// Notification director (R20, GPT #6): every on-board message goes through here, so only ONE is visible at a time and
// each sits in the bottom lane (the toast / hint-card lane under the board, never over a cat, the bench or a button).
// Priority, high to low: crit (a stuck / no-seat / lesson cue, an action's feedback) > boss line > tutorial hint >
// order bubble > flavour toast > talk bubble. A higher message pre-empts the visible one (a persistent hint card steps
// aside and comes back; a timed one is dropped); a lower or equal one waits up to `ttl` ms, else it is dropped.
// post(pri, { show, hide, ms, ttl, drop }): ms = auto-hide after (0: stays until end()), drop() = never shown.
// The chain banner calls hold(): order / flavour / talk messages wait until it is gone.
export const PRI = { crit: 0, boss: 1, hint: 1.5, tut: 2, order: 3, flav: 4, talk: 5 };

let cur = null;
let wait = [];
let seq = 0;
let holdUntil = 0;
let holdT = 0;
let holdPri = PRI.order;
const now = () => performance.now();

function start(m) {
  cur = m;
  m.shown = true;
  m.show();
  if (m.ms) m.timer = setTimeout(() => end(m), m.ms);
}

function next() {
  if (cur) return;
  const t0 = now();
  wait = wait.filter((m) => {
    const alive = !m.done && m.until > t0;
    if (!alive && !m.done) { m.done = true; if (m.drop) m.drop(); }
    return alive;
  });
  const held = t0 < holdUntil;
  const c = wait.filter((m) => !(held && m.pri >= holdPri)).sort((a, b) => a.pri - b.pri || a.seq - b.seq)[0];
  if (c) { wait.splice(wait.indexOf(c), 1); start(c); }
}

export function end(m) {
  if (!m || m.done) return;
  m.done = true;
  clearTimeout(m.timer);
  if (cur === m) { cur = null; m.hide(); } else wait = wait.filter((x) => x !== m);
  next();
}

export function post(pri, m) {
  Object.assign(m, { pri, seq: ++seq, done: false, shown: false, until: now() + (m.ttl || 0) });
  const held = now() < holdUntil && pri >= holdPri;
  if (!cur && !held) start(m);
  else if (cur && !held && (pri < cur.pri || (pri === PRI.crit && cur.pri === PRI.crit))) {
    const old = cur;
    cur = m; // taken first: old.hide() may end() itself, and its next() must not start another message under this one
    clearTimeout(old.timer);
    old.hide();
    if (old.ms) old.done = true; // a timed message is dropped; a persistent one waits to come back
    else { old.shown = false; old.until = Infinity; wait.push(old); }
    start(m);
  } else if (m.ttl) wait.push(m);
  else { m.done = true; if (m.drop) m.drop(); }
  return m;
}

// a chain banner (ui.combo) owns the board for its ~0.9 s
export function hold(ms, minPri = PRI.order) {
  if (now() >= holdUntil) holdPri = minPri; else holdPri = Math.min(holdPri, minPri);
  holdUntil = Math.max(holdUntil, now() + ms);
  clearTimeout(holdT);
  holdT = setTimeout(next, holdUntil - now() + 20);
}

// a new screen: nothing carries over
export function reset() {
  holdUntil = 0;
  holdPri = PRI.order;
  // R24: the queue goes first, else ending the visible one would promote a queued order while clearing
  for (const m of wait.splice(0)) { m.done = true; if (m.drop) m.drop(); }
  if (cur) end(cur);
}

// Rewards are already saved. Coalesce repeat announcements until the player visits the hub.
// Attach the toast to that screen so a fast Play or Build removes it with the old view.
const hub = new Map();
export function defer(key, message) {
  hub.set(key, message);
}

export function showHub() {
  if (!hub.size) return;
  const view = document.querySelector('#cafe.on, #menu.on');
  if (!view || view.querySelector('.hubnotice')) return;
  setTimeout(function announce() {
    if (!view.isConnected || !hub.size || document.querySelector('#sheet, #modal, #arrival, #chestfx')) return;
    const [key, message] = hub.entries().next().value;
    hub.delete(key);
    const el = document.createElement('div');
    el.className = 'toast hubnotice';
    el.setAttribute('role', 'status');
    el.textContent = message();
    view.appendChild(el);
    setTimeout(() => { el.remove(); announce(); }, 2000);
  }, 300);
}
