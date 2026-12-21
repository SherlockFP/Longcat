// The cat choir: the tunes' shape and key, and what the game asks of kit/audio.js (next note per boarding, restart per
// level, capped voices, right pitch from the recordings, fade on stopEffects), on a fake audio clock.
import assert from 'node:assert/strict';
import { TUNES, PHRASE, SCALE, HARP, XYLO, CATS, freqOf, chordOf, pick } from '../src/kit/choir.js';
import { CHAPTERS } from '../data/hub.js';
import { save } from '../src/kit/save.js';

assert.equal(TUNES.length, 12);
assert.equal(CHAPTERS.length, TUNES.length, 'one tune per chapter theme');
assert.equal(new Set(TUNES.map((t) => t.notes.join(''))).size, 12, 'all different');
for (const [i, t] of TUNES.entries()) {
  assert.ok(t.notes.length >= 12 && t.notes.length <= 16 && t.beats.length === t.notes.length, 'tune ' + i);
  assert.ok(t.notes.every((d) => d in SCALE) && t.beats.every((b) => b > 0), 'tune ' + i + ' in the scale');
  assert.ok([0, 1, 5].includes(t.notes.at(-1)), 'tune ' + i + ' ends on D or F');
  assert.ok(t.beats.slice(-PHRASE, -1).reduce((a, b) => a + b) * 0.22 + 0.45 < 2, 'tune ' + i + ': the last note of a win falls within 2 s');
  assert.ok(chordOf(t).every((d) => d in SCALE));
}
assert.ok(SCALE.every((s) => [0, 3, 5, 7, 10].includes(s % 12)), 'D F G A C only');
for (const d of SCALE.keys()) { // recordings are never stretched far from their own pitch: that is what sounds fake
  for (const [bank, f, max] of [[HARP, freqOf(d), 1.2], [XYLO, freqOf(d) * 2, 1.4], [CATS, freqOf(d) * 2, 1.45]]) {
    const { rate } = pick(bank, f);
    assert.ok(rate < max && rate > 1 / max, `degree ${d}: rate ${rate.toFixed(2)}`);
  }
}

globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
const starts = [];
const noop = () => {};
const param = () => ({ value: 0, setValueAtTime: noop, exponentialRampToValueAtTime: noop, setTargetAtTime: noop, cancelScheduledValues: noop });
const node = () => ({ gain: param(), frequency: param(), playbackRate: param(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect: noop, start(at) { this.at = at; if (this.buffer?.name) starts.push(this); }, stop(t) { this.end = t; } });
let ctx;
window.AudioContext = class {
  constructor() { ctx = this; this.currentTime = 0; this.state = 'running'; this.sampleRate = 44100; }
  createGain() { return node(); }
  createDynamicsCompressor() { return node(); }
  createOscillator() { return node(); }
  createBufferSource() { return node(); }
  createBuffer() { return {}; }
  decodeAudioData(name, done) { done({ name, duration: 1.6, sampleRate: 44100 }); }
  async resume() {}
  async suspend() {}
};
globalThis.fetch = async (url) => ({ ok: true, arrayBuffer: async () => url.split('/').pop().split('.')[0] });
save.data.settings.sound = true;
save.data.settings.music = false;
const { audio } = await import('../src/kit/audio.js');
audio.unlock();
await new Promise((r) => setImmediate(r));

const played = (fn) => { const n = starts.length; fn(); return starts.slice(n); };
const harp = (list) => list.filter((s) => s.buffer.name in HARP);
const hz = (s) => ({ ...HARP, ...XYLO, ...CATS })[s.buffer.name] * s.playbackRate.value;
const near = (a, b, msg) => assert.ok(Math.abs(1200 * Math.log2(a / b)) < 1, `${msg}: ${a} vs ${b}`);
const tap = () => { ctx.currentTime += 2; return hz(harp(played(() => audio.sing()))[0]); };
audio.tune(3);
for (let i = 0; i < 16; i++) near(tap(), freqOf(TUNES[2].notes[i % 14]), 'note ' + i + ' carries over and wraps');
audio.tune(15);
near(tap(), freqOf(TUNES[2].notes[0]), 'a new level starts over; chapters cycle after 12');
const cat = played(() => audio.meow())[0];
assert.ok(cat.buffer.name in CATS);
near(hz(cat), freqOf(TUNES[2].notes[0]) * 2, 'the real cat sings the note just played');
ctx.currentTime += 2;
const pair = harp(played(() => { audio.sing(); audio.sing(); }));
assert.ok(pair[1].at - pair[0].at >= 0.11, 'cats landing together take turns');
ctx.currentTime += 3;
const all = played(() => { for (let i = 0; i < 4; i++) audio.sing(); audio.depart(); audio.finish(); }).filter((s) => s.buffer.name !== 'clack');
const together = Math.max(...all.map((a) => all.filter((o) => o.at <= a.at && (o.end ?? o.at + (o.buffer.name in HARP ? 1.6 : 0.7)) > a.at + 0.16).length));
assert.ok(together <= 8, 'at most 8 notes ring together, got ' + together);
assert.ok(all.some((s) => s.buffer.name in CATS), 'a win ends on a real cat');
assert.equal(played(() => audio.clear()).length, 0, 'the tune ends the level, not the stock jingle on top');
audio.stopEffects();
assert.ok(all.every((o) => o.end <= ctx.currentTime + 0.2 || o.end <= o.at + 1.7), 'Next fades the choir at once');
assert.equal(played(() => audio.clear()).filter((s) => s.buffer.name === 'win').length, 1, 'elsewhere the jingle still plays');
save.data.settings.sound = false;
assert.equal(played(() => { audio.sing(); audio.meow(); audio.depart(); audio.finish(); }).length, 0, 'sound off: silent');
console.log('check-choir OK');
