// R26 paint puddles (pure, no DOM). A puddle of paint sits on an empty floor cell. A cat that runs out through it comes
// out in the puddle's colour: on the board it wears its coat (cat.coat), on the bench and in the carrier it is
// cat.color. The rules, the solver and the generator only ever see cat.color, so a puddle never changes which lines
// win: it changes what the board SHOWS, and the player has to read the lanes (or count the colours) to plan.
// board.paint = [{ cell: [x, y], color }]; cat.coat = the colour it shows before it runs (only on a cat whose own lane
// crosses a puddle of colour cat.color). Every cat that can run through a puddle (any swivel side, a twin's own lane, a
// kitten behind its mother) is already that puddle's colour, so the board stays true whatever order it is played in.
// Where: the campaign from L601 (past the pinned deals, generate.js) and the daily puzzle (main.js).
import { exitRay, createState, tap, canExit } from './rules.js';
import { swivelSeq, rayCells } from './content-mech.js';
import { isVoid } from './shape.js';
import { makeRng, hashSeed } from './rng.js';

export const PAINT_FROM = 601; // the lesson: the breather after the L600 boss
const NEAR = 2; // a puddle sits within this many cells of its cat's head, so the lane reads at a glance

// how many puddles level n asks for (0 before PAINT_FROM): 2 on the lesson, then on about half the boards of the next
// 19 and a third after, like the R13 remix (mech3.js remix3)
export function paintPlan(n) {
  if (!(n >= PAINT_FROM)) return 0;
  if (n === PAINT_FROM) return 2;
  const rng = makeRng(hashSeed('paint', n));
  return rng.chance(n < PAINT_FROM + 20 ? 0.55 : 0.35) ? rng.int(1, 2) : 0;
}

// cell index -> ids of every cat that can run over it (a kitten runs its mother's lane, a swivel any of its sides)
function crossers(board) {
  const { w, h, cats } = board;
  const by = new Map();
  const add = (i, id) => { if (!by.has(i)) by.set(i, new Set()); by.get(i).add(id); };
  for (const c of cats) {
    if (c.kittenOf != null) continue;
    const lanes = c.mech === 'swivel' ? swivelSeq(c).map((d) => rayCells(c, d, w, h)) : [exitRay(c, w, h)];
    const ids = [c.id, ...cats.filter((k) => k.kittenOf === c.id).map((k) => k.id)];
    for (const lane of lanes) for (const [x, y] of lane) for (const id of ids) add(y * w + x, id);
  }
  return by;
}

// problems with a board's puddles and coats (empty = sound); check-core runs it over every painted board
export function paintErrors(board) {
  const errs = [];
  const { w, h, cats } = board;
  const paint = board.paint || [];
  const used = new Set();
  for (const c of cats) for (const [x, y] of c.cells) used.add(y * w + x);
  for (const o of board.objs || []) for (const [x, y] of o.cells) used.add(y * w + x);
  for (const f of board.folds || []) for (const [x, y] of f.cells) used.add(y * w + x);
  const by = crossers(board);
  const at = new Map();
  paint.forEach((p, k) => {
    const [x, y] = p.cell;
    const i = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || used.has(i) || isVoid(board, x, y) || at.has(i)) errs.push(`puddle ${k} not on a free floor cell`);
    at.set(i, p.color);
    for (const id of by.get(i) || []) if (cats[id].color !== p.color) errs.push(`cat ${id} runs through puddle ${k} but is not its colour`);
  });
  for (const c of cats) {
    if (c.coat == null) continue;
    const hit = exitRay(c, w, h).map(([x, y]) => at.get(y * w + x)).filter((v) => v != null);
    if (c.mech || c.kittenOf != null || cats.some((k) => k.kittenOf === c.id)) errs.push(`cat ${c.id} has a coat and a mechanic or kitten`);
    if (hit.length !== 1 || hit[0] !== c.color || c.coat === c.color) errs.push(`cat ${c.id} coat ${c.coat} does not match one puddle on its lane`);
  }
  return errs;
}

// a player who believes the coats: taps a free cat that SHOWS the front carrier's colour, else the one whose shown colour
// comes soonest. -> { misread: taps that expected the carrier and took a seat, lost, peak }
export function fooled(board) {
  const s = createState(board);
  const shown = (c) => (c.coat != null ? c.coat : c.color);
  let misread = 0;
  for (let step = 0; step < 200 && s.aliveCount > 0 && !s.failed; step++) {
    const free = board.cats.filter((c) => c.kittenOf == null && canExit(s, c.id));
    if (!free.length) break;
    const q = s.carriers.map((c) => c.color);
    const rank = (c) => { const k = q.indexOf(shown(c)); return k < 0 ? 99 : k; };
    free.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    if (rank(free[0]) === 0 && free[0].color !== q[0]) misread++;
    tap(s, free[0].id);
  }
  return { misread, lost: s.aliveCount > 0 || s.failed, peak: s.benchPeak };
}

// put up to `want` puddles on a finished board (mutates it). Each puddle goes on a lane cell near the head of a plain cat
// (no mechanic, no kitten) where every cat that can run over the cell shares that cat's colour; the cat gets the coat
// that fools a colour-trusting player most. Returns how many were placed.
export function addPaint(board, want, ...seed) {
  if (!want) return 0;
  const { w, h, cats } = board;
  const rng = makeRng(hashSeed('addpaint', ...seed));
  board.paint = board.paint || [];
  const cols = [...new Set((board.carriers || []).map((c) => c.color))];
  if (cols.length < 2) return 0;
  const used = new Set();
  for (const c of cats) for (const [x, y] of c.cells) used.add(y * w + x);
  for (const o of board.objs || []) for (const [x, y] of o.cells) used.add(y * w + x);
  for (const f of board.folds || []) for (const [x, y] of f.cells) used.add(y * w + x);
  const by = crossers(board);
  const plain = (c) => !c.mech && c.kittenOf == null && !cats.some((k) => k.kittenOf === c.id);
  let placed = 0;
  for (const t of rng.shuffle(cats.filter(plain))) {
    if (placed >= want) break;
    const lane = exitRay(t, w, h);
    if (lane.some(([x, y]) => board.paint.some((p) => p.cell[0] === x && p.cell[1] === y))) continue;
    const cells = lane.slice(0, NEAR).filter(([x, y]) => {
      const i = y * w + x;
      if (used.has(i) || isVoid(board, x, y)) return false;
      if (board.paint.some((p) => Math.abs(p.cell[0] - x) + Math.abs(p.cell[1] - y) <= 2)) return false; // puddles apart
      // every cat over it is the puddle's colour and has no other puddle on its way
      return [...by.get(i)].every((id) => cats[id].color === t.color && cats[id].coat == null);
    });
    if (!cells.length) continue;
    const cell = rng.pick(cells);
    board.paint.push({ cell: cell.slice(), color: t.color });
    let best = -1;
    let pick = null;
    for (const c of rng.shuffle(cols.filter((c) => c !== t.color))) {
      t.coat = c;
      const f = fooled(board);
      const k = 10 * f.misread + (f.lost ? 5 : 0) + f.peak;
      if (k > best) { best = k; pick = c; }
    }
    t.coat = pick;
    placed++;
  }
  if (!board.paint.length) delete board.paint;
  return placed;
}
