// Shopkeeper's Puzzles (src/game/puzzles.js): every board is valid, wins with its real bench (solver + replay on the
// real rules), meets its gold goal (the fewest seats any clear needs), and its twist is on EVERY gold line: an exhaustive
// search on the real rules that refuses any tap showing the twist finds no gold clear. Whether every clear on the real
// bench needs it too is reported (a lesson board may forgive a sloppy clear). Also unlocks and the one-time reward.
// --v draws each board, --only=<id> checks one.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { PUZZLES, CHAPTERS, chapterOf, puzzleBoard, puzzleOpen, puzzleStamp, puzzlesSolved, finishPuzzle, PUZZLE_REWARD } from '../src/game/puzzles.js';
import { SHOPS, SHOPS_NEW } from '../data/street.js';
import { validateBoard, COLORS } from '../src/core/board.js';
import { createState, tap, undo, canExit, isWon } from '../src/core/rules.js';
import { solve, replay } from '../src/core/solver.js';
import { springHop, exitDirNow } from '../src/core/content-mech.js';
import { compile, Sim } from '../src/core/search.js';

const verbose = process.argv.includes('--v');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

const fam = (cats, o) => o >= 0 && (cats[o].kittenOf != null || cats.some((k) => k.kittenOf === o));
// each twist: did this tap show it? (r = tap result, pre = taken before the tap)
export const TWISTS = {
  thaw2: (r) => r.events.filter((e) => e.type === 'thaw').length >= 2, // one tap thaws two frozen cats
  split: (r, st) => r.events.some((e) => e.type === 'load' && r.events.some((b) => b.type === 'bench' && b.color === e.color && st.board.cats[b.id].color === e.color)) && r.freed.length > 1, // a family boards on two departures
  domino: (r) => r.events.filter((e) => e.type === 'depart').length >= 2 && r.events.some((e) => e.type === 'gate'), // one tap: a departure opens a gate, a bench chain departs again
  page2: (r) => r.events.filter((e) => e.type === 'unfold').length >= 2, // one tap opens two flaps
  hurdle: (r, st, pre) => pre, // a spring cat hops a whole mother + kitten
  duet: (r, st) => r.events.filter((e) => e.type === 'load' && st.board.cats[e.id].mech === 'twin').length >= 2, // a twin pair rides one carrier together
  knock: (r) => r.events.some((e) => e.type === 'knock'), // a passing cat rolls a ball of yarn out of the way
  unlock: (r) => r.events.some((e) => e.type === 'unlock' && e.ids.length >= 2), // the key cat leaves and two padlocks open at once
  swivel: (r, st, pre) => pre, // a swivel bed's cat leaves by a side it was not facing at the start
};
export const preOf = {
  swivel: (st, id) => st.board.cats[id].mech === 'swivel' && exitDirNow(st, id) !== st.board.cats[id].dir,
  hurdle: (st, id) => { const c = springHop(st, id); return !!c && fam(st.board.cats, st.grid[c[1] * st.w + c[0]]); },
};

export const roots = (b) => b.cats.filter((c) => c.kittenOf == null && !(c.twin != null && c.twin < c.id)).map((c) => c.id);
// depth-first search on the real rules: a winning line of cat ids, or null. avoid(r, st, pre) = a tap that may not be used
export function search(b, avoid, pre, st = createState(b), memo = new Set()) {
  const ids = roots(b);
  const key = () => st.alive.join('') + '|' + st.bench.filter((x) => x >= 0).map((x) => b.cats[x].color).sort().join('');
  const dfs = () => {
    if (isWon(st)) return [];
    const k = key();
    if (memo.has(k)) return null;
    memo.add(k);
    for (const id of ids) {
      if (!canExit(st, id)) continue;
      const p = pre ? pre(st, id) : null;
      const r = tap(st, id);
      if (!r.ok) continue;
      const tail = r.failed || (avoid && avoid(r, st, p)) ? null : dfs();
      undo(st, true);
      if (tail) return [id, ...tail];
    }
    return null;
  };
  return dfs();
}
// the obvious policy: board now, else the cat whose carrier comes soonest, never an immediate overflow
export function greedy(b) {
  const st = createState(b);
  for (let guard = 0; guard < 99 && !isWon(st) && !st.failed; guard++) {
    const free = roots(b).filter((id) => canExit(st, id));
    const at = (id) => { const i = st.carriers.findIndex((c) => c.color === b.cats[id].color); return i < 0 ? 99 : i; };
    free.sort((x, y) => at(x) - at(y));
    let moved = false;
    for (const id of free) {
      const r = tap(st, id);
      if (r.ok && !r.failed) { moved = true; break; }
      if (r.ok) undo(st, true);
    }
    if (!moved) return false;
  }
  return isWon(st);
}
const ARROW = { U: '^', R: '>', D: 'v', L: '<' };
export function draw(b) {
  const g = Array.from({ length: b.h }, () => Array(b.w).fill(' .'));
  for (const c of b.cats) c.cells.forEach(([x, y], i) => {
    const head = i === c.cells.length - 1;
    g[y][x] = (head ? ARROW[c.dir] : COLORS[c.color][0]) + (head ? COLORS[c.color][0] : c.mech ? c.mech[0] : c.kittenOf != null ? 'k' : String.fromCharCode(97 + c.id));
  });
  for (const o of b.objs) for (const [x, y] of o.cells) g[y][x] = o.kind === 'gate' ? 'G' + COLORS[o.color][0] : ' D';
  for (const f of b.folds || []) for (const [x, y] of f.cells) g[y][x] = g[y][x].replace(' ', '_').replace('.', '_');
  return g.map((r) => r.join(' ')).join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
function main() {
  const keeperIds = new Set([...SHOPS, ...SHOPS_NEW].map((s) => s.id));
  assert.equal(CHAPTERS.length, SHOPS.length + SHOPS_NEW.length, 'R27: every keeper has a chapter');
  assert.equal(new Set(PUZZLES.map((p) => p.id)).size, PUZZLES.length);
  for (const shop of CHAPTERS) {
    assert(keeperIds.has(shop), shop);
    assert.equal(PUZZLES.filter((p) => p.shop === shop).length, 3, shop + ' has three boards');
  }
  let losses = 0;
  for (const p of PUZZLES) {
    if (only && p.id !== only) continue;
    const b = puzzleBoard(p);
    assert.deepEqual(validateBoard(b), [], p.id);
    assert(TWISTS[p.twist], p.id + ' twist');
    assert(p.gold >= 1 && p.gold <= p.seats, p.id + ' gold seats');
    const s = solve(b, 200000);
    assert(s.solvable, p.id + ' solver finds a win with its real bench');
    const rp = replay(b, s.order);
    assert(rp.won, p.id + ' solver line replays to a win');
    // gold: a winning line on the gold seat count, replayed on the real board
    const tight = { ...b, meta: { ...b.meta, benchSize: p.gold } };
    const gl = search(tight, null, null);
    assert(gl, p.id + ' gold is reachable');
    const gr = replay(b, gl);
    assert(gr.won && gr.peak <= p.gold, p.id + ' gold line');
    if (p.gold > 1) assert(!search({ ...b, meta: { ...b.meta, benchSize: p.gold - 1 } }, null, null), p.id + ' gold asks for the fewest seats');
    // the twist is on every gold line (exhaustive), and on the solver's line on the real bench
    const tw = (r, st, pre) => TWISTS[p.twist](r, st, pre);
    assert.equal(search(tight, tw, preOf[p.twist]), null, p.id + ': a gold clear without the twist');
    const shows = (order) => { const st = createState(b); return order.some((id) => { const pre = preOf[p.twist]?.(st, id); return tw(tap(st, id), st, pre); }); };
    assert(shows(gl), p.id + ': the gold line shows the twist');
    // R27: these two stories say the key cat is in a fix, so it must be (the unlock twist alone passes a free key)
    if (p.id === 'mail2' || p.id === 'mail3') assert(!canExit(createState(b), b.cats.find((c) => c.mech === 'key').id), p.id + ': the key cat starts blocked');
    const strict = !search(b, tw, preOf[p.twist]); // every clear on the real bench shows it too
    assert.equal(p.loose, !strict, p.id + ': loose (the payoff waits for gold) exactly when a clear can skip the twist'); // R27
    const st = createState(b);
    const open = roots(b).filter((id) => canExit(st, id));
    const good = open.filter((id) => { const r = tap(st, id); const ok = r.ok && !r.failed && !!search(b, null, null, st); undo(st, true); return ok; });
    const g = greedy(b);
    if (!g) losses++;
    console.log(`${p.id.padEnd(8)} ${p.shop.padEnd(8)} ${p.twist.padEnd(6)} ${strict ? 'every clear' : 'gold only '} seats ${p.seats} gold ${p.gold} cats ${b.cats.length} · opening taps that win ${good.length}/${open.length} · greedy ${g ? 'wins' : 'LOSES'} · solver ${s.order.join(',')}`);
    if (verbose) console.log(draw(b) + '\n  queue ' + b.carriers.map((c) => COLORS[c.color] + (c.cap < 3 ? ':' + c.cap : '')).join(' ') + '\n');
  }

  if (!only) {
    assert(losses >= PUZZLES.length / 2, `R27: at least half the boards defeat the greedy policy (${losses}/${PUZZLES.length})`);
    // R27: the Bakery's board 2 is a bridge: a player who never looks ahead still wins it about half the time
    const bridge = (id) => { const b = puzzleBoard(PUZZLES.find((p) => p.id === id)); const sim = new Sim(compile(b), b.meta.benchSize), memo = new Map(); const go = () => { if (!sim.left) return 1; const k = sim.key(); if (memo.has(k)) return memo.get(k); let w = 0, n = 0; for (const u of sim.free()) { if (sim.apply(u)) { w += go(); n++; } sim.undo(); } const r = n ? w / n : 0; memo.set(k, r); return r; }; return go(); };
    const [b1, b2, b3] = ['thaw1', 'thaw2', 'thaw3'].map(bridge);
    assert(b1 > b2 && b2 > b3 && b2 >= 0.3 && b2 <= 0.7, `R27: thaw2 is a bridge (random play ${[b1, b2, b3].map((x) => Math.round(x * 100)).join('/')}%)`);
  }
  // unlocks follow the keepers, rewards are paid once, gold upgrades the stamp
  const d = { coins: 0, cafe: { stars: 0, street: 0 }, cafeLife: { puzzles: 'bad save' } };
  assert(!puzzleOpen(d, PUZZLES[0]));
  d.cafe.street = 8; // the first house (8 pieces) is done: its keeper moved in
  assert(puzzleOpen(d, PUZZLES.find((p) => p.shop === SHOPS[0].id)));
  assert(!puzzleOpen(d, PUZZLES.find((p) => p.shop === SHOPS[1].id) || { shop: SHOPS[1].id }));
  const p0 = PUZZLES[0];
  assert.equal(puzzleStamp(d, p0), 0);
  assert(finishPuzzle(d, p0, 99).first);
  assert.deepEqual([d.coins, d.cafe.stars, puzzleStamp(d, p0)], [PUZZLE_REWARD.coins, PUZZLE_REWARD.stars, 1]);
  assert(!finishPuzzle(d, p0, p0.gold).first);
  assert.deepEqual([d.coins, d.cafe.stars, puzzleStamp(d, p0)], [PUZZLE_REWARD.coins, PUZZLE_REWARD.stars, 2]);
  finishPuzzle(d, p0, 99);
  assert.equal(puzzleStamp(d, p0), 2, 'a worse replay keeps gold');
  assert.equal(puzzlesSolved(d), 1);
  // every board has its story in both languages, every twist its rule line; the street, Residents and play hooks exist
  const ui = readFileSync(new URL('../src/ui/puzzles.js', import.meta.url), 'utf8');
  for (const p of PUZZLES) assert.match(ui, new RegExp(`\\n  ${p.id}: \\[\\['[^']+', '[^']+', '[^']+'\\],\\n    \\['[^']+', '[^']+', '[^']+'\\]\\],`), p.id + ' story EN + TR');
  for (const tw of new Set(PUZZLES.map((p) => p.twist))) assert.equal(ui.split(`pzRule_${tw}:`).length, 3, tw + ' rule EN + TR');
  assert.equal(ui.split('pzLoose:').length, 3, 'R27: the loose clear line EN + TR');
  assert.equal(ui.split('pzPrize:').length, 3, 'R27: the chapter prize line EN + TR');
  assert.match(ui, /mark === 2 \|\| \(mark && !p\.loose\) \? payoff : mark \? t\('pzLoose'/, 'R27: a loose board tells its payoff on gold only');
  const uiJs = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(uiJs, /data-act="puzzles" data-shop=/, 'a built shop on Cat Street opens its chapter');
  assert.match(uiJs, /class="pzopen" data-act="puzzles"/, 'Residents opens the puzzles');
  assert.match(main, /\['practice', 'memory', 'replay', 'puzzle', 'giant'\]\.includes/, 'a puzzle and a giant are practice: no lives, no quests');
  assert.match(main, /\{ kind: 'puzzle', k: id, goal: \{ kind: 'seats', n: p\.gold \}, puzzle: p \}/, 'R27: a puzzle passes its gold seats to the HUD goal pill');
  assert.match(main, /if \(!sh \|\| sh\.kind === 'rush' \|\| !sh\.goal/, 'R27: goalPill reads any show goal (puzzle included)');
  console.log(`All ${PUZZLES.length} shop puzzles proven: real bench, fewest-seat gold, the twist on every gold clear.`);
}
