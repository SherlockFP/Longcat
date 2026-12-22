// Giant Cat levels: a bonus board after every 20th level's boss. One cat, asleep, fills about half of the board. Its head
// end is an ordinary cat (the last one out, alone in its carrier); its tail lies on the board as colour gates (rules:
// core/mech3.js), so solver, undo and search need nothing new. Each carrier that drives off makes it pull in the next
// piece of tail and frees the lanes under it. Its nose points at its own last piece of tail, so it always leaves last.
// scripts/check-giant.mjs proves every board. path: tail x y, then the steps to the nose; cut: tail cells per carrier.
import { makeCat, makeBoard, DIRS, BREEDS } from '../core/board.js';

export const EVERY = 20;
const gc = (id, size, seats, path, cut, cats, colors, color) => ({ id, size, seats, path, cut, cats, colors, color });
// colors: the carriers in order (BREEDS indices); cats: "<which carrier><tail x><tail y><steps>"
export const GIANTS = [
  gc('dumpling', [7, 8], 4, '35DDRRRUULLUUULLLLUURRD', [5, 6, 5], '116RDL 163UU 251D 025L 223L 031URR 124LL 205D 053DR', [1, 6, 2], 0),
  gc('noodle', [7, 8], 4, '35DRRRDLLLLUUUUUUULLDDR', [5, 6, 5], '005RDL 065LLU 104RUL 150R 017L 233U 252RDD 241U 143U', [0, 3, 2], 4),
  gc('scarf', [8, 9], 4, '25DDDLLUUUURRRRRRRDDDDLLUUURD', [6, 5, 6, 5], '135RDD 060R 042LUR 215DD 063RU 136D 321D 202UUR 262U 120RRR 323RR 312D', [5, 0, 2, 4], 1),
  gc('river', [7, 8], 3, '11RRRRULLLLLDDDDDRRUUUL', [5, 6, 5], '056D 161U 232RRR 145DD 236U 064U 034RRD 106RRD 267UU', [4, 3, 0], 2),
  gc('ladder', [7, 9], 3, '51URDDDDDLLLLLLDDDRRRRUULL', [6, 7, 6], '103RR 114L 031LU 032DRU 141UL 056R 267DLU 234L 210DDL', [6, 1, 7], 3),
  gc('train', [7, 9], 3, '56UUUUUURDDDDDDDDLLLLLLUUR', [6, 7, 6], '143UU 132LL 211UR 204R 057LLU 003UUU 115L 025UUL 231U', [2, 5, 0], 7),
  gc('moon', [8, 9], 3, '55RRDDDLLLLLLLUUURUUUURRDDDLU', [6, 5, 6, 5], '143UU 250D 264R 073U 063UU 301D 044R 335D 266D 171U 120LL 327RR', [0, 1, 3, 2], 6),
  gc('comet', [8, 9], 3, '08RRRUUUULLUURRRRRRDLDDDDDRUU', [6, 5, 6, 5], '202UU 047D 356LU 257D 354LUL 011URR 161LU 305DD 271U 021RR 116D 115RDD', [7, 6, 4, 3], 5),
  gc('dragon', [8, 10], 3, '77LLLUUUURRRUUULDDLLLLLLURRURRRDL', [7, 6, 7, 6], '026LL 239RRR 038ULL 108RR 376UU 224LL 058RRD 164L 334UL 229L 365DL 136UL', [3, 2, 1, 6], 0),
  gc('equator', [8, 10], 3, '55DDDDRRUUUUUUUUULLLLLLLDDDRRRULL', [7, 6, 7, 6], '311RR 162LDD 008D 205RUL 365UU 319UUR 261LLD 046LL 047DD 206D 128D 137DD', [1, 0, 5, 2], 4),
];

const walk = (x, y, steps) => [...steps].reduce((c, s) => [...c, [c.at(-1)[0] + DIRS[s][0], c.at(-1)[1] + DIRS[s][1]]], [[x, y]]);
export function giantBoard(g) {
  const cats = g.cats.split(' ').map((p, i) => makeCat(i, walk(+p[1], +p[2], p.slice(3)), BREEDS[g.colors[+p[0]]]));
  const all = walk(+g.path[0], +g.path[1], g.path.slice(2));
  const n = g.cut.reduce((a, b) => a + b);
  const big = makeCat(cats.length, all.slice(n), BREEDS[g.color]);
  big.tail = all.slice(0, n); // tail tip first; drawn as one body with the cells (game.js)
  cats.push(big);
  const b = makeBoard(...g.size, cats, { kind: 'normal', benchSize: g.seats, colors: g.colors.length, giant: g.id }, [...g.colors.map((color) => ({ color, cap: 3 })), { color: g.color, cap: 1 }]);
  let k = 0;
  g.cut.forEach((c, i) => { for (let j = 0; j < c; j++) b.objs.push({ kind: 'gate', cells: [big.tail[k++]], color: g.colors[i], giant: big.id }); });
  return b;
}
export const lengthOf = (g) => g.path.length - 1; // cells, nose to tail tip

// the k-th giant lies down once level 20(k+1) is cleared
export const giantOpen = (d, g) => d.level > EVERY * (GIANTS.indexOf(g) + 1);
export const giantDone = (d, g) => d.cafeLife?.giants?.[g.id] === 1;
export const nextGiant = (d) => GIANTS.find((g) => giantOpen(d, g) && !giantDone(d, g));
export const GIANT_REWARD = { coins: 150, stars: 2 };
// the first clear pays, once -> true
export function finishGiant(d, g) {
  if (giantDone(d, g)) return false;
  if (!d.cafeLife || typeof d.cafeLife !== 'object') d.cafeLife = {};
  const book = d.cafeLife.giants;
  if (!book || typeof book !== 'object' || Array.isArray(book)) d.cafeLife.giants = {};
  d.cafeLife.giants[g.id] = 1;
  d.coins += GIANT_REWARD.coins;
  d.cafe.stars += GIANT_REWARD.stars;
  return true;
}
