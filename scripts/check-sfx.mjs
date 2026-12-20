// Sound files: every name in src/kit/audio.js (SFX + MUSIC) exists in public/sfx as an mp3, stays under the size
// limits and is listed in CREDITS.md; no stray files ship unlisted.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { save } from '../src/kit/save.js';

// A small fake audio clock lets this check run without a browser or sound device.
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
const { SFX, GAIN, MUSIC: music, audio, synth } = await import('../src/kit/audio.js');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const bad = [];
const must = (ok, msg) => { if (!ok) bad.push(msg); };
const sfx = [...new Set(Object.values(SFX).flat())];
must(music, 'audio.js: MUSIC name not found');
must(sfx.length >= 10, `audio.js: only ${sfx.length} sfx files referenced`);
const credits = existsSync(join(ROOT, 'CREDITS.md')) ? readFileSync(join(ROOT, 'CREDITS.md'), 'utf8') : '';
must(credits, 'CREDITS.md missing');
const dir = join(ROOT, 'public/sfx');
const check = (name, max) => {
  const f = join(dir, `${name}.mp3`);
  if (!existsSync(f)) return must(false, `public/sfx/${name}.mp3 missing`);
  const size = statSync(f).size;
  must(size > 500 && size <= max, `public/sfx/${name}.mp3 is ${size} B (limit ${max})`);
  const head = readFileSync(f).subarray(0, 3);
  must(head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0), `public/sfx/${name}.mp3 is not an mp3`);
  must(credits.includes(`${name}.mp3`), `CREDITS.md does not list ${name}.mp3`);
};
for (const n of sfx) check(n, 60 * 1024);
if (music) check(music, 1200 * 1024);
if (existsSync(dir)) {
  const known = new Set([...sfx, music].map((n) => `${n}.mp3`));
  for (const f of readdirSync(dir)) must(known.has(f), `public/sfx/${f} is not referenced by audio.js`);
}
if (bad.length) {
  console.error('check-sfx FAILED:\n  ' + bad.join('\n  '));
  process.exit(1);
}

assert.deepEqual(Object.keys(GAIN).sort(), [...sfx].sort(), 'every variant has a trim');
assert.ok(Object.values(GAIN).every(x => x > 0 && x <= 1.5));
const starts = [], requests = [], primes = [], gains = [];
const noop = () => {};
const param = () => ({
  value: 1, targets: [], cancelScheduledValues: noop, setTargetAtTime(v, t) { this.targets.push([v, t]); }, exponentialRampToValueAtTime: noop,
  setValueAtTime(v) { assert.ok(Number.isFinite(v)); this.value = v; },
});
const source = () => ({
  connect(to) { this.out = to; }, frequency: param(), playbackRate: param(),
  start(t, offset) { this.offset = offset; (this.buffer?.silent ? primes : starts).push(this); },
  stop(t) { if (t == null) this.stopped = true; },
});
// A silent one-frame unlock is separate from audible starts. Simulate a blocked first mobile gesture.
let clock, blocked = true;
window.AudioContext = class {
  constructor() { clock = this; this.currentTime = 0; this.state = 'suspended'; this.sampleRate = 44100; }
  createGain() { const gain = param(); gains.push(gain); return { gain, connect: noop }; }
  createDynamicsCompressor() { return { threshold: {}, ratio: {}, knee: {}, attack: {}, release: {}, connect: noop }; }
  createBuffer(ch, n) { assert.equal(n, 1); return { silent: true }; }
  createBufferSource() { return source(); }
  createOscillator() { return source(); }
  decodeAudioData(name, done) { done({ name, duration: name === music ? 2673853 / 44100 : 0.7, sampleRate: 44100 }); }
  async suspend() { this.state = 'suspended'; }
  async resume() { if (blocked) throw Error('gesture'); this.state = 'running'; }
};
globalThis.fetch = async (url) => {
  const name = url.split('/').pop().split('.')[0];
  requests.push(name);
  return { ok: name !== 'clack', arrayBuffer: async () => name };
};
const settle = () => new Promise((resolve) => setImmediate(resolve));
const settings = save.data.settings;
settings.sound = settings.music = false;
audio.unlock();
assert.equal(requests.length, 0);
settings.music = true;
audio.prepare();
await settle();
assert.equal(starts.length, 0, 'decode ahead without autoplay');
audio.unlock();
await settle();
assert.equal(starts.length, 0, 'rejected unlock leaves music stopped');
blocked = false;
audio.unlock();
await settle();
assert.deepEqual(requests, [music]);
const loop = starts[0];
assert.ok(loop.loop);
assert.equal(primes.length, 2);
assert.equal(loop.loopStart, 0);
assert.equal(loop.loopEnd, 2673853 / 44100, 'gapless decoder keeps the whole track');
settings.sound = true;
audio.sync();
audio.unlock();
await settle();
assert.equal(requests.length, sfx.length + 1);
assert.equal(starts.length, 1, 'unlock must not layer a second music loop');
const duck = gains[3];
for (const play of [() => audio.pop(), () => audio.ui('rare'), () => audio.chain(1),
  () => audio.mew({ failed: true }), () => audio.land({ kind: 'carrier', fill: 3, cap: 3 }),
  () => synth([{ f0: 330, dur: 0.09 }]), () => audio.clear()]) {
  clock.currentTime += 1;
  const n = starts.length;
  play();
  const once = starts.length;
  assert.ok(once > n);
  for (let i = 0; i < 10; i++) play();
  assert.equal(starts.length, once, 'no duplicate samples or notes within a frame');
  assert.ok(duck.targets.at(-2)[0] < 1 && duck.targets.at(-1)[0] === 1, 'music ducks and recovers');
}
const winEnd = duck.targets.at(-1)[1];
audio.ui('claim');
assert.equal(duck.targets.at(-1)[1], winEnd, 'a click cannot shorten the win duck');
assert.equal(starts.at(-1).out.gain.value, 0.9 * GAIN[starts.at(-1).buffer.name]);
// The burst checks above play a failure meow first. Count only the knocks below.
const mewsBefore = starts.filter(s => SFX.mew.includes(s.buffer?.name)).length;
clock.currentTime += 2;
const notes = (play) => {
  clock.currentTime += 0.3;
  const from = starts.length;
  play();
  return starts.slice(from).filter((s) => !s.buffer).map((s) => s.frequency.value);
};
const fills = [1, 2, 3].map((fill) => notes(() => audio.land({ kind: 'carrier', fill, cap: 3 }))[0]);
assert.ok(fills[0] < fills[1] && fills[1] < fills[2]);
assert.equal(notes(() => audio.land({ kind: 'bench' })).length, 0);
const full = notes(() => audio.land({ kind: 'bench' }, true));
assert.ok(full[0] > full[2], 'last seat has a descending cue');
assert.ok(notes(() => audio.mew({ locked: true })).length > 0, 'missing clack falls back to synth');
const hops = [0, 1, 2, 3].map((step) => notes(() => audio.chain(step))[0]);
assert.ok(hops.every((f, i) => !i || f > hops[i - 1]), 'chain tune rises independently of the sample');
notes(() => audio.mew());
notes(() => audio.mew());
assert.equal(starts.filter((s) => SFX.mew.includes(s.buffer?.name)).length - mewsBefore, 1, 'nearby knocks share one meow');
audio.clear();
settings.sound = false;
audio.sync();
assert.ok(starts.slice(1).every((s) => s.stopped), 'sound off stops even queued notes');
assert.ok(!loop.stopped, 'music is independent');
settings.sound = true;
audio.sync();
audio.hold(true);
assert.ok(loop.stopped);
const n = starts.length;
audio.mrrp();
assert.equal(starts.length, n);
const pos = clock.currentTime;
clock.currentTime += 4;
audio.hold(false);
assert.equal(starts.at(-1).offset, pos, 'ad time skipped');
audio.chain(2);
document.hidden = true;
document.dispatchEvent(new Event('visibilitychange'));
assert.ok(starts.every((s) => s.stopped));
const hidden = starts.length;
audio.star(1);
assert.equal(starts.length, hidden, 'no late reward sounds while hidden');
document.hidden = false;
document.dispatchEvent(new Event('visibilitychange'));
// Resume is asynchronous on mobile, so wait for its promise before checking the restarted loop.
await settle();
assert.ok(starts.at(-1).loop);
clock.state = 'interrupted';
clock.onstatechange();
assert.ok(starts.at(-1).stopped);
audio.unlock();
await settle();
assert.ok(starts.at(-1).loop);
settings.music = false;
audio.sync();
assert.ok(starts.at(-1).stopped);
audio.pop();
assert.ok(SFX.pop.includes(starts.at(-1).buffer.name), 'effects still play without music');
assert.equal(requests.length, sfx.length + 1, 'toggles and interruptions reuse decoded buffers');
// Some mobile decoders expose both MP3 padding regions.
loop.buffer.duration = 60.682449;
settings.music = true;
audio.sync();
const padded = starts.at(-1);
assert.equal(padded.loopStart, 1105 / 44100);
assert.equal(padded.loopEnd, (1105 + 2673853) / 44100);
assert.ok(Math.abs(padded.offset - padded.loopStart - pos) < 1e-8);
window.dispatchEvent(new Event('pagehide'));
assert.ok(padded.stopped);
const paused = starts.length;
audio.unlock();
synth([{ f0: 500 }]);
assert.equal(starts.length, paused, 'pagehide also mutes without a visibility event');
window.dispatchEvent(new Event('pageshow'));
await settle();
assert.equal(starts.length, paused + 1);
assert.ok(starts.at(-1).loop);
settings.music = settings.sound = false;
audio.sync();
const muted = starts.length;
audio.unlock();
audio.ui('click');
synth([{ f0: 500 }]);
assert.equal(starts.length, muted);
assert.ok(starts.every(s => s.stopped));
console.log(`check-sfx ok (${sfx.length} sfx + music, landing cues, mute, pause/resume)`);
