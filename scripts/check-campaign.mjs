// node scripts/check-campaign.mjs --report
// Exhaustive comparisons of two policies. "Safe" samples equally among all moves
// that fit right now. "Greedy" samples equally among the cheapest of those moves.
// Neither looks ahead. Reuse a state's probabilities across all paths reaching it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateBoard } from '../src/core/board.js';
import { boardOf, linkRev, R25, R27 } from '../src/core/curated.js';
import { compile, decisions, searchWin, Sim } from '../src/core/search.js';
import { replay } from '../src/core/solver.js';

function policies(board, allowed = () => true) {
  const sim = new Sim(compile(board), board.meta.benchSize);
  const memo = new Map();
  function visit() {
    if (!sim.left) return [1, 1];
    const key = sim.key();
    if (memo.has(key)) return memo.get(key);
    let safe = 0, count = 0, greedy = 0, ties = 0, best = Infinity;
    for (const u of sim.free()) {
      if (!allowed(sim, u)) continue;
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
  const b = boardOf(n, 10); // L14 moved on in rev 11, a rev 10 link still opens this one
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
  assert.equal(greedy, 1, name + ' (teaching / breather) a carrier-first strategy works');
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

// R27 roles over L1-40 (qa/codex-r26-rescore.md priority 2). The blanket "greedy wins" is gone: each board answers for its
// role. Opening (L1-4): forgiving. Teaching (a mechanic's first board): greedy still wins. Challenge (R27): the shortest
// wait always loses, the board is proven solvable with a seat to spare, every first tap keeps a win, and its one idea is
// proven below. Everything else plays exactly the rev 10 board.
const TEACHING = [5, 6, 7, 8, 9, 10, 12];
const SAFE = { 14: 0.65, 26: 0.65, 28: 0.7 }; // the gentler ones; the rest 0.4
const apart = (u, sim) => sim.C.ucats[u].length === 2; // a mother + kitten
// no win is left once the taps that show the idea are refused (`spare` of them allowed)
function onEveryWin(b, shows, spare = 0) {
  const sim = new Sim(compile(b), b.meta.benchSize);
  const lost = new Set();
  const win = (left) => {
    if (!sim.left) return true;
    const key = sim.key() + left;
    if (lost.has(key)) return false;
    for (const u of sim.free()) {
      const was = { used: sim.used, gone: sim.gone, cnt: [...sim.cnt] };
      const ok = sim.apply(u);
      const cost = ok && shows(sim, u, was) ? 1 : 0;
      const won = ok && cost <= left && win(left - cost);
      sim.undo();
      if (won) return true;
    }
    lost.add(key);
    return false;
  };
  return !win(spare);
}
// follow the cheapest tap to the first one that throws the win away: { trap, good: the taps that keep it, sim }
function trapOf(b) {
  const sim = new Sim(compile(b), b.meta.benchSize);
  const wins = (u) => { const r = sim.apply(u) && searchWin(sim, 150000, false) === 1; sim.undo(); return r; };
  for (;;) {
    const free = sim.free().sort((x, y) => sim.cost(x) - sim.cost(y));
    const good = free.filter(wins);
    assert.ok(good.length, 'greedy never throws the win away');
    if (!good.includes(free[0])) return { trap: sim.C.units[free[0]], good: good.map((u) => sim.C.units[u]), sim };
    sim.apply(free[0]);
  }
}
const mirrored = (b, x, y) => JSON.stringify(b.cats[x].cells.map(([cx, cy]) => [b.w - 1 - cx, cy])) === JSON.stringify(b.cats[y].cells);
const hop3 = (sim) => sim.boards.some((k) => k >= 3);
const familyParks = (sim, u, was) => apart(u, sim) && sim.used === was.used + 2;
const twinTrap = (b) => { const t = trapOf(b); return t.good.some((g) => mirrored(b, t.trap, g)); }; // the trap and the way through look alike
const IDEA = {
  14: twinTrap,
  // refuse to split a family over the last place, and the cheapest tap wins again
  18: (b) => policies(b, (sim, u) => !(apart(u, sim) && sim.C.cc[sim.ci] === sim.C.color[sim.C.ucats[u][0]] && sim.C.cap[sim.ci] - sim.fill === 1)).greedy === 1,
  20: (b) => onEveryWin(b, familyParks),
  23: (b) => onEveryWin(b, hop3),
  26: (b) => twinTrap(b) && onEveryWin(b, (sim, u, was) => sim.cnt[0] >= sim.C.need[0] && was.cnt[0] < sim.C.need[0] && sim.cnt[1] < sim.C.need[1]), // the left dog wakes, the right one sleeps on
  28: (b) => trapOf(b).good.every((g) => b.cats[g].color === b.carriers.at(-1).color),
  30: (b) => onEveryWin(b, (sim, u, was) => apart(u, sim) && b.folds.some((f) => was.gone === f.need - 2)), // two cats in one tap open a flap
  35: (b) => b.carriers.filter((c) => c.cap < 3).length === 4 && onEveryWin(b, (sim) => sim.boards.length >= 2), // one tap, two departures
  38: (b) => onEveryWin(b, hop3, 1), // one x3 hop is not enough
  40: (b) => b.meta.benchSize === 4 && onEveryWin(b, hop3) && onEveryWin(b, familyParks),
};
assert.deepEqual(Object.keys(IDEA), Object.keys(R27));
let greedyWins = 0;
for (let n = 1; n <= 40; n++) {
  const b = boardOf(n), old = boardOf(n, 10), name = `L${n}`;
  const line = replay(b, b.meta.order);
  assert.ok(line.won, name + ' stored line wins');
  const { safe: p, greedy, starts, traps } = policies(b);
  if (greedy === 1) greedyWins++;
  if (n <= 4) assert.ok(p >= 0.85, name + ' opening stays forgiving');
  if (n <= 15) assert.ok(p >= (n === 15 ? 0.45 : 0.7), name + ' no fail spike for a new player');
  if (TEACHING.includes(n)) assert.equal(greedy, 1, name + ' teaching: the plain strategy wins');
  if (!R27[n]) { assert.deepEqual(b, old, name + ' unchanged since rev 10'); continue; }
  assert.deepEqual(validateBoard(b), [], name);
  assert.equal(greedy, 0, name + ' challenge: the shortest wait always loses');
  assert.ok(p >= (SAFE[n] || 0.4), name + ` challenge: a careful player often wins (${pct(p)}%)`);
  assert.ok(starts >= 3 && !traps, name + ' every opening keeps a win');
  assert.ok(line.peak < b.meta.benchSize, name + ' solvable with a seat to spare');
  assert.ok(IDEA[n](b), name + ' its idea is what decides it');
  assert.equal(linkRev(n), 11, name + ' new links say 11');
  for (const k of ['kind', 'benchSize', 'n']) assert.equal(b.meta[k], old.meta[k], name + ' same ' + k);
  assert.equal(b.cats.length, old.cats.length, name + ' same number of cats');
  if (report) console.log(`${name} ${b.meta.cur || 'boss'}: seats ${minSeats(b)}/${b.meta.benchSize}, safe ${pct(policies(old).safe)} -> ${pct(p)}%, greedy ${pct(policies(old).greedy)} -> 0%`);
}
// each idea is named in EN and TR, short enough for the one-line toast of a 375px phone (a boss's first try has its own card)
const strings = readFileSync(new URL('../src/i18n-r11.js', import.meta.url), 'utf8');
for (const n of Object.keys(R27)) {
  const { cur, kind } = boardOf(+n).meta;
  for (const k of kind === 'boss' ? ['curTry_'] : ['curIdea_', 'curTry_']) {
    const said = [...strings.matchAll(new RegExp(`${k}${cur}: '(.*)',`, 'g'))].map((m) => m[1]);
    assert.ok(said.length === 2 && said.every((x) => x.length <= 41), `L${n} ${k}${cur}: EN + TR, 41 characters at most`);
  }
}
assert.ok(greedyWins >= 27 && greedyWins <= 30, `greedy wins over L1-40: ${greedyWins}`);
console.log(`R27 set pieces: ${Object.keys(R27).length}, each idea proven; the shortest-wait policy wins ${greedyWins} of L1-40`);
