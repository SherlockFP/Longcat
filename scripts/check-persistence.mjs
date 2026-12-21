// Re-run the actual save loader against an in-memory localStorage after each scenario.
import assert from 'node:assert/strict';
import { BOARD_REV, boardOf } from '../src/core/curated.js';
import { frImport, noteSent } from '../src/game/r10.js';
import { reqTick } from '../src/game/live.js';
import { decode, encode, qrCode } from '../src/kit/dare.js';

let stored = null;
globalThis.localStorage = {
  getItem: (key) => key === 'lco_save' ? stored : null,
  setItem(key, value) { assert.equal(key, 'lco_save'); stored = value; },
};
let loads = 0;
const reload = async () => (await import('../src/kit/save.js?persistence=' + ++loads)).save;
const save = await reload();
const d = save.data;
assert.deepEqual([d.meta.lossLevel, d.meta.lossCount, d.req.bridge], [0, 0, 0]);

// A repeat visit can't re-issue a completed newcomer request or another free retry today.
const residents = ['mochi', 'biscuit'];
const now = Date.UTC(2026, 11, 12);
assert.ok(reqTick(d, now, residents));
assert.ok(d.req.list.some((r) => r.k === 'win' && r.who === residents[1]));
d.req.list = [];
d.level = d.meta.lossLevel = 14;
d.meta.lossCount = 2;
d.meta.recov[14] = '20800';
d.perf.gpu = true;
save.commit();
const again = (await reload()).data;
assert.equal(again.perf.gpu, true);
assert.deepEqual([again.meta.lossLevel, again.meta.lossCount, again.meta.recov[14]], [14, 2, '20800']);
assert.equal(again.req.bridge, 1);
assert.equal(reqTick(again, now + 1000, residents), false);

// The same level number can refer to several layouts. A rematch and a reply
// to that rematch must keep the original seats, board revision, goal and thread.
const base = (n, rev) => boardOf(n, rev).meta.benchSize;
noteSent(d, 'first');
for (const rev of new Set([2, 7, 9, BOARD_REV])) {
  const n = 14;
  const challenge = {
    rev, n, b: base(n, rev) + 1, k: 'l', m: 'chain', g: 2, x: 1,
    i: 'r' + rev, r: 'first', pg: 3, rd: 3, nm: 'Çınar', th: [{ nm: 'Gül', v: 3 }, { nm: 'Ege', v: 2 }],
  };
  const reply = decode(encode(challenge), base);
  const e = frImport(d, reply, now);
  assert.equal(e.rev, rev);
  assert.equal(e.mine, true);
  // The compact QR omits the names, thread and round number.
  frImport(d, decode(qrCode(challenge), base), now + 1);
  save.commit();
  const list = (await reload()).data.fr.list;
  const saved = list[0];
  assert.equal(list.filter((v) => v.id === reply.i).length, 1);
  for (const key of ['rev', 'n', 'b', 'k', 'm', 'g', 'x', 'nm', 'pg', 'rd', 'th']) {
    assert.deepEqual(saved[key], challenge[key], 'rematch lost ' + key + ' on revision ' + rev);
  }
  assert.equal(saved.mine, true);
  const reopened = decode(encode({ ...saved, i: saved.id }), base);
  assert.equal(reopened.rev ?? 2, rev);
  assert.deepEqual(boardOf(reopened.n, reopened.rev ?? 2), boardOf(n, rev));
}

// Load a result from before revisions were saved, plus corrupted optional fields.
stored = JSON.stringify({
  v: 9, level: 23, coins: 321, meta: { lossLevel: -2, lossCount: 1.5, recov: { 14: '20800', 15: [], bad: '1' } },
  fr: { list: [{ id: 'legacy', m: 'seats', n: 14, b: 5, g: 2, th: [null, { nm: '<x>', v: 2 }, {}], x: 1 }] },
});
const legacy = (await reload()).data;
assert.deepEqual([legacy.level, legacy.coins, legacy.meta.lossLevel, legacy.meta.lossCount], [23, 321, 0, 0]);
assert.deepEqual(legacy.meta.recov, { 14: '20800' });
assert.equal(legacy.fr.list[0].rev, 9);
assert.deepEqual(legacy.fr.list[0].th, [{ nm: 'x', v: 2 }]);
assert.equal(legacy.fr.list[0].x, undefined);
// R27 perf: noncritical analytics counters batch (one write after the burst); wins and purchases write at once
{
  const { track } = await import('../src/kit/analytics.js');
  let writes = 0;
  const set = localStorage.setItem;
  localStorage.setItem = (k, v) => { writes++; set(k, v); };
  for (let i = 0; i < 20; i++) track('pet');
  assert.equal(writes, 0);
  track('level_win');
  track('iap_purchase');
  assert.equal(writes, 2);
  assert.equal(JSON.parse(stored).counters.pet >= 20, true); // the immediate commit carried the batched counters
  localStorage.setItem = set;
}
console.log('Persistence checks passed (campaign recovery, café request, friend rematches and migration).');
