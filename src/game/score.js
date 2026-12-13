// Paws describe this clear. Café stars are the fixed first-clear payout
// for the board type. A hint (including the free recovery glow) costs no paw.
export function scoreClear(state, continued) {
  const clean = state.bonks === 0;
  const direct = !continued && !state.undos && !state.scoops;
  return { clean, direct, paws: 1 + Number(clean) + Number(direct) };
}

export function recordPaws(d, n, result) {
  // Retain higher marks already shown on the map in older saves.
  const old = d.bestStars[n];
  d.bestStars[n] = Math.max(Number.isInteger(old) && old <= 3 ? old : 0, result.paws);
}
