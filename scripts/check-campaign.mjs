// node scripts/check-campaign.mjs --report
// Exhaustive comparisons of two policies. "Safe" samples equally among all moves
// that fit right now. "Greedy" samples equally among the cheapest of those moves.
// Neither looks ahead. Reuse a state's probabilities across all paths reaching it.
import assert from 'node:assert/strict';
import { validateBoard } from '../src/core/board.js';
import { boardOf, R25 } from '../src/core/curated.js';
import { compile, decisions, searchWin, Sim } from '../src/core/search.js';
import { replay } from '../src/core/solver.js';

function policies(board) {
  const sim = new Sim(compile(board), board.meta.benchSize);
  const memo = new Map();
  function visit() {
    if (!sim.left) return [1, 1];
    const key = sim.key();
    if (memo.has(key)) return memo.get(key);
    let safe = 0, count = 0, greedy = 0, ties = 0, best = Infinity;
    for (const u of sim.free()) {
      const cost = sim.cost(u);
      if (sim.apply(u)) {
        const [p, g] = visit();
        count++;
        safe += p;
        if (cost < best) { best = cost; ties = 0; greedy = 0; }
        if (cost === best) { greedy += g; ties++; }
      }
      sim.undo();
    }
    const result = count ? [safe / count, greedy / ties] : [0, 0];
    memo.set(key, result);
    return result;
  }
  const [safe, greedy] = visit();
  const starts = sim.free();
  const traps = starts.filter((u) => {
    const playable = sim.apply(u) && visit()[0] > 0;
    sim.undo();
    return !playable;
  });
  return { safe, greedy, starts: starts.length, traps: traps.length };
}

function minSeats(board) {
  const C = compile(board);
  for (let k = 0; k <= board.meta.benchSize; k++) {
    const result = searchWin(new Sim(C, k), 150000, false);
    assert.notEqual(result, -1, `L${board.meta.n} search budget exhausted`);
    if (result === 1) return k;
  }
  assert.fail(`L${board.meta.n} unsolvable`);
}

const report = process.argv.includes('--report');
const pct = (p) => Math.round(p * 100);
const changed = Object.keys(R25).map(Number);
const safe = {};
for (const n of changed) {
  const b = boardOf(n);
  const old = boardOf(n, 9);
  const name = `L${n}`;
  assert.deepEqual(validateBoard(b), [], name);
  assert.equal(b.meta.n, n, name);
  assert.equal(b.meta.kind, old.meta.kind, name);
  assert.equal(b.meta.benchSize, old.meta.benchSize, name);
  assert.equal(b.cats.length, old.cats.length, name);
  assert.equal(b.shape?.name, old.shape?.name, name);
  assert.equal(b.folds?.length, old.folds?.length, name);
  const pieces = (x) => [...x.objs.map((o) => o.kind), ...x.cats.map((c) => c.mech).filter(Boolean)].sort();
  assert.deepEqual(pieces(b), n === 13 ? ['yarn', 'yarn'] : pieces(old), name);
  const line = replay(b, b.meta.order);
  assert.ok(line.won && line.peak < b.meta.benchSize, name + ' solution with a spare seat');
  const d = decisions(b, b.meta.order);
  assert.ok(d.chains >= 1, name + ' multi-cat hop');
  const { safe: p, greedy, starts, traps } = policies(b);
  const seats = minSeats(b);
  assert.ok(seats >= 2 && seats <= 3, name + ' seats');
  assert.ok(starts >= 3 && !traps, name + ' every opening keeps a win');
  assert.equal(greedy, 1, name + ' a carrier-first strategy works');
  safe[n] = pct(p);
  if (report) {
    const prev = policies(old);
    console.log(`${name} seats ${minSeats(old)} -> ${seats}, safe ${pct(prev.safe)} -> ${safe[n]}%, greedy ${pct(prev.greedy)} -> ${pct(greedy)}%, starts ${starts}, hops ${d.chains}`);
  }
  if (n === 10) assert.ok(seats === 3 && d.chain3 && b.meta.kind === 'boss', 'mini boss triple hop');
  if (n === 13) assert.ok(d.chain3 && b.cats.filter((c) => c.kittenOf != null).length === 3, 'yarn and three pairs');
  if (n === 24) assert.ok(d.chains >= 2, 'crossed rails chain lesson');
}
assert.ok(safe[10] >= 65 && safe[10] <= 85, 'mini boss choice');
assert.ok(safe[13] >= 75 && safe[14] >= 65 && safe[14] <= 85, 'ramp before the first hard puzzle');
assert.ok(safe[15] >= 40 && safe[15] <= 55 && safe[16] >= 70 && safe[19] >= 55, 'space between challenges');
for (const n of [21, 24, 61, 66, 81, 95, 97, 99]) assert.ok(safe[n] >= 55, `L${n} breather`);
assert.ok(safe[96] >= 30 && safe[96] <= 45, 'hard puzzle between breathers');
console.log(`R25 campaign: ${changed.length} boards, all opening moves solvable, L13-16 safe ${[13, 14, 15, 16].map((n) => safe[n]).join('/')}%`);
