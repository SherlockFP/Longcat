// Samples in public/sfx (licenses in CREDITS.md) + Web Audio tones for gameplay and missing sounds.
import { save } from './save.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let held = false;

const MASTER = 0.5;
const MUSIC_VOL = 0.4; // relative to master; the loop is mastered ~7 LU under the sfx too
const MUSIC_LEN = 60.632; // cozy_puzzle_title_bpm95: 96 beats at 95 bpm, loops seamlessly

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
  jingle: ['jingle'],
  plink: ['plink1', 'plink2'],
  thump: ['thump1', 'thump2'],
  win: ['win'],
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
  for (const src of active) {
    try { src.stop(); } catch { /* already stopped at voice cap */ }
  }
  active.clear();
  for (const group of Object.values(voices)) group.length = 0;
  for (const ev of Object.keys(reps)) delete reps[ev];
}

function ensure() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = held ? 0 : MASTER;
      master.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = MUSIC_VOL;
      musicBus.connect(master);
    } catch {
      ctx = null;
    }
  }
  if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted') && !document.hidden) ctx.resume().catch(() => {});
  return ctx;
}

const on = () => save.data.settings.sound && !held && typeof document !== 'undefined' && !document.hidden && ensure();

function decode(ab) {
  // the promise form is missing on old Safari: the callback form works everywhere
  return new Promise((res, rej) => {
    const p = ctx.decodeAudioData(ab, res, rej);
    if (p && p.catch) p.catch(rej);
  });
}

async function fetchBuf(name) {
  try {
    const r = await fetch(`${BASE}sfx/${name}.mp3`);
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

const DAMP = new Set(['mrrp', 'clack', 'jingle', 'tick', 'uiclick', 'uitab', 'uicoin']);
function strength(ev, gap = 0.07) {
  const at = ctx.currentTime, r = reps[ev] || (reps[ev] = { at: -9, run: 0 });
  if (at - r.at < gap) return 0;
  r.run = at - r.at < 0.45 ? r.run + 1 : 0;
  r.at = at;
  return Math.max(0.4, 0.8 ** r.run);
}
// False means the file isn't ready, so the caller can play a synth fallback.
function sample(ev, { rate = 1, vol = 1, t = 0, cap = 4, jitter = 0.03 } = {}) {
  if (DAMP.has(ev)) vol *= strength(ev);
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
  g.gain.value = vol;
  src.connect(g);
  g.connect(sfxBus);
  const vs = (voices[ev] = voices[ev] || []);
  while (vs.length >= cap) {
    try { vs.shift().stop(); } catch { /* already ended */ }
  }
  vs.push(src);
  track(src, vs);
  src.start(ctx.currentTime + t);
  return true;
}

function tone({ type = 'sine', f0, f1 = f0, t = 0, dur = 0.15, vol = 0.3, vib = 0, lp = 0 }) {
  const c = ctx;
  const t0 = c.currentTime + t;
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
// The carrier fills D–F–A, then the departing bell resolves to D–F an octave up.
function mallet(note, vol, t = 0) {
  const f = 293.665 * semi(note);
  tone({ f0: f, t, dur: 0.34, vol });
  tone({ f0: f * 2, t, dur: 0.12, vol: vol * 0.32 });
}

// ---- music: one looping source, restarted from where it paused ----
let mSrc = null;
let mPos = 0; // seconds into the loop when it last stopped
let mAt = 0; // ctx time the current source started at offset mPos

function musicWanted() {
  return !!(ctx && save.data.settings.music && !held && !document.hidden && bufs[MUSIC]);
}

function stopMusic() {
  if (!mSrc) return;
  mPos = (mPos + ctx.currentTime - mAt) % mSrc.loopEnd;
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
  s.loopStart = 0;
  s.loopEnd = Math.min(b.duration, MUSIC_LEN);
  s.connect(musicBus);
  // a short fade in so a resume never clicks
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
  musicBus.gain.exponentialRampToValueAtTime(MUSIC_VOL, ctx.currentTime + 0.8);
  mAt = ctx.currentTime;
  s.start(0, mPos % s.loopEnd);
  mSrc = s;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      stopEffects(); // discard pending notes before suspending the audio clock
      stopMusic();
      ctx.suspend().catch(() => {});
    } else {
      ctx.resume().catch(() => {});
      syncMusic();
    }
  });
}

export const audio = {
  unlock() {
    if (!save.data.settings.music && !save.data.settings.sound) return;
    if (!ensure()) return;
    load();
    syncMusic();
  },
  // settings changed (Sound / Music toggles)
  sync() {
    if (!save.data.settings.sound) stopEffects();
    if (!save.data.settings.music) stopMusic();
    this.unlock();
  },
  // silence everything while an ad plays (the music pauses and resumes where it was)
  hold(on) {
    held = !!on;
    if (master) master.gain.value = held ? 0 : MASTER;
    if (held) stopEffects();
    syncMusic();
  },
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
  // carrier leaves: the door clacks shut, then a bell that climbs with consecutive carriers
  depart(step = 0) {
    if (!on()) return;
    const c = sample('clack', { vol: 0.7, cap: 2 });
    const rise = [0, 5, 7, 12][Math.min(step, 3)];
    if (sample('jingle', { rate: semi(rise - 4), jitter: 0, vol: 0.72, t: c ? 0.08 : 0, cap: 3 })) return;
    mallet(15 + rise, 0.18);
    mallet(12 + rise, 0.17, 0.1);
  },
  // a parked cat hops into its carrier during a bench chain: a glossy plink that climbs with every hop
  chain(step = 0) {
    if (!on()) return;
    // The two plink samples have very different pitches. Use them as attacks under one rising melody.
    sample('plink', { rate: 0.84, vol: 0.35 });
    mallet([12, 15, 17, 19, 22, 24][Math.min(step, 5)], 0.21, 0.02);
  },
  land(e, full = false) {
    if (!on()) return;
    if (e?.kind === 'carrier') {
      const done = e.fill === e.cap;
      const v = done ? 1 : strength('fill');
      if (!v) return;
      sample('thump', { vol: 0.31 * v });
      mallet(done ? 7 : e.fill === 1 ? 0 : 3, 0.2 * v);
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
    // Leave room for the win jingle, then ease the loop back in without losing the beat.
    if (mSrc) {
      const at = ctx.currentTime, gain = musicBus.gain;
      const level = gain.value;
      gain.cancelScheduledValues(at);
      gain.setValueAtTime(level, at);
      gain.setTargetAtTime(MUSIC_VOL * 0.3, at, 0.06);
      gain.setTargetAtTime(MUSIC_VOL, at + 1.9, 0.35);
    }
    if (sample('win', { vol: 0.8, cap: 1 })) return;
    [0, 4, 7, 12, 16].forEach((s, i) => tone({ type: 'triangle', f0: hz(s), f1: hz(s), t: i * 0.09, dur: 0.28, vol: 0.28 }));
  },
};

// R11 boss lane: short synth stings (boss intro, hits, the defeat fanfare, chest bursts in src/ui/boss.js), played on
// the same tone() voice as the fallbacks above. notes: [{ type, f0, f1, t, dur, vol, vib, lp }]
export function synth(notes) {
  if (!on()) return;
  for (const n of notes) tone(n);
}
