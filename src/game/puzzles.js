// Shopkeeper's Puzzles: each Cat Street keeper owns a chapter of three hand-made boards that teach one twist (the
// last board mixes it with something older). Fixed layouts, like the café album (memories.js): a change to the
// campaign generator never redeals one. A path is colour, tail x/y, steps toward the nose, then lower-case marks:
// f frozen, t twin (consecutive t cats pair up), s spring, w swivel bed, y key, l padlock, k kitten of the cat before
// it. A queue token is a carrier colour, ':cap' for a carrier with fewer places. objs: g<x><y><colour> a gate,
// d<x><y><x><y> a sleeping dog, y<x><y> a ball of yarn.
// folds: [x0, y0, x1, y1, need] a flap over that box that opens once `need` cats have left.
// scripts/check-puzzles.mjs proves every board with its real bench and that its twist is on every gold line (and on
// every winning line unless the board is loose).
import { makeCat, makeBoard, DIRS, BREEDS } from '../core/board.js';
import { keepers } from './street.js';

// gold = the fewest seats a clear can use (check-puzzles proves no clear uses fewer). loose: a clear on the real bench
// can skip the twist (only gold clears are sure to show it; check-puzzles proves which), so the story's payoff waits for gold
function pz(id, shop, twist, seats, gold, queue, size, paths, extra = {}) {
  return { id, shop, twist, seats, gold, queue, size, paths, objs: extra.objs || '', folds: extra.folds || [], loose: !!extra.loose };
}

export const PUZZLES = [
  // ---- Crumb's Bakery: the double thaw (twins touching two frozen cats free both at once) ----
  pz('thaw1', 'bakery', 'thaw2', 3, 2, '0 1', [5, 4], '122ULt 132URt 020Rf 033Lf 002D 110L'),
  // R27: board 2 is the bridge (random play wins ~45%, was 8%): 9 cats, the twins stand beside both frozen cats
  pz('thaw2', 'bakery', 'thaw2', 4, 3, '1 0 2', [6, 5], '013Rt 034UUt 043R 103D 124Lf 120RR 242R 200D 212Rf'),
  pz('thaw3', 'bakery', 'thaw2', 5, 4, '0 1 2 3', [6, 6],
    '123ULt 133URt 021Rf 034Lf 245R 225Rk 011LU 143R 203U 314U 320RR 354L', { objs: 'd0405', loose: 1 }),
  // ---- Page's Library: the double page (a mother + kitten is two readers leaving: two flaps open on one tap) ----
  pz('page1', 'library', 'page2', 3, 2, '0 1 2', [6, 6], '015U 035U 055U 141R 121Rk 103U 223U 243U 201U',
    { folds: [[0, 4, 2, 5, 1], [3, 4, 5, 5, 2]], loose: 1 }),
  pz('page2', 'library', 'page2', 5, 4, '0 1 2 3', [6, 6], '001U 155U 233R 213Rk 040L 015LU 132U 153U 225U 312R 303U 341D',
    { folds: [[0, 0, 2, 1, 2], [3, 4, 5, 5, 3]] }),
  pz('page3', 'library', 'page2', 5, 4, '0 1 2 3', [6, 6], '005U 041R 233R 213Rk 122Uf 001UR 112U 145U 203U 325U 335U 320R',
    { folds: [[0, 4, 1, 5, 1], [4, 0, 5, 1, 2]] }),
  // ---- Petal's Flower Shop: the family hurdle (a spring cat hops a whole mother + kitten as ONE thing) ----
  pz('hop1', 'florist', 'hurdle', 3, 2, '0 1 2', [6, 6], '025Us 222R 202Rk 220R 000R 003D 133R 153D 105R'),
  pz('hop2', 'florist', 'hurdle', 3, 2, '0 1 2', [6, 6], '025Us 145Us 242R 222Rk 030L 041LL 143L 110D 213LU'),
  pz('hop3', 'florist', 'hurdle', 4, 3, '0 1 2 3', [6, 6], '025Us 222R 202Rk 133Lf 014UL 043UU 105R 152U 200RD 354D 340R 345U',
    { objs: 'd2030' }),
  // ---- Earl's Tea House: the split ticket (one place left: the mother takes it, her kitten waits for the next) ----
  pz('tea1', 'tea', 'split', 3, 2, '0:1 1 0:2', [5, 5], '032U 034Uk 014R 130RD 120D 100R'),
  pz('tea2', 'tea', 'split', 3, 2, '0:1 1 0:2 2', [6, 6], '032U 034Uk 003R 154D 102R 120R 204RD 200R 240R'),
  pz('tea3', 'tea', 'split', 4, 3, '0:1 1:1 0:2 1:2 2', [6, 6], '032U 034Uk 112Ut 122Ut 025L 154UL 205UR 245U 230R'),
  // ---- Bobbin's Toy Shop: the domino (park every blue, and the last orange opens two gates in one chain) ----
  pz('toy1', 'toy', 'domino', 4, 3, '0 1 3', [6, 6], '005U 025U 045U 103U 123U 143U 315U 335U 355U', { objs: 'g520 g511' }),
  pz('toy2', 'toy', 'domino', 4, 3, '0 1 3 2', [6, 6], '355U 103U 005U 032U 020R 141UR 101UR 323UU 343U 233D 245U 225R',
    { objs: 'g520 g511' }),
  pz('toy3', 'toy', 'domino', 4, 3, '0 1 3 2', [6, 6], '355U 123U 125Uk 050L 041DL 021U 131U 301R 345LU 244U 204RU 205R',
    { objs: 'g520 g511' }),
  // ---- Forte's Music Shop: the duet (a twin pair is one tap: both lanes clear, both board together) ----
  pz('duet1', 'music', 'duet', 3, 2, '0 1 2', [5, 5], '040Dt 021Rt 004UU 134L 142D 120L 232DL 211L 214UU'),
  pz('duet2', 'music', 'duet', 4, 3, '0 1 2', [6, 5], '032Lt 030DLt 051DD 142DD 111D 124UR 220L 200DD 213DL'),
  pz('duet3', 'music', 'duet', 4, 3, '0 1 3 2', [6, 6], '032LUt 012ULt 050LLf 114D 120LL 153DD 244UU 245L 241RD 333L 313LUf 334LD'),
  // ---- Gill's Fish Market: the roll (a cat running past a ball of twine rolls it off the pier) ----
  pz('dock1', 'fish', 'knock', 3, 2, '0 2 1', [5, 5], '024L 030R 012L 103D 133DR 100R 232U 220DL 241DD', { objs: 'y01' }),
  pz('dock2', 'fish', 'knock', 4, 3, '2 1 0', [6, 5], '041UR 001DR 011U 113DL 124R 152D 230L 222UR 232RD', { objs: 'y44 y51' }),
  pz('dock3', 'fish', 'knock', 4, 3, '3 2 1 0', [6, 6], '021D 055U 001U 104DR 144D 114R 231U 234D 211UR 313U 343R 303U', { objs: 'y25 y33 d5242' }),
  // ---- Stamp's Post Office: the master key (the gold-collar cat leaves and every padlock pops at once) ----
  pz('mail1', 'post', 'unlock', 3, 2, '1 2 0', [5, 5], '003R 014Ll 033Dy 141L 120RR 132LLl 244UU 201RU 223D'),
  pz('mail2', 'post', 'unlock', 4, 3, '2 0 1', [6, 5], '043L 022RU 042RUl 114LU 112Ll 110DL 230RRy 234R 224UL'),
  pz('mail3', 'post', 'unlock', 3, 2, '0 3 1 2', [6, 6], '011U 013Uk 045LL 141R 155Ul 152DLl 205RUl 220DD 233DL 332U 303D 302Uy'),
  // ---- Purl's Yarn Shop: the swivel chair (a bed that turns each time a neighbour leaves and opens a new way out) ----
  pz('knit1', 'yarn', 'swivel', 3, 2, '0 1 2', [5, 5], '011D 023U 002DRw 141L 134LL 120LL 242LD 244U 240L'),
  pz('knit2', 'yarn', 'swivel', 4, 3, '0 1 2', [6, 5], '052U 044U 014RU 112DL 130Lw 134UUw 221LU 200DD 231RU'),
  pz('knit3', 'yarn', 'swivel', 4, 3, '3 2 1 0', [6, 6], '035L 053D 040L 144LU 111D 122R 250DD 213L 224Us 304Rw 341DDw 345R'),
];

export const CHAPTERS = [...new Set(PUZZLES.map((p) => p.shop))];

export function puzzleBoard(p) {
  const [w, h] = p.size;
  const cats = [];
  let twin = -1;
  for (const path of p.paths.split(' ')) {
    const id = cats.length;
    let x = +path[1], y = +path[2];
    const cells = [[x, y]];
    const steps = path.slice(3).match(/[URDL]*/)[0];
    const marks = path.slice(3 + steps.length);
    for (const s of steps) {
      const [dx, dy] = DIRS[s];
      cells.push([x += dx, y += dy]);
    }
    const cat = makeCat(id, cells, BREEDS[path[0]], marks.includes('k') ? id - 1 : undefined);
    if (marks.includes('f')) cat.mech = 'frozen';
    if (marks.includes('s')) cat.mech = 'spring';
    if (marks.includes('w')) cat.mech = 'swivel';
    if (marks.includes('y')) cat.mech = 'key';
    if (marks.includes('l')) cat.mech = 'lock';
    if (marks.includes('t')) {
      cat.mech = 'twin';
      if (twin < 0) twin = id;
      else { cat.twin = twin; cats[twin].twin = id; twin = -1; }
    }
    cats.push(cat);
  }
  const carriers = p.queue.split(' ').map((q) => ({ color: +q[0], cap: q[1] === ':' ? +q[2] : 3 }));
  const b = makeBoard(w, h, cats, { kind: 'normal', benchSize: p.seats, colors: new Set(carriers.map((c) => c.color)).size, puzzle: p.id }, carriers);
  for (const o of p.objs.split(' ').filter(Boolean)) {
    if (o[0] === 'y') b.objs.push({ kind: 'yarn', cells: [[+o[1], +o[2]]] });
    else if (o[0] === 'g') b.objs.push({ kind: 'gate', cells: [[+o[1], +o[2]]], color: +o[3] });
    else b.objs.push({ kind: 'dog', cells: [[+o[1], +o[2]], [+o[3], +o[4]]] });
  }
  if (p.folds.length) {
    b.folds = p.folds.map(([x0, y0, x1, y1, need]) => {
      const cells = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push([x, y]);
      const inside = (c) => c.cells.every(([cx, cy]) => cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1);
      return { side: y1 === h - 1 ? 'bottom' : y0 === 0 ? 'top' : x0 === 0 ? 'left' : 'right', cells, need, cats: cats.filter(inside).map((c) => c.id) };
    });
  }
  return b;
}

export const chapterOf = (p) => PUZZLES.filter((q) => q.shop === p.shop);
// a chapter opens when its keeper has moved in (the shop's first house is finished)
export const puzzleOpen = (d, p) => keepers(d).includes(p.shop);
export function puzzleStamp(d, p) {
  const n = d.cafeLife?.puzzles?.[p.id];
  return n === 2 ? 2 : n === 1 ? 1 : 0;
}
export const puzzlesSolved = (d) => PUZZLES.filter((p) => puzzleStamp(d, p)).length;
export const PUZZLE_REWARD = { coins: 60, stars: 1 };

// First clear: coins and a café star, once. Gold (the goal met) upgrades the stamp; a replay never pays again.
export function finishPuzzle(d, p, peak) {
  const previous = puzzleStamp(d, p);
  const gold = peak <= p.gold;
  if (!d.cafeLife || typeof d.cafeLife !== 'object') d.cafeLife = {};
  const book = d.cafeLife.puzzles;
  if (!book || typeof book !== 'object' || Array.isArray(book)) d.cafeLife.puzzles = {};
  d.cafeLife.puzzles[p.id] = Math.max(previous, gold ? 2 : 1);
  if (!previous) {
    d.coins += PUZZLE_REWARD.coins;
    d.cafe.stars += PUZZLE_REWARD.stars;
  }
  return { first: !previous, gold, peak };
}
