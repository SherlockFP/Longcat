// Hand-built puzzles and selected generator deals. Keep each revision intact:
// boardOf(n, rev) must reproduce the exact puzzle that a friend shared.
import { makeCat, makeBoard, dirOfCells, BREEDS, DIRS } from './board.js';
import { generate, generateVariant } from './generate.js';

export const BOARD_REV = 11; // board revision in kit/dare.js. 5 = the R11x schedule (generate.js SCHED 2:
// bosses, shaped boards, folded quilts); 2, 3 and 4 (made before it) keep the schedule-1 board; 6 = 5 + the R12 L9 / L10
// (the teaching pair on L9, the old L9 moved to L10); 7 = 6 + both R13 lanes, whose levels do not overlap: the R13 opening
// (R13 below: L1-3, L5-7, L10) and schedule 3 (padlocks, colour gates and twins past L100, a board that changes shape far
// more often from L16); 8 = 7 + the R14 retunes (L9, L101); 9 = R21 / R22; 10 = R25;
// 11 = the R27 set pieces. Old links keep their board.
export const SHAPE3_FROM = 16; // schedule 3 deals new boards from here on (L15 is the same board on 2 and 3)
// A new link names the oldest revision that plays today's board.
const SINCE = { 6: 3, 9: 6, 11: 3, 7: 4, 10: 6 };
export const SCHED_FROM = 15;
export function linkRev(n) {
  if (R27[n]) return 11;
  if (R25[n]) return 10;
  if (R21[n]) return 9;
  if (R14[n]) return 8;
  if (n >= SHAPE3_FROM || R13[n]) return 7;
  if (n >= SCHED_FROM) return 5;
  return CURATED[n] ? SINCE[n] : 3;
}

const mk = (list) => list.map(([breed, cells, mom], i) => makeCat(i, cells, breed, mom));
const O = 'tabby', B = 'tuxedo', P = 'calico', G = 'gray';

// L9 "the big pair": blue goes first and the last blue sits at the foot of a staircase (orange, orange, pink, orange,
// each freeing the next): four cushions. The big green mother + kitten by the thumb is free all along, and parked
// it squats on TWO cushions until green comes last: 4 + 2 > 5, a proven loss from the moment it parks.
function bigPair(n) {
  const cats = mk([
    [O, [[2, 0], [3, 0]]], // 0 orange, free: the first step
    [O, [[2, 2], [2, 1]]], // 1 orange, held by 0
    [P, [[4, 2], [3, 2]]], // 2 pink, held by 1
    [O, [[4, 4], [4, 3]]], // 3 orange, held by 2
    [B, [[2, 4], [3, 4]]], // 4 the last blue, held by 3
    [B, [[0, 4], [0, 3]]], // 5 blue, free
    [B, [[3, 5], [4, 5], [5, 5]]], // 6 blue, free
    [P, [[2, 6], [2, 5]]], // 7 pink, held by 4
    [P, [[0, 6], [1, 6]]], // 8 pink, held by 7
    [G, [[3, 7], [2, 7], [1, 7]]], // 9 the green mother, free (the obvious park)
    [G, [[5, 7], [4, 7]]], // 10 her kitten
    [G, [[5, 1], [5, 2], [5, 3]]], // 11 green, held by 6 and the pair
  ]);
  cats[10].kittenOf = 9;
  const carriers = [{ color: 1, cap: 3 }, { color: 0, cap: 3 }, { color: 2, cap: 3 }, { color: 3, cap: 3 }];
  return makeBoard(6, 8, cats, { n, kind: 'normal', benchSize: 5, cur: 'pair', colors: 4, order: [5, 6, 0, 1, 2, 3, 4, 7, 8, 9, 11] }, carriers);
}

export const CURATED = {
  // L6 "last cushion": the last orange sleeps under a ladder of five cats (three blues, two pinks). Digging it out takes
  // all five cushions; the orange that comes out then fills its carrier, the blues hop in, the pinks follow: x5.
  // The trap: a green that wakes halfway (its carrier comes last); parked, it takes the cushion the ladder needs.
  6: () => {
    const cats = mk([
      [O, [[0, 7], [0, 6], [0, 5]]], // 0 orange, free
      [O, [[5, 6], [5, 7]]], // 1 orange, free
      [O, [[2, 7], [2, 6]]], // 2 the last orange, under the ladder
      [B, [[1, 5], [2, 5], [3, 5]]], // 3 ladder
      [P, [[3, 4], [2, 4], [1, 4]]], // 4 ladder
      [B, [[1, 3], [2, 3], [3, 3]]], // 5 ladder
      [P, [[3, 2], [2, 2], [1, 2]]], // 6 ladder
      [B, [[1, 1], [2, 1], [3, 1]]], // 7 ladder
      [P, [[4, 6], [3, 6]]], // 8 pink, behind the last orange
      [G, [[4, 7], [3, 7]]], // 9 green, behind the last orange
      [G, [[1, 7], [1, 6]]], // 10 green, under the ladder
      [G, [[5, 2], [4, 2]]], // 11 green, wakes when pink 6 leaves: the trap
    ]);
    for (const c of cats) c.cells = c.cells.map(([x, y]) => [x, y - 1]); // drawn on 8 rows, played on 7 (row 0 was empty)
    const carriers = [{ color: 0, cap: 3 }, { color: 1, cap: 3 }, { color: 2, cap: 3 }, { color: 3, cap: 3 }];
    return makeBoard(6, 7, cats, { n: 6, kind: 'normal', benchSize: 5, cur: 'cushion', colors: 4, order: [0, 1, 3, 4, 5, 6, 7, 2, 10, 8, 9, 11] }, carriers);
  },
  // L7 "warm-up" (R11 fix round 1, sol-r12-1 fun): a short consolidation board between the L6 and L8 lessons, so the
  // player gets a clean win. Three colours, nine cats. A blue and a pink sit on the last orange and a pink sits on another
  // orange: park them, the oranges fill their carrier and the parked blues and pinks hop in by themselves. The line peaks
  // at three cushions of five; a careless order can still fill the bench, and the rewind covers it
  7: () => {
    const cats = mk([
      [O, [[0, 6], [0, 5], [0, 4]]], // 0 orange, free
      [O, [[5, 6], [5, 5]]], // 1 orange, held by pink 8
      [O, [[2, 6], [2, 5]]], // 2 the last orange, held by blue 3 and pink 4
      [B, [[1, 3], [2, 3], [3, 3]]], // 3 blue, free
      [P, [[3, 1], [2, 1], [1, 1]]], // 4 pink, free
      [B, [[4, 5], [4, 4]]], // 5 blue, free
      [B, [[3, 6], [4, 6]]], // 6 blue, held by orange 1
      [P, [[1, 5], [1, 4]]], // 7 pink, held by blue 3
      [P, [[5, 1], [5, 0]]], // 8 pink, free (it sits on orange 1)
    ]);
    const carriers = [{ color: 0, cap: 3 }, { color: 1, cap: 3 }, { color: 2, cap: 3 }];
    return makeBoard(6, 7, cats, { n: 7, kind: 'normal', benchSize: 5, cur: 'warm', colors: 3, order: [0, 8, 1, 3, 4, 2, 5, 6, 7] }, carriers);
  },
  // L9 "the pair" (R12, sol-r12-3 fun): the pair's cost is the lesson, not a delayed loss. Blue goes first and the last
  // blue sits under a three-step staircase (orange, pink, orange): three cushions. Park the green mother + kitten early
  // and 2 + 3 still fits five seats, with one way through: dig only the staircase (the little green parked too is 6).
  // Leave the pair on the rug and there is room to spare. Row 6 stays empty for the pair's "2 seats" tag
  9: () => {
    const cats = mk([
      [P, [[0, 4], [1, 4]]], // 0 pink, held by orange 7
      [O, [[1, 1], [1, 0]]], // 1 orange, free: the first step
      [P, [[3, 1], [2, 1]]], // 2 pink, held by 1
      [O, [[3, 3], [3, 2]]], // 3 orange, held by 2
      [B, [[1, 3], [2, 3]]], // 4 the last blue, held by 3
      [B, [[5, 2], [5, 1]]], // 5 blue, free
      [B, [[4, 2], [4, 1]]], // 6 blue, free
      [O, [[2, 5], [2, 4]]], // 7 orange, held by the last blue
      [P, [[0, 5], [1, 5]]], // 8 pink, held by 7
      [G, [[3, 7], [2, 7], [1, 7]]], // 9 the green mother, free (the obvious park)
      [G, [[5, 7], [4, 7]]], // 10 her kitten
      [G, [[0, 3], [0, 2]]], // 11 the little green, free: parked with the pair it is one seat too many
    ]);
    cats[10].kittenOf = 9;
    const carriers = [{ color: 1, cap: 3 }, { color: 0, cap: 3 }, { color: 2, cap: 3 }, { color: 3, cap: 3 }];
    return makeBoard(6, 8, cats, { n: 9, kind: 'normal', benchSize: 5, cur: 'pair', colors: 4, order: [5, 6, 1, 2, 3, 4, 7, 0, 8, 9, 11] }, carriers);
  },
  // L10 "the big pair" (L9 until R12; a pre-R12 L9 link still opens it as L9, boardOf): the same seat rule, now tight.
  10: () => bigPair(10),
  // L11 "boards now": four stacks of sleeping cats; only the top cat of a stack can leave. The pinks go first and each
  // one sits under a different colour, so digging parks a few cats; a stack top that matches the front carrier never
  // needs a cushion. A lost bench here is meant to be undone: Take back nearly always leaves a cat that boards now
  // (curate-probe: "recoverable").
  11: () => {
    const v = (x, y, len) => Array.from({ length: len }, (_, i) => [x, y + len - 1 - i]); // a column cat facing up, head at y
    const cats = mk([
      [G, v(0, 0, 2)], // 0 stack 1 top
      [B, v(0, 2, 2)], // 1
      [O, v(0, 4, 3)], // 2
      [P, v(2, 0, 2)], // 3 stack 2: all pink, the cats that board now
      [P, v(2, 2, 2)], // 4
      [P, v(2, 4, 3)], // 5
      [B, v(3, 0, 2)], // 6 stack 3 top
      [O, v(3, 2, 2)], // 7
      [G, v(3, 4, 3)], // 8
      [G, v(5, 0, 2)], // 9 stack 4 top
      [O, v(5, 2, 2)], // 10
      [B, v(5, 4, 3)], // 11
    ]);
    const carriers = [{ color: 2, cap: 3 }, { color: 0, cap: 3 }, { color: 1, cap: 3 }, { color: 3, cap: 3 }];
    return makeBoard(6, 7, cats, { n: 11, kind: 'normal', benchSize: 5, cur: 'now', colors: 4, order: [3, 4, 5, 6, 7, 0, 1, 2, 9, 10, 11, 8] }, carriers);
  },
};

// R13 "highlight reel" (rev 7): the first session hooks instead of teaching. L1-L10 each show one new thing in 20-60 s
// with one line at most, and the session ends on a mini boss. L4, L8 (the dog) and L9 (the pair) keep their boards.
// Measured with scripts/curate-probe.mjs (random-play odds: scripts/check-core.mjs keeps L1-L8 at 25% or more).
const maskOf = (rows) => rows.join('').split('').map((c) => (c === '#' ? 1 : 0)); // '#' floor, '.' open air
const pair = (cats, kit, mom) => { cats[kit].kittenOf = mom; return cats; };
const car = (...cols) => cols.map((color) => ({ color, cap: 3 }));
const up = (x, y, len) => Array.from({ length: len }, (_, i) => [x, y + len - 1 - i]); // a column cat facing up, head at y
export const R13 = {
  // L1 "burst": nine oranges, all free, three carriers: every tap lands, quick taps bring the Purrfect popup
  1: () => {
    const cats = pair(mk([
      [O, [[0, 2], [0, 1]]], [O, [[1, 2], [1, 1]]], [O, [[2, 3], [2, 2], [2, 1]]], [O, [[3, 2], [3, 1]]], [O, [[4, 2], [4, 1]]],
      [O, [[2, 4], [1, 4], [0, 4]]], [O, [[4, 4], [3, 4]]], // 5 mother, 6 her kitten: two cats in one tap
      [O, [[1, 5], [0, 5]]], [O, [[2, 5], [3, 5], [4, 5]]],
    ]), 6, 5);
    return makeBoard(5, 6, cats, { n: 1, kind: 'normal', benchSize: 5, colors: 1, order: [0, 1, 2, 3, 4, 5, 7, 8] }, car(0, 0, 0));
  },
  // L2 "first hop": two blues lie on the oranges, so they park before the first carrier can fill; the blue carrier rolls
  // in and both hop in together (a forced x2). The last blue sleeps under an orange
  2: () => {
    const cats = mk([
      [B, [[1, 1], [0, 1]]], // 0 free
      [B, [[3, 1], [4, 1]]], // 1 free
      [O, up(0, 3, 3)], // 2 held by 0
      [O, up(2, 3, 3)], // 3 free
      [O, up(4, 3, 3)], // 4 held by 1
      [O, up(1, 2, 2)], // 5 held by 0
      [B, up(1, 4, 2)], // 6 the last blue, held by 5
      [O, up(3, 2, 2)], // 7 held by 1
      [O, up(3, 4, 2)], // 8 held by 7
    ]);
    return makeBoard(5, 6, cats, { n: 2, kind: 'normal', benchSize: 5, colors: 2, order: [3, 0, 2, 5, 1, 6, 4, 7, 8] }, car(0, 1, 0));
  },
  // L3 "heart": a small heart; the top cats slide out over the open air between the lobes. Orange mother + kitten first
  3: () => {
    const cats = pair(mk([
      [P, [[2, 0], [1, 0]]], // 0 free (slides over the gap)
      [B, [[4, 0], [5, 0]]], // 1 free
      [O, up(3, 1, 3)], // 2 orange mother, free
      [O, up(3, 4, 2)], // 3 her kitten
      [O, up(6, 1, 2)], // 4 free
      [B, up(1, 1, 3)], // 5 held by 0
      [P, up(2, 1, 4)], // 6 held by 0
      [B, up(5, 1, 3)], // 7 held by 1
      [P, up(4, 1, 4)], // 8 held by 1
    ]), 3, 2);
    const b = makeBoard(7, 6, cats, { n: 3, kind: 'normal', benchSize: 5, colors: 3, order: [2, 4, 1, 7, 0, 5, 6, 8] }, car(0, 1, 2));
    b.shape = { name: 'heart', mask: maskOf(['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']) };
    return b;
  },
  // L5 "x3": three stacks, a blue on top of each orange: the orange carrier fills only after every blue parked, then the
  // blue carrier rolls in and all three hop in at once (a forced x3, the slow-mo chain); pinks parked meanwhile follow
  5: () => {
    const cats = mk([
      [B, up(0, 0, 2)], [O, up(0, 2, 2)], [P, up(0, 4, 3)],
      [B, up(2, 0, 2)], [O, up(2, 2, 3)], [P, up(2, 5, 2)],
      [B, up(4, 0, 2)], [O, up(4, 2, 2)], [P, up(4, 4, 3)],
    ]);
    return makeBoard(5, 7, cats, { n: 5, kind: 'normal', benchSize: 5, colors: 3, order: [0, 1, 3, 4, 6, 7, 2, 5, 8] }, car(0, 1, 2));
  },
  // L6: the R11 warm-up board (L7 until R13): free the oranges, the bench empties by itself
  6: () => { const b = CURATED[7](); b.meta.n = 6; return b; },
  // L7 "quilt": the bottom three rows are a folded quilt that opens after three cats leave
  7: () => {
    const cats = mk([
      [O, up(0, 1, 3)], // 0 free
      [B, up(1, 0, 3)], // 1 free
      [O, [[3, 0], [4, 0]]], // 2 free
      [B, up(3, 1, 3)], // 3 held by 2
      [P, up(4, 1, 3)], // 4 held by 2
      [O, up(5, 1, 3)], // 5 free
      [P, [[0, 4], [0, 5], [0, 6]]], // 6..11 under the quilt
      [G, [[1, 4], [1, 5], [1, 6]]],
      [G, [[2, 4], [3, 4], [4, 4]]], // 8 held by 9
      [B, [[5, 4], [5, 5], [5, 6]]],
      [P, [[2, 5], [2, 6]]],
      [G, [[3, 5], [3, 6]]],
    ]);
    const b = makeBoard(6, 7, cats, { n: 7, kind: 'normal', benchSize: 5, colors: 4, order: [0, 2, 5, 1, 3, 9, 4, 6, 10, 7, 8, 11] }, car(0, 1, 2, 3));
    const cells = [];
    for (let y = 4; y < 7; y++) for (let x = 0; x < 6; x++) cells.push([x, y]);
    b.folds = [{ side: 'bottom', cells, need: 3, cats: [6, 7, 8, 9, 10, 11] }];
    return b;
  },
  // L10 "mini boss": a cat-head board, fifteen cats (HP 15); the face is free, the chin waits under it, the ears hold the
  // cheeks. The gold chest and the boss card: src/game/boss.js MINI
  10: () => {
    const cats = mk([
      [O, up(0, 0, 2)], // 0 left ear, free
      [B, up(6, 0, 2)], // 1 right ear, free
      [P, up(0, 2, 2)], // 2 held by 0
      [G, up(0, 4, 2)], // 3 held by 2
      [O, up(6, 2, 4)], // 4 held by 1
      [B, up(1, 1, 3)], // 5..9 the face: free
      [B, up(2, 2, 2)],
      [P, up(3, 2, 2)],
      [O, up(4, 2, 2)],
      [O, up(5, 1, 3)],
      [O, up(1, 4, 3)], // 10..14 the chin, each held by the cat above
      [P, up(2, 4, 3)],
      [G, up(3, 4, 3)],
      [G, up(4, 4, 3)],
      [O, up(5, 4, 3)],
    ]);
    const b = makeBoard(7, 7, cats, { n: 10, kind: 'boss', benchSize: 5, colors: 4, order: [0, 8, 9, 1, 5, 6, 2, 7, 11, 3, 12, 13, 4, 10, 14] }, car(0, 1, 2, 3, 0));
    b.shape = { name: 'cathead', mask: maskOf(['#.....#', '##...##', '#######', '#######', '#######', '#######', '.#####.']) };
    return b;
  },
};

// R14 retunes (rev 8), each from an R13 playtest note; a 2-7 link keeps the board it was made on
export const R14 = {
  // L9 "the pair", fair before the L10 mini boss (random play 9% -> 36%): the last blue now faces the little green (it
  // parks for the whole level to free it) and a pink faces out (a free cat to park by mistake). Parked early the pair
  // still wins; parked on top of three careless cushions it loses later. Same cats, carriers and card
  9: () => {
    const b = CURATED[9]();
    for (const id of [4, 8]) { const c = b.cats[id]; c.cells.reverse(); c.dir = dirOfCells(c.cells); }
    b.meta.order = [5, 6, 11, 4, 1, 2, 3, 7, 0, 8, 9];
    return b;
  },
  // L101 padlock lesson: the blue carrier now comes before the purple one, so the key's blocker (a blue) boards instead
  // of parking: the hint's line opens the lock with 3 seats taken, not 4 of 5. Same cats, same lock and key
  101: () => {
    const b = generate(101, 3);
    [b.carriers[2], b.carriers[3]] = [b.carriers[3], b.carriers[2]];
    b.meta.order = [9, 4, 8, 13, 10, 12, 2, 1, 14, 6, 11, 0];
    return b;
  },
};

// R21 difficulty retune (rev 9, qa/r21-difficulty.md): the levels the R20 audit flagged (L14-L19 cliff, spikes, teach levels,
// flat hard slots, bosses) are re-dealt from another seed family of the same generator (generate.js generateVariant: same
// params, mechanics and shape, only the layout / order / colour seeds differ), picked by scripts/probe-difficulty.mjs. Only
// these levels change; a token 2-8 link keeps the board it was made on (scripts/check-dare.mjs)
// R22 (still rev 9, qa/r21-difficulty.md): spikes L75/82/89/98 up, bosses L80/L100 down, hard slots L25/L67; links to these levels said 7 before, so they keep their boards
const R22 = {25:92,67:346,75:76,80:290,82:228,89:58,98:99,100:110};
const V21 = { 14: 88, 15: 14, 16: 666, 17: 14, 18: 5, 19: 11, 20: 3, 30: 240, 40: 46, 41: 19, 47: 55, 49: 3, 51: 88, 52: 483, 55: 7, 56: 81, 57: 2, 61: 6, 64: 4, 87: 97, 88: 9, ...R22 };
export const R21 = Object.fromEntries(Object.entries(V21).map(([n, v]) => [n, () => generateVariant(+n, 3, v)]));

// R25: hand-built set pieces, plus fixed deals selected offline using the whole decision tree.
// No extra search during play. See qa/difficulty-r25.md and scripts/check-campaign.mjs.
const V25 = {
  14: 14, 15: 319, 19: 150, 21: 147, 22: 283, 29: 86, 33: 30,
  42: 127, 46: 375, 56: 93, 61: 24, 62: 129, 66: 551, 69: 82,
  71: 125, 73: 112, 81: 13, 92: 141, 95: 113, 96: 48, 97: 296, 99: 655,
};
const V = 'siamese';
const down = (x, y, len) => up(x, y, len).reverse();
const right = (x, y, len) => Array.from({ length: len }, (_, i) => [x + i, y]);
const left = (x, y, len) => right(x, y, len).reverse();

export const R25 = {
  ...Object.fromEntries(Object.entries(V25).map(([n, v]) => [n, () => generateVariant(+n, 3, v)])),

  // The ears and nose each hold one pink. Their three blues MUST park, then hop in together.
  // Opening one cheek reveals an orange pair. Parking it before the blues hop in costs a needed seat.
  10: () => {
    const cats = mk([
      [B, up(0, 0, 2)], [B, up(6, 0, 2)],
      [P, up(0, 2, 4)], [P, up(6, 2, 2)],
      [O, up(1, 3, 2)], [O, up(5, 3, 2)],
      [O, left(1, 2, 2)], [B, up(3, 2, 2)], [O, right(4, 2, 2)],
      [O, up(1, 5, 2), 4], [G, up(2, 3, 4)], [P, up(3, 4, 3)],
      [G, up(4, 3, 4)], [O, up(5, 5, 2), 5], [G, down(6, 4, 2)],
    ]);
    const order = [0, 2, 1, 3, 7, 11, 6, 4, 10, 14, 8, 12, 5];
    const b = makeBoard(7, 7, cats, { n: 10, kind: 'boss', benchSize: 5, colors: 4, order }, car(2, 1, 0, 3, 0));
    b.shape = { name: 'cathead', mask: maskOf(['#.....#', '##...##', '#######', '#######', '#######', '#######', '.#####.']) };
    return b;
  },

  // Two yarn switches. A pink pair on the right boards directly. On the left the blue pair
  // clears the yarn just as well as green, but blue comes much sooner in the carrier queue.
  13: () => {
    const cats = mk([
      [B, up(2, 0, 3)], [B, up(3, 0, 3)],
      [O, up(1, 2, 3)], [O, up(4, 2, 3)],
      [G, up(0, 2, 3)], [P, up(5, 2, 3)],
      [B, up(2, 3, 3), 0], [O, up(3, 3, 3)],
      [G, up(0, 5, 3), 4], [P, up(5, 5, 3), 5],
      [G, left(1, 6, 4)], [P, right(1, 7, 4)],
    ]);
    const order = [5, 11, 3, 1, 7, 0, 2, 4, 10];
    const b = makeBoard(6, 8, cats, { n: 13, kind: 'normal', benchSize: 5, colors: 4, order, flavour: 'yarn' }, car(2, 0, 1, 3));
    b.objs = [{ kind: 'yarn', cells: [[1, 1]] }, { kind: 'yarn', cells: [[4, 1]] }];
    return b;
  },

  // A quiet heart after the first hard level. The pink caps free both purple columns.
  // Clearing each outer column then releases one long curved cat out of the heart's tip.
  16: () => {
    const cats = mk([
      [P, [[2, 0], [1, 0], [1, 1], [0, 1]]], [P, [[5, 0], [6, 0], [6, 1], [7, 1]]],
      [V, up(1, 2, 3)], [V, up(6, 2, 3)],
      [B, up(0, 2, 4)], [G, up(7, 2, 4)],
      [V, up(3, 1, 4)], [P, up(4, 1, 4)],
      [B, up(2, 1, 4)], [G, up(5, 1, 4)],
      [B, [[3, 8], [3, 7], [3, 6], [3, 5], [2, 5], [1, 5]]],
      [G, [[4, 8], [4, 7], [4, 6], [4, 5], [5, 5], [6, 5]]],
    ]);
    const order = [6, 0, 2, 1, 3, 7, 4, 8, 10, 5, 9, 11];
    const b = makeBoard(8, 9, cats, { n: 16, kind: 'normal', benchSize: 5, colors: 4, order }, car(4, 2, 1, 3));
    b.shape = { name: 'heart', mask: maskOf(['.##..##.', '########', '########', '########', '########', '########', '.######.', '..####..', '...##...']) };
    return b;
  },

  // Crossed rails. Purple and green pairs face out at opposite corners. The last member of
  // each family faces the OTHER side, behind a blue / pink rail that needs a seat.
  24: () => {
    const cats = mk([
      [G, up(0, 0, 3)], [G, up(0, 3, 2), 0], [V, down(6, 7, 3)], [V, down(6, 5, 2), 2],
      [P, up(6, 0, 5)], [B, down(0, 5, 5)],
      [O, left(1, 1, 5)], [O, right(1, 8, 4)],
      [G, right(1, 0, 5)], [V, left(1, 9, 5)],
      [O, [[1, 3], [2, 3], [3, 3], [3, 4], [4, 4], [5, 4]]],
      [B, left(1, 2, 4)], [P, right(2, 7, 3)],
      [B, up(2, 5, 2)], [P, [[3, 6], [4, 6], [4, 5]]],
    ]);
    const order = [2, 5, 9, 0, 11, 4, 8, 6, 10, 13, 12, 14, 7];
    return makeBoard(7, 10, cats, { n: 24, kind: 'normal', benchSize: 5, colors: 5, order, flavour: 'chain' }, car(4, 3, 1, 2, 0));
  },
};

// R27 set pieces (rev 11, qa/codex-r26-rescore.md priority 2; roles and proofs: scripts/check-campaign.mjs). Ten authored
// boards, one named idea each. The floor plans are mirror images on purpose: two cats look alike and only one of them is
// the right one to park, so "take the shortest wait" loses here. `cur` is the idea's line on the hint card (i18n-r11.js).
// floor: a row per string, '.' = open air (a void cell), D = a sleeping dog, a / b = a quilt flap. A path is colour,
// tail x / y (a = 10), steps to the nose, k = kitten of the cat before it (as in game/puzzles.js). queue: a colour, ':n' = n places.
function setPiece(n, cur, floor, queue, paths, order, { kind = 'normal', benchSize = 5, shape, folds = {} } = {}) {
  const at = (ch) => floor.flatMap((row, y) => [...row].flatMap((c, x) => (c === ch ? [[x, y]] : [])));
  const cats = paths.split(' ').map((p, id) => {
    const cells = [[+p[1], parseInt(p[2], 36)]];
    for (const s of p.slice(3).replace('k', '')) cells.push(cells.at(-1).map((v, i) => v + DIRS[s][i]));
    return makeCat(id, cells, BREEDS[p[0]], p.endsWith('k') ? id - 1 : null);
  });
  const carriers = queue.split(' ').map((q) => ({ color: +q[0], cap: +(q[2] || 3) }));
  const b = makeBoard(floor[0].length, floor.length, cats, { n, kind, benchSize, colors: new Set(carriers.map((c) => c.color)).size, order, cur, dailyScore: 20 }, carriers); // dailyScore: econ.dailyPick, a little over a generated board's usual 19 (its measures miss what makes these hard)
  const dogs = at('D'); // two dogs, side by side: each is one column
  for (const x of new Set(dogs.map((c) => c[0]))) b.objs.push({ kind: 'dog', cells: dogs.filter((c) => c[0] === x) });
  if (shape) b.shape = { name: shape, mask: floor.join('').split('').map((c) => (c === '.' ? 0 : 1)) };
  const flaps = Object.entries(folds).map(([ch, need]) => {
    const cells = at(ch);
    const has = (c) => cells.some(([x, y]) => x === c[0] && y === c[1]);
    return { side: 'bottom', cells, need, cats: cats.filter((c) => c.cells.every(has)).map((c) => c.id) };
  });
  if (flaps.length) b.folds = flaps;
  return b;
}
const rows = (n, w) => Array(n).fill('#'.repeat(w));
export const R27 = {
  // Mirror: two blue hooks at the top, the same pose left and right. Only the right one lies on the last orange
  14: () => setPiece(14, 'mirror', rows(8, 7), '0 2 1 3 1',
    '130DD 233DDD 057LLLL 215LDD 355RDD 024DDL 144DDR 110DDDDL 150DDDDR 122D 120Dk 342D 340Dk 200DDD 060DDD',
    [3, 2, 5, 1, 8, 4, 14, 0, 7, 13, 6, 11, 9]),
  // Half a ride: a mother takes the last pink place and leaves her kitten on a cushion until pink comes back
  18: () => setPiece(18, 'half', rows(9, 7), '2 0 4 2 1',
    '040LL 231DDD 235DDD 105UUUUU 165UUUUU 114UUUU 454UUUU 425DD 421DDDk 244DDD 241DDk 228LUUU 048RUUU 208UU 068UU',
    [2, 1, 6, 12, 3, 13, 4, 14, 5, 0, 11, 7, 9]),
  // Duke Fluffington's crown: his rule (a parked family takes 2 of 5 cushions) is on every winning line
  20: () => setPiece(20, 'crown', ['#...#...#', '##.###.##', ...rows(6, 9), '.#######.'], '0 2 3 1 4 2 4 3',
    '441U 132RR 244U 246Uk 457LL 300DD 380DD 014UUU 172U 174Uk 225UUU 227Uk 265UUU 267Uk 435D 433Dk 355D 353Dk 403DD 383DD 438LLU 058RRU 315DLD 075DRD',
    [7, 23, 19, 6, 8, 21, 10, 12, 22, 1, 0, 18, 20, 2, 4, 14, 16, 5], { kind: 'boss', shape: 'crown' }),
  // Hourglass: green rides last but lies on everything. All three greens park, then hop in as one
  23: () => setPiece(23, 'wait', [...rows(3, 7), '.#####.', '..###..', '..###..', '.#####.', ...rows(3, 7)], '1 2 1 0 3',
    '233UUU 037UUU 158LLLL 329LLU 249RRU 325DDLL 145DDRR 023D 020DDk 143D 140DDk 110DDD 250DDD 302UU 162UU',
    [6, 14, 0, 5, 13, 3, 2, 4, 12, 9, 11, 7, 1], { shape: 'hourglass' }),
  // Two dogs, two ways round: the green and the blue family sit in mirrored seats, one beside each dog. Every winning
  // line wakes the left dog while the right one sleeps on
  26: () => setPiece(26, 'dogs', [...rows(4, 7), '#D###D#', '#D###D#', ...rows(3, 7)], '4 1 3 2 4',
    '431U 233U 237UUU 408RUULU 268LUURU 428UUUU 448UUUU 301U 304UUk 161U 164UUk 422UUL 142UUR 423LUU 343RUU',
    [0, 1, 2, 7, 3, 11, 9, 12, 14, 4, 6, 13, 5]),
  // Cloud: the cat with the longest wait of all lies on a whole green family
  28: () => setPiece(28, 'late', ['..#####..', '.#######.', ...rows(3, 9), '.#######.', '.##...##.'], '3 0 1 2 4',
    '230RR 231RR 042D 044D 420DDD 160DDD 435UUU 155UUU 314D 311DDk 171DDDD 424DDL 064DDR 302DD 282DD',
    [13, 3, 2, 12, 11, 8, 5, 10, 0, 1, 7, 14, 4, 6], { shape: 'cloud' }),
  // Double page: a mother + kitten is two cats out, so one tap opens a quilt (every winning line does it)
  30: () => setPiece(30, 'quilt', [...rows(5, 7), ...Array(4).fill('aaa#bbb')], '0 2 3 4 0',
    '030D 452LLLL 023RR 234RR 214Rk 035DD 310LDDDD 050RDDDD 011RU 251LU 307D 325LLDk 045RRDDD 416RDDL 456LDDR',
    [5, 8, 9, 10, 12, 6, 7, 3, 1, 13, 14, 2, 0], { folds: { a: 3, b: 5 } }),
  // Small delivery: carriers with one or two places; every winning line sends two of them off with one tap
  35: () => setPiece(35, 'small', ['...##...', '..####..', '.######.', ...rows(5, 8), '###..###'], '3:1 1:2 3 2:1 1:2 5 2',
    '534UUUU 344UUUU 124UUU 352U 354Uk 214UU 217UUk 164UU 167UUk 507UUUU 277UUUU 108RRUU 278LLUU 337UUL 547UUR',
    [1, 7, 3, 10, 9, 5, 13, 2, 11, 0, 14, 12], { shape: 'house' }),
  // Mushroom: every winning line holds two full x3 hops
  38: () => setPiece(38, 'twice', ['..####..', '.######.', ...rows(3, 8), ...Array(4).fill('..####..')], '0 1 5 2 1',
    '112LDD 162RDD 024UUUL 152UR 154Uk 214U 064U 132UUL 042UUR 533DD 543DD 238UULU 148UURU 528U 258U',
    [2, 8, 0, 1, 3, 6, 7, 11, 9, 13, 12, 10, 5, 14], { shape: 'mushroom' }),
  // Finale, Captain Whiskerbeard's ship: four cushions, a family that must park AND a full x3 hop
  40: () => setPiece(40, 'ship', ['...###...', '..#####..', '..#####..', ...Array(3).fill('.#######.'), '...###...', ...rows(3, 9), '.#######.'], '1 5 0 5 4 0 3 2',
    '050LL 141LL 161Lk 332RR 445D 443Dk 057LL 548RR 528Rk 529RRRR 034ULU 036Uk 254URU 256Uk 33aLLUU 55aRRUU 415UU 275UU 025U 365U 127LL 567RR 508D 088D',
    [1, 20, 21, 22, 0, 6, 17, 15, 23, 7, 9, 4, 16, 10, 18, 14, 12, 3, 19], { kind: 'boss', benchSize: 4, shape: 'ship' }),
};

// Laid out by hand (tutorials, lessons, set pieces): the seat count is part of the puzzle, so main.js startLevel adds no
// automatic bench seat. The re-dealt levels (R21, V25, L101's reordered carriers) are ordinary generated boards
export const isAuthored = (n) => n <= 4 || !!(CURATED[n] || R13[n] || R27[n] || (R25[n] && !V25[n]));

// the board a level plays: a curated one from the revision it arrived in on, else the generated one on the link's schedule
export function boardOf(n, rev = BOARD_REV) {
  if (rev >= 11 && R27[n]) return R27[n]();
  if (rev >= 10 && R25[n]) return R25[n]();
  if (rev >= 9 && R21[n]) return R21[n]();
  if (rev >= 8 && R14[n]) return R14[n]();
  if (rev >= 7 && R13[n]) return R13[n]();
  if (n === 9 && rev >= 3 && rev < SINCE[9]) return bigPair(9); // a rev 3-5 L9 link: the old L9 (L10's board since R12)
  const f = CURATED[n] && rev >= SINCE[n] && CURATED[n];
  return f ? f() : generate(n, rev >= 7 ? 3 : rev >= 5 ? 2 : 1);
}
