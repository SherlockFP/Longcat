// Opt-in local playtest export. The fake clock runs without a browser or wall time delays.
import assert from 'node:assert/strict';

let stored = null;
globalThis.localStorage = {
  getItem(key) { assert.equal(key, 'lco-playtest'); return stored; },
  setItem(key, value) { assert.equal(key, 'lco-playtest'); stored = value; },
};
globalThis.location = { search: '' };
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
let callback = null;
globalThis.requestAnimationFrame = (fn) => { callback = fn; return 1; };
globalThis.cancelAnimationFrame = () => { callback = null; };
const frame = (t) => { const fn = callback; callback = null; fn(t); };
const hide = (hidden) => {
  document.hidden = hidden;
  document.dispatchEvent(new Event('visibilitychange'));
};
const { playtest: log } = await import('../src/kit/playtest.js');
log.init();
log.rec('level_start', { n: 1 });
assert.equal(callback, null);
assert.equal(stored, null);
assert.deepEqual(log.data().sessions, []);

log.set(true);
const session = () => log.data().sessions.at(-1);
for (const name of ['level_start', 'level_win', 'bench_full', 'clue_shown', 'level_fail', 'level_quit', 'recovery_used']) {
  for (const n of [undefined, '14', -1, 0, 3.5, '__proto__']) log.rec(name, { n });
  log.rec(name, { n: 46, show: true });
  log.rec(name, { n: 72, daily: true });
}
log.rec('chain', { n: 5, lv: 14 });
log.rec('iq_time', { n: 17 });
log.rec('dare_handoff', { via: 'card', how: 'cancel' });
log.rec('dare_handoff', { via: 'link', how: 'nocopy' });
assert.deepEqual(session().levels, {});
assert.deepEqual(session().ev, []);
assert.equal(session().dare, null);

for (const name of ['level_start', 'level_fail', 'bench_full', 'level_start', 'level_quit',
  'recovery_used', 'level_start', 'clue_shown', 'level_win']) log.rec(name, { n: 14, show: false, daily: false });
assert.deepEqual(session().levels, { 14: { attempts: 3, wins: 1, benchFails: 1, quits: 1, clues: 1, recovery: true } });
assert.equal(session().levelScope, 'campaign');
log.rec('task_done', { id: 'counter_pastry' });
log.rec('task_done', { id: 'other' });
log.rec('dare_handoff', { via: 'link', how: 'copied', i: 'private' });
log.rec('dare_handoff', { via: 'card', how: 'saved' });
assert.equal(session().firstBuild.id, 'counter_pastry');
assert.equal(session().dare.via, 'link');
assert.equal(session().dare.how, 'copied');
assert.equal(session().ev.length, 10);
assert.ok(!stored.includes('private'));

for (let i = 0; i < 20; i++) frame(i * 16);
frame(19 * 16 + 350);
hide(true);
assert.equal(callback, null);
assert.deepEqual(JSON.parse(stored).sessions[0].frame, { n: 20, p95: 16, max: 350, target: 20 });
hide(false);
frame(100000);
assert.equal(session().frame.n, 20, 'hidden interval must not count as a stall');
for (let i = 1; i <= 905; i++) frame(100000 + i * 19);
for (let i = 0; i < 155; i++) log.rec('level_start', { n: 45 });
log.set(false);
assert.equal(callback, null);
const saved = JSON.parse(stored).sessions[0];
assert.deepEqual(saved.frame, { n: 900, p95: 19, max: 19, target: 20 });
assert.equal(saved.ev.length, 150);
assert.equal(saved.levels[45].attempts, 155);
log.rec('level_start', { n: 46 });
assert.deepEqual(session(), saved);
console.log('Playtest checks passed (opt-in, campaign totals, handoff, visible frame times and limits).');
