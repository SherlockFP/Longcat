// Sound files: every name in src/kit/audio.js (SFX + MUSIC) exists in public/sfx as an mp3, stays under the size
// limits and is listed in CREDITS.md; no stray files ship unlisted.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { save } from '../src/kit/save.js';

// A small fake audio clock lets this check run without a browser or sound device.
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
const { SFX, MUSIC: music, audio } = await import('../src/kit/audio.js');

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

const starts = [], requests = [];
const noop = () => {};
const param = () => ({
  cancelScheduledValues: noop, setTargetAtTime: noop, exponentialRampToValueAtTime: noop,
  setValueAtTime(v) { assert.ok(Number.isFinite(v)); this.value = v; },
});
const source = () => ({
  connect: noop, frequency: param(), playbackRate: param(),
  start(t, offset) { this.offset = offset; starts.push(this); },
  stop(t) { if (t == null) this.stopped = true; },
});
let clock;
globalThis.window = { AudioContext: class {
  constructor() { clock = this; this.currentTime = 0; }
  createGain() { return { gain: param(), connect: noop }; }
  createBufferSource() { return source(); }
  createOscillator() { return source(); }
  decodeAudioData(name, done) { done({ name, duration: 61 }); }
  async suspend() { this.state = 'suspended'; }
  async resume() { this.state = 'running'; }
} };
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
audio.sync();
await settle();
assert.deepEqual(requests, [music]);
const loop = starts[0];
assert.ok(loop.loop);
settings.sound = true;
audio.sync();
audio.unlock();
await settle();
assert.equal(requests.length, sfx.length + 1);
assert.equal(starts.length, 1, 'unlock must not layer a second music loop');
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
assert.equal(starts.filter((s) => SFX.mew.includes(s.buffer?.name)).length, 1, 'nearby knocks share one meow');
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
assert.ok(starts.at(-1).loop);
console.log(`check-sfx ok (${sfx.length} sfx + music, landing cues, mute, pause/resume)`);
