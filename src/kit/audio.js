// Samples in public/sfx (licenses in CREDITS.md) + Web Audio tones for gameplay and missing sounds.
import { save } from './save.js';
import { TUNES, PHRASE, HARP, XYLO, CATS, freqOf, chordOf, pick } from './choir.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let duckBus = null;
let held = false;
let unlocked = false;
let away = false;
let gestureUntil = 0;
const hidden = () => away || typeof document === 'undefined' || document.hidden;
const enabled = () => save.data.settings.music || save.data.settings.sound;

const MASTER = 0.5;
const MUSIC_VOL = 0.4; // relative to master; the loop is mastered ~7 LU under the sfx too
// 96 beats at 95 bpm. Decoders that ignore Xing gapless metadata leave 1105 leading
// frames and tail padding in this 44.1 kHz file. Other decoders already trim both.
const MUSIC_LEN = 96 * 60 / 95;
const MP3_DELAY = 1105 / 44100;

const BASE = (import.meta.env && import.meta.env.BASE_URL) || './';
// event -> variants (public/sfx/<name>.mp3). scripts/check-sfx.mjs reads this list.
export const SFX = {
  mrrp: ['mrrp1', 'mrrp2', 'mrrp3'],
  mew: ['mew1', 'mew2'],
  bonk: ['bonk'],
  pop: ['pop1', 'pop2', 'pop3', 'pop4'],
  tick: ['tick1', 'tick2'],
  star: ['star'],
  clack: ['clack'],
  thump: ['thump1', 'thump2'],
  win: ['win'],
  harp: Object.keys(HARP), // the choir's notes, picked by pitch (choir.js)
  xylo: Object.keys(XYLO),
  // UI (Zeno Studio "127 FREE Cozy UI & Menu Sound Effects", see CREDITS.md)
  uiclick: ['ui_click1', 'ui_click2', 'ui_click3'],
  uitab: ['ui_tab1', 'ui_tab2'],
  uiback: ['ui_back1', 'ui_back2'],
  uiok: ['ui_ok1', 'ui_ok2'],
  uierr: ['ui_err1', 'ui_err2'],
  uicoin: ['ui_coin1', 'ui_coin2'],
  uichest: ['ui_chest1', 'ui_chest2'],
  uirare: ['ui_rare1', 'ui_rare2'],
  uiclaim: ['ui_claim1', 'ui_claim2'],
  uibuild: ['ui_build1', 'ui_build2'],
  uifriend: ['ui_friend'],
  uinotify: ['ui_notify1', 'ui_notify2'],
  uisparkle: ['ui_sparkle1', 'ui_sparkle2'],
};
export const MUSIC = 'music';

// File trims before the event mix. Compare the loudest 80 ms and true peaks, keeping
// headroom for the hot rare/chest transients and lifting the very short click attacks.
export const GAIN = {
  mrrp1: 0.92, mrrp2: 0.78, mrrp3: 0.96, mew1: 1, mew2: 0.72,
  bonk: 0.98, clack: 0.93, star: 0.78, win: 0.77,
  pop1: 1.12, pop2: 1.16, pop3: 0.94, pop4: 1.02, tick1: 1, tick2: 1.16,
  thump1: 0.92, thump2: 0.91,
  harp1: 1, harp2: 1, harp3: 1, harp4: 1, harp5: 1, xylo1: 1, xylo2: 1, // levelled when they were cut
  ui_click1: 1.42, ui_click2: 1.06, ui_click3: 1, ui_tab1: 1, ui_tab2: 1.32,
  ui_back1: 0.9, ui_back2: 0.9, ui_ok1: 0.86, ui_ok2: 0.81, ui_err1: 1, ui_err2: 0.88,
  ui_coin1: 0.71, ui_coin2: 0.82, ui_chest1: 0.78, ui_chest2: 0.78,
  ui_rare1: 0.6, ui_rare2: 0.54, ui_claim1: 0.75, ui_claim2: 0.68,
  ui_build1: 0.75, ui_build2: 0.82, ui_friend: 0.92, ui_notify1: 0.73, ui_notify2: 0.8,
  ui_sparkle1: 0.76, ui_sparkle2: 0.84,
};

const bufs = {}; // file name -> AudioBuffer
let loadingSfx = false;
let loadingMusic = false;
const last = {}; // event -> last variant index (no immediate repeats)
const voices = {}; // event -> playing sources (oldest stopped past the cap)
const active = new Set(); // samples + synth notes, including scheduled starts
const reps = {}; // event -> { at, run }: the same sound fired in a quick burst

function track(src, group) {
  active.add(src);
  src.onended = () => {
    active.delete(src);
    if (group) {
      const k = group.indexOf(src);
      if (k >= 0) group.splice(k, 1);
    }
  };
}

function stopEffects() {
  hush();
  for (const src of active) {
    try { src.stop(); } catch { /* already stopped at voice cap */ }
  }
  active.clear();
  resetDuck();
  for (const group of Object.values(voices)) group.length = 0;
  for (const ev of Object.keys(reps)) delete reps[ev];
}

function ensure() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = held ? 0 : MASTER;
      // Catch coincident carrier, chain and UI attacks after the buses are mixed.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 16;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = MUSIC_VOL;
      duckBus = ctx.createGain();
      musicBus.connect(duckBus);
      duckBus.connect(master);
      ctx.onstatechange = () => {
        if (ctx.state === 'running') syncMusic();
        else if (ctx.state === 'interrupted') { gestureUntil = 0; stopEffects(); stopMusic(); }
      };
    } catch {
      ctx = null;
    }
  }
  return ctx;
}

// Only a live gesture may schedule feedback while resume() is settling. A locked
// audio clock would otherwise accumulate old effects and play them all at once.
const on = () => save.data.settings.sound && !held && !hidden() && unlocked && ctx &&
  (ctx.state === 'running' || performance.now() < gestureUntil);

function resume() {
  if (ctx.state !== 'running') ctx.resume().then(syncMusic).catch(() => {
    if (ctx.state !== 'running') { gestureUntil = 0; stopEffects(); }
  });
  else syncMusic();
}

function decodeMusicBounds(buffer) {
  const start = buffer.duration >= MUSIC_LEN + MP3_DELAY ? MP3_DELAY : 0;
  const rate = buffer.sampleRate;
  const frame = t => Math.round(t * rate) / rate;
  return { start: frame(start), end: Math.min(buffer.duration, frame(start + MUSIC_LEN)) };
}

function decode(ab) {
  // the promise form is missing on old Safari: the callback form works everywhere
  return new Promise((res, rej) => {
    const p = ctx.decodeAudioData(ab, res, rej);
    if (p?.then) p.then(res, rej);
  });
}

async function fetchBuf(name) {
  try {
    const r = await fetch(`${BASE}sfx/${name}.mp3`, { priority: 'low' });
    if (!r.ok) return;
    bufs[name] = await decode(await r.arrayBuffer());
  } catch {
    // keep the synth fallback for this sound
  }
}

function load() {
  // Don't queue the loop behind every UI variant, or download a disabled channel.
  if (save.data.settings.music && !loadingMusic) {
    loadingMusic = true;
    fetchBuf(MUSIC).then(syncMusic);
  }
  if (save.data.settings.sound && !loadingSfx) {
    loadingSfx = true;
    for (const name of new Set(Object.values(SFX).flat())) fetchBuf(name);
  }
}

// Separate gain automation lets a tap duck even during the music fade-in.
let duckUntil = 0, depth = 1;
function resetDuck() {
  duckUntil = 0;
  depth = 1;
  if (!duckBus) return;
  const gain = duckBus.gain;
  gain.cancelScheduledValues(ctx.currentTime);
  gain.setValueAtTime(1, ctx.currentTime);
}
function duck(duration, level = 0.66) {
  if (!mSrc) return;
  const now = ctx.currentTime, gain = duckBus.gain;
  if (now >= duckUntil) depth = 1;
  depth = Math.min(depth, level);
  duckUntil = Math.max(duckUntil, now + duration);
  const current = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(current, now);
  gain.setTargetAtTime(depth, now, 0.025);
  gain.setTargetAtTime(1, duckUntil, 0.19);
}

function strength(ev, gap = 0.07) {
  const at = ctx.currentTime, r = reps[ev] || (reps[ev] = { at: -9, run: 0 });
  if (at - r.at < gap) return 0;
  r.run = at - r.at < 0.45 ? r.run + 1 : 0;
  r.at = at;
  return Math.max(0.4, 0.8 ** r.run);
}
// False means the file isn't ready, so the caller can play a synth fallback.
function sample(ev, { rate = 1, vol = 1, t = 0, cap = 4, jitter = 0.03 } = {}) {
  vol *= strength('sample:' + ev, 0.055);
  if (!vol) return true; // dropped repeat, suppress the synth fallback too
  const list = SFX[ev];
  const ready = list.filter((n) => bufs[n]);
  if (!ready.length) return false;
  let i = Math.floor(Math.random() * ready.length);
  if (ready.length > 1 && i === last[ev]) i = (i + 1) % ready.length;
  last[ev] = i;
  const src = ctx.createBufferSource();
  src.buffer = bufs[ready[i]];
  src.playbackRate.value = rate * (1 + jitter * (Math.random() * 2 - 1));
  const g = ctx.createGain();
  g.gain.value = vol * GAIN[ready[i]];
  src.connect(g);
  g.connect(sfxBus);
  const vs = (voices[ev] = voices[ev] || []);
  while (vs.length >= cap) {
    try { vs.shift().stop(); } catch { /* already ended */ }
  }
  vs.push(src);
  track(src, vs);
  src.start(ctx.currentTime + t);
  const win = ev === 'win';
  duck(t + Math.min(win ? 1.9 : 0.55, src.buffer.duration / src.playbackRate.value), win ? 0.3 : 0.66);
  return true;
}

function tone({ type = 'sine', f0, f1 = f0, t = 0, dur = 0.15, vol = 0.3, vib = 0, lp = 0 }) {
  const c = ctx;
  const t0 = c.currentTime + t;
  duck(t + dur);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = o;
  if (lp) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(sfxBus);
  if (vib) {
    const l = c.createOscillator();
    const lg = c.createGain();
    l.frequency.value = vib;
    lg.gain.value = f0 * 0.05;
    l.connect(lg);
    lg.connect(o.frequency);
    track(l);
    l.start(t0);
    l.stop(t0 + dur);
  }
  track(o);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// Pentatonic ladder in semitones above G4.
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (semi) => 392 * Math.pow(2, semi / 12);
const semi = (s) => Math.pow(2, s / 12);
const rung = (i, max = LADDER.length - 1) => LADDER[Math.max(0, Math.min(i, max))];

// A soft mallet with a fast-decaying octave. Notes are semitones above D4.
function mallet(note, vol, t = 0) {
  const f = 293.665 * semi(note);
  tone({ f0: f, t, dur: 0.34, vol });
  tone({ f0: f * 2, t, dur: 0.12, vol: vol * 0.32 });
}

// ---- cat choir (kit/choir.js): every boarding plays the chapter tune's next note ----
const CHOIR_MAX = 8;
const choir = []; // ringing and scheduled notes, oldest first
let song = TUNES[0], pos = 0, nextAt = 0, winUntil = 0, sung = freqOf(1);

function ring(bank, f, at, vol, dur = 1.6) {
  const { name, rate } = pick(bank, f);
  if (!bufs[name]) return false;
  const busy = choir.filter((v) => v.at < at + dur && v.end > at); // a win schedules ahead: count what will overlap too
  for (const v of busy.filter((x) => x.at <= at).slice(0, Math.max(0, busy.length - CHOIR_MAX + 1))) v.hush(at);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = bufs[name];
  src.playbackRate.value = rate;
  g.gain.value = vol * GAIN[name];
  src.connect(g);
  g.connect(sfxBus);
  const v = { at, end: at + dur, hush(t) { v.end = t; g.gain.setTargetAtTime(0, t, 0.03); try { src.stop(t + 0.15); } catch { /* already ended */ } } };
  choir.push(v);
  src.onended = () => { const k = choir.indexOf(v); if (k >= 0) choir.splice(k, 1); };
  src.start(at);
  duck(at - ctx.currentTime + 0.4);
  return true;
}
// a plucked note with a touch of xylophone an octave up; the plain mallet stands in until the files are decoded
function pluck(f, at, vol) {
  sung = f;
  if (!ring(HARP, f, at, vol)) return mallet(Math.round(12 * Math.log2(f / 293.665)), vol * 0.3, at - ctx.currentTime);
  ring(XYLO, f * 2, at, vol * 0.22, 0.7);
}

function hush() {
  for (const v of choir.splice(0)) v.hush(ctx.currentTime);
  nextAt = winUntil = 0;
}

// ---- music: one looping source, restarted from where it paused ----
let mSrc = null;
let mPos = 0; // seconds into the loop when it last stopped
let mAt = 0; // ctx time the current source started at offset mPos

function musicWanted() {
  return !!(ctx && unlocked && ctx.state === 'running' && save.data.settings.music && !held && !hidden() && bufs[MUSIC]);
}

function stopMusic() {
  if (!mSrc) return;
  mPos = (mPos + ctx.currentTime - mAt) % (mSrc.loopEnd - mSrc.loopStart);
  resetDuck();
  try { mSrc.stop(); } catch { /* already stopped */ }
  mSrc = null;
}

function syncMusic() {
  if (!ctx) return;
  if (!musicWanted()) return stopMusic();
  if (mSrc) return;
  const b = bufs[MUSIC];
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.loop = true;
  const bounds = decodeMusicBounds(b);
  s.loopStart = bounds.start;
  s.loopEnd = bounds.end;
  s.connect(musicBus);
  // a short fade in so a resume never clicks
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
  musicBus.gain.exponentialRampToValueAtTime(MUSIC_VOL, ctx.currentTime + 0.8);
  mAt = ctx.currentTime;
  s.start(mAt, s.loopStart + mPos);
  mSrc = s;
}

function visibility() {
  if (!ctx) return;
  if (hidden()) {
    gestureUntil = 0;
    stopEffects();
    stopMusic();
    ctx.suspend().then(() => {
      // A fast tab switch can return before the audio thread finishes suspending.
      if (!hidden() && ctx.state === 'suspended' && unlocked && enabled() && !held) resume();
    }).catch(() => {});
  } else if (unlocked && enabled() && !held) resume();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', visibility);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { away = true; visibility(); });
    window.addEventListener('pageshow', () => { away = false; visibility(); });
  }
}

export const audio = {
  // Warm the cache without starting playback or waiting for the first cat tap.
  prepare() {
    if (enabled() && !hidden() && ensure()) load();
  },
  unlock() {
    if (held || hidden() || !enabled() || !ensure()) return;
    if (unlocked && ctx.state === 'running') return;
    unlocked = true;
    if (ctx.state !== 'running') {
      gestureUntil = performance.now() + 150;
      setTimeout(() => {
        if (ctx.state !== 'running' && performance.now() >= gestureUntil) stopEffects();
      }, 160);
    }
    // WebKit may require a buffer start in the trusted event itself, even after resume().
    resume();
    const prime = ctx.createBufferSource();
    prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    prime.connect(master);
    prime.start();
    load();
  },
  // Settings are changed by a gesture too, including enabling the first channel.
  sync() {
    if (!save.data.settings.sound) stopEffects();
    if (!save.data.settings.music) stopMusic();
    if (!enabled() || hidden() || held) return;
    this.prepare();
    this.unlock();
    syncMusic();
  },
  hold(on) {
    held = !!on;
    if (master) master.gain.value = held ? 0 : MASTER;
    if (held) { stopEffects(); stopMusic(); }
    else if (unlocked && !hidden() && enabled()) { load(); resume(); }
  },
  stopEffects,
  mrrp(step = 0) {
    if (!on()) return;
    // Let the bells carry the high notes. Fast combos used to pitch the kitten up nine semitones.
    const pitch = rung(step, 2);
    if (sample('mrrp', { rate: semi(pitch), vol: 0.62, cap: 2 })) return;
    const f = hz(pitch);
    tone({ type: 'triangle', f0: f * 0.8, f1: f * 1.25, dur: 0.1, vol: 0.32, vib: 26 });
    tone({ type: 'triangle', f0: f * 1.05, f1: f * 1.6, t: 0.09, dur: 0.14, vol: 0.28, vib: 30 });
  },
  mew({ failed, frozen, locked } = {}) {
    if (!on()) return;
    if (failed) {
      if (!strength('failed')) return;
      mallet(3, 0.17);
      mallet(0, 0.17, 0.16);
      mallet(-5, 0.19, 0.34);
      sample('mew', { rate: 0.85, vol: 0.48, t: 0.08, cap: 1 });
      return;
    }
    const v = strength('bonk');
    if (!v) return;
    if (frozen) {
      mallet(19, 0.16 * v);
      mallet(24, 0.12 * v, 0.055);
    } else if (locked) {
      if (!sample('clack', { rate: 1.24, vol: 0.65 * v, cap: 2 })) mallet(-5, 0.15 * v);
      mallet(-5, 0.14 * v, 0.075);
    } else {
      if (!sample('bonk', { vol: 0.65 * v, cap: 2 })) tone({ f0: 440, f1: 180, dur: 0.15, vol: 0.21 * v });
      // Repeated blocked taps still give immediate knocks without restarting a one-second meow.
      if (strength('mew', 1.2)) sample('mew', { rate: 0.95, vol: 0.43, t: 0.06, cap: 1 });
    }
  },
  pop() {
    if (!on()) return;
    if (sample('pop', { vol: 0.9 })) return;
    tone({ type: 'sine', f0: 700, f1: 180, dur: 0.12, vol: 0.3 });
  },
  tick() {
    if (!on()) return;
    if (sample('tick', { rate: 1.1, vol: 0.55, cap: 2 })) return;
    tone({ type: 'sine', f0: 880, f1: 660, dur: 0.05, vol: 0.15 });
  },
  star(i = 0) {
    if (!on()) return;
    if (sample('star', { rate: semi([0, 4, 7, 12][Math.min(i, 3)]), vol: 0.8, jitter: 0 })) return;
    tone({ type: 'triangle', f0: hz(LADDER[i * 2 + 2]), f1: hz(LADDER[i * 2 + 2]), dur: 0.22, vol: 0.28 });
  },
  // a level starts: its chapter's tune from the top
  tune(chapter = 1) {
    song = TUNES[(Math.max(1, chapter) - 1) % TUNES.length];
    pos = 0;
  },
  // a cat boards: the next note. Cats landing together take turns instead of stacking into one blob.
  sing() {
    const i = pos++ % song.notes.length;
    if (!on()) return;
    const at = Math.max(ctx.currentTime, nextAt);
    if (at - ctx.currentTime > 0.5) return;
    nextAt = at + 0.12;
    pluck(freqOf(song.notes[i]), at, 0.76);
  },
  // the last cat of a chain (and of a win) sings the note itself: a real mrrp, an octave up, where a kitten sits
  meow(at = ctx ? Math.max(ctx.currentTime, nextAt - 0.06) : 0) {
    if (on()) ring(CATS, sung * 2, at, 0.6, 0.5);
  },
  // a win: the closing phrase. Never blocks anything; stopEffects (the Next tap) fades it at once.
  finish() {
    if (!on()) return;
    let at = ctx.currentTime + 0.45; // after the last carrier's chord
    for (let i = song.notes.length - PHRASE; i < song.notes.length; i++) {
      pluck(freqOf(song.notes[i]), at, 0.76);
      winUntil = at;
      at += song.beats[i] * 0.22;
    }
    chordOf(song).forEach((d, k) => ring(HARP, freqOf(d) / (k ? 1 : 2), winUntil, 0.34));
    this.meow(winUntil + 0.06);
    winUntil += 0.8;
  },
  // carrier leaves: the door clacks shut over a soft harp chord
  depart() {
    if (!on() || !strength('depart')) return;
    sample('clack', { vol: 0.7, cap: 2 });
    const at = Math.max(ctx.currentTime + 0.12, nextAt + 0.04);
    chordOf(song).forEach((d, k) => ring(HARP, freqOf(d), at + k * 0.03, 0.26));
  },
  land(e, full = false) {
    if (!on()) return;
    if (e?.kind === 'carrier') {
      sample('thump', { vol: 0.31 });
      this.sing();
      return;
    }
    const bench = e?.kind === 'bench';
    const v = strength(bench && full ? 'lastSeat' : 'thump');
    if (!v) return;
    if (!sample('thump', { vol: 0.65 * v, rate: bench ? 0.79 : 1 })) tone({ f0: 520, f1: 240, dur: 0.1, vol: 0.22 * v });
    if (bench && full) { // the last available cushion: a soft reminder, once on landing
      mallet(7, 0.15, 0.06);
      mallet(0, 0.16, 0.18);
    }
  },
  // UI feedback: click | tab | back | ok | err | coin | chest | rare | claim | build | friend | notify | sparkle
  ui(kind = 'click') {
    if (!kind || !on()) return; // '' = the action plays its own result sound
    const ev = 'ui' + kind;
    if (SFX[ev] && sample(ev, { vol: 0.9, cap: kind === 'click' || kind === 'tab' ? 2 : 3 })) return;
    tone({ type: 'sine', f0: 880, f1: 660, dur: 0.05, vol: 0.15 }); // file not ready: the old tick
  },
  clear() {
    if (!on()) return;
    if (ctx.currentTime < winUntil) return; // the tune's own ending plays instead of the stock jingle
    if (sample('win', { vol: 0.8, cap: 1 })) return;
    [0, 4, 7, 12, 16].forEach((s, i) => tone({ type: 'triangle', f0: hz(s), f1: hz(s), t: i * 0.09, dur: 0.28, vol: 0.28 }));
  },
};

// R11 boss lane: short synth stings (boss intro, hits, the defeat fanfare, chest bursts in src/ui/boss.js), played on
// the same tone() voice as the fallbacks above. notes: [{ type, f0, f1, t, dur, vol, vib, lp }]
export function synth(notes) {
  if (!on() || !notes.length || !strength('synth:' + notes[0].f0)) return;
  for (const n of notes) tone(n);
}
