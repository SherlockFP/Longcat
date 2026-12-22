// Giant Cat boards (src/game/giant.js): valid, solvable on their real bench, never lost on the first tap, beyond the
// obvious policy, every piece of tail but the last in some cat's way, and the giant cannot leave before its whole tail is in.
import assert from 'node:assert/strict';
import { GIANTS, EVERY, giantBoard, giantOpen, giantDone, nextGiant, finishGiant, lengthOf, GIANT_REWARD } from '../src/game/giant.js';
import { validateBoard, DIRS } from '../src/core/board.js';
import { createState, tap, undo, canExit, isWon } from '../src/core/rules.js';
import { solve, replay } from '../src/core/solver.js';
import { compile, Sim } from '../src/core/search.js';
import { greedy, search, roots, draw } from './check-puzzles.mjs';

assert.equal(new Set(GIANTS.map((g) => g.id)).size, GIANTS.length);
for (const [i, g] of GIANTS.entries()) {
  const b = giantBoard(g), id = b.cats.length - 1, big = b.cats[id];
  assert.deepEqual(validateBoard(b), [], g.id);
  assert.equal(new Set([...g.colors, g.color]).size, g.colors.length + 1, g.id + ': the giant has its own colour');
  assert.equal(big.tail.length + big.cells.length, lengthOf(g));
  const t = big.tail.at(-1), c = big.cells[0];
  assert.equal(Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]), 1, g.id + ': tail and body are one cat');
  const s = solve(b, 200000);
  assert(s.solvable && replay(b, s.order).won, g.id + ' solvable');
  const ray = (cat) => { const [dx, dy] = DIRS[cat.dir], r = []; for (let [x, y] = [cat.cells.at(-1)[0] + dx, cat.cells.at(-1)[1] + dy]; x >= 0 && y >= 0 && x < b.w && y < b.h; x += dx, y += dy) r.push(x + ',' + y); return r; };
  const seg = g.colors.map((col) => b.objs.filter((o) => o.color === col).map((o) => o.cells[0].join()));
  assert(ray(big).some((q) => seg.at(-1).includes(q)), g.id + ': its nose is on its own last piece of tail');
  seg.slice(0, -1).forEach((cs, k) => assert(b.cats.slice(0, id).some((cat) => ray(cat).some((q) => cs.includes(q))), `${g.id}: piece ${k} of the tail is in nobody's way`));
  const st = createState(b);
  const open = roots(b).filter((x) => canExit(st, x));
  for (const x of open) { const r = tap(st, x); assert(r.ok && !r.failed && search(b, null, null, st), `${g.id}: opening tap ${x} loses`); undo(st, true); }
  const line = createState(b); // the giant is the last one out, on any line: check it on the solver's
  s.order.forEach((x, k) => { if (k < s.order.length - 1) assert(!canExit(line, id) || line.aliveCount === 1, g.id + ': the giant could leave early'); tap(line, x); });
  assert(isWon(line) && s.order.at(-1) === id);
  if (i) assert(!greedy(b), g.id + ' beats the obvious policy');
  const sim = new Sim(compile(b), g.seats), memo = new Map(); const go = () => { if (!sim.left) return 1; const k = sim.key(); if (memo.has(k)) return memo.get(k); let w = 0, n = 0; for (const u of sim.free()) { if (sim.apply(u)) { w += go(); n++; } sim.undo(); } const r = n ? w / n : 0; memo.set(k, r); return r; };
  const p = go();
  assert(p >= 0.25 && p <= 0.85, `${g.id}: random play wins ${p}`);
  console.log(`L${(i + 1) * EVERY} ${g.id.padEnd(9)} ${b.w}x${b.h} seats ${g.seats} giant ${lengthOf(g)} cells · opening taps ${open.length} · random play ${Math.round(p * 100)}%`);
  if (process.argv.includes('--v')) console.log(draw(b) + '\n');
}
const d = { level: 20, coins: 0, cafe: { stars: 0 } };
assert.equal(nextGiant(d), undefined);
d.level = 21;
assert.equal(nextGiant(d), GIANTS[0]);
assert(!giantOpen(d, GIANTS[1]));
assert(finishGiant(d, GIANTS[0]) && giantDone(d, GIANTS[0]) && !finishGiant(d, GIANTS[0]), 'paid once');
assert.deepEqual([d.coins, d.cafe.stars], [GIANT_REWARD.coins, GIANT_REWARD.stars]);
d.cafeLife = 'bad';
assert(!giantDone(d, GIANTS[0]) && finishGiant(d, GIANTS[0]), 'a broken save starts over');
console.log(`All ${GIANTS.length} giants proven.`);
