import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEMORIES, memoryBoard, stamp, collected, unlocked, finishMemory } from '../src/game/memories.js';
import { validateBoard } from '../src/core/board.js';
import { tap, createState, isWon } from '../src/core/rules.js';
import { compile, Sim, searchWin } from '../src/core/search.js';

const residents = JSON.parse(readFileSync(new URL('../data/cafe.json', import.meta.url))).areas
  .flatMap(a => a.tasks.filter(t => t.resident).map(t => t.resident.id));
const d = { cafe: { hearts: {} }, cafeLife: { memories: 'bad save' } };
assert.equal(new Set(MEMORIES.map(m => m.id)).size, 12);
assert.deepEqual(new Set(MEMORIES.flatMap(m => m.cast)), new Set(residents));
for (const m of MEMORIES) {
  const b = memoryBoard(m);
  assert.deepEqual(validateBoard(b), [], m.id);
  assert(!unlocked(m, residents.filter(id => id !== m.cast.at(-1))));
  assert(unlocked(m, residents));
  const C = compile(b);
  const sim = new Sim(C, m.goal.kind === 'seats' ? m.goal.n : m.seats);
  // Search for a *winning* chain, then replay the witness with the real
  // cushion count and the actual rules (not the compact search model).
  const seen = new Set();
  function find() {
    const key = sim.key();
    if (seen.has(key)) return null;
    seen.add(key);
    for (const move of sim.free()) {
      let tail = null;
      if (sim.apply(move)) {
        const enough = sim.boards.reduce((a, v) => a + v, 0) >= m.goal.n;
        if (!enough) tail = find();
        else if (searchWin(sim, 100000) === 1) tail = sim.line;
      }
      sim.undo();
      if (tail) return [move, ...tail];
    }
    return null;
  }
  const line = m.goal.kind === 'chain' ? find() : searchWin(sim, 100000) === 1 && sim.line;
  assert(line, m.id);
  const state = createState(b);
  let chain = 0;
  for (const u of line) {
    const result = tap(state, C.units[u]);
    assert(result.ok && !result.failed, m.id);
    chain = Math.max(chain, result.events.filter(e => e.type === 'board').length);
  }
  assert(isWon(state), m.id);
  assert.equal(stamp(d, m), 0);
  assert(finishMemory(d, m, m.seats, 0).first);
  assert.equal(stamp(d, m), 1);
  const hearts = { ...d.cafe.hearts };
  const earned = finishMemory(d, m, state.benchPeak, chain);
  assert(earned.gold && !earned.first, m.id);
  finishMemory(d, m, m.seats, 0);
  assert.equal(stamp(d, m), 2);
  assert.deepEqual(d.cafe.hearts, hearts);
  console.log(m.id, 'gold', m.goal.kind, m.goal.n, 'via', line.map(u => C.units[u]).join(','));
}
assert.equal(collected(d), MEMORIES.length);
for (const id of residents) assert.equal(d.cafe.hearts[id], MEMORIES.filter(m => m.cast.includes(id)).length);
console.log('All café memories solvable. Gold, unlocks and one-time rewards verified.');
