// Difficulty probe (R20 audit method). node scripts/probe-difficulty.mjs [--levels=1-100|14,15] [--variants=0,1,2] [--runs=30] [--rev=9] [--greedy]
// Per level / seed variant: solvable + seats needed (searchWin with the real bench) and safe% = the novice proxy (random free cat,
// never a tap that fails right now). variant 0 = the board boardOf(n, rev) plays; v >= 1 = generateVariant(n, 3, v) (candidates for R21).
// Run it low priority: cmd //c "start /low /wait /b node scripts/probe-difficulty.mjs ..."
import os from 'node:os';
try { os.setPriority(os.constants.priority.PRIORITY_LOW); } catch {}
import { boardOf, BOARD_REV } from '../src/core/curated.js';
import { generateVariant } from '../src/core/generate.js';
import { compile, Sim, searchWin } from '../src/core/search.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const list = (s) => s.split(',').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const LEVELS = list(arg('levels', '1-100'));
const VARIANTS = list(arg('variants', '0'));
const RUNS = +arg('runs', 30);
const REV = +arg('rev', BOARD_REV);
const GREEDY = process.argv.includes('--greedy');
let seed = 12345; // reset per board (measure): the same board always reads the same
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

export function measure(board, runs = RUNS, greedy = GREEDY) {
  seed = 12345;
  const B = board.meta.benchSize || 5;
  const win = searchWin(new Sim(compile(board), B), 400000, false);
  let seats = -1;
  if (win === 1) for (let k = 0; k <= B; k++) { const r = searchWin(new Sim(compile(board), k), 150000, false); if (r === 1) { seats = k; break; } if (r === -1) { seats = -2; break; } }
  let sw = 0, gw = 0;
  for (let r = 0; r < runs; r++) for (const mode of greedy ? [1, 2] : [1]) {
    const s = new Sim(compile(board), B); let ok = true;
    while (s.left > 0) {
      const f = s.free(); if (!f.length) { ok = false; break; }
      const safe = [];
      for (const x of f) { const a = s.apply(x); s.undo(); if (a) safe.push(x); }
      const pool = safe.length ? safe : f;
      let u;
      if (mode === 1) u = pool[Math.floor(rnd() * pool.length)];
      else { let best = 1e9, bs = []; for (const x of pool) { const c = s.cost(x) + rnd() * 3; if (c < best) { best = c; bs = [x]; } } u = bs[0]; }
      if (!s.apply(u)) { ok = false; break; }
    }
    if (ok) { if (mode === 1) sw++; else gw++; }
  }
  const mech = {}; for (const c of board.cats) if (c.mech) mech[c.mech] = (mech[c.mech] || 0) + 1; for (const o of board.objs || []) mech[o.kind] = (mech[o.kind] || 0) + 1; if (board.folds) mech.fold = board.folds.length;
  const ms = Object.entries(mech).map(([k, v]) => k + v).join(',') || '-';
  return { mech: ms, shape: board.shape ? board.shape.name : '-', cats: board.cats.length, wh: board.w + 'x' + board.h, B, win, seats, safe: Math.round(sw / runs * 100), ...(greedy ? { greedy: Math.round(gw / runs * 100) } : {}) };
}

if (process.argv[1] && process.argv[1].endsWith('probe-difficulty.mjs')) {
  for (const n of LEVELS) for (const v of VARIANTS) {
    const t0 = Date.now();
    let row;
    try { row = measure(v === 0 ? boardOf(n, REV) : generateVariant(n, 3, v)); } catch (e) { row = { err: String(e.message || e) }; }
    console.log(JSON.stringify({ n, v, ...row, ms: Date.now() - t0 }));
  }
}
