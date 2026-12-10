// R21 forgiving recovery: the one move that starts a winning line, and which cats it frees. Pure, no DOM.
import { exitRay, isWon } from './rules.js';
import { solveFrom, unitRoot } from './solver.js';

// { id, blocks }: id = first tap of a win found by the real-rules search (so the line still wins after it),
// blocks = the other cats whose exit ray this cat (or its kitten) sits on. null when no win is found.
export function clueFor(state, budget = 12000) {
  if (state.failed || isWon(state)) return null;
  const { order } = solveFrom(state, budget);
  if (!order || !order.length) return null;
  const id = order[0];
  const b = state.board;
  const blocks = [];
  for (const c of b.cats) {
    if (!state.alive[c.id] || c.kittenOf != null || c.id === id) continue;
    for (const [x, y] of exitRay(c, state.w, state.h)) {
      const o = state.grid[y * state.w + x];
      if (o >= 0 && unitRoot(b, o) === id) { blocks.push(c.id); break; }
    }
  }
  return { id, blocks };
}
