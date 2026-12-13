// The café album has its own fixed layouts. Every path is colour, tail x/y, then
// steps toward the nose. A change to the campaign generator never redeals a card.
import { makeCat, makeBoard, DIRS, BREEDS } from '../core/board.js';
import { addHearts } from './live.js';

function memory(id, pair, seats, queue, kind, n, mask, paths) {
  return { id, cast: pair.split(' '), seats, queue, goal: { kind, n }, mask, paths };
}

export const MEMORIES = [
  memory('cup', 'mochi', 3, '01', 'seats', 2,
    '#####../#######/#####.#/#######/.###.../#######',
    '115UUUU 035LUUU 110LDDD 142UUL 033UULU 043RRUU'),
  memory('cookie', 'mochi biscuit', 4, '203', 'chain', 2,
    '.####./######/##..##/##..##/######/.####.',
    '211DD 004RRDL 230R 344UURU 353D 210RD 301D 031R 045LU'),
  memory('moon', 'luna', 3, '142', 'seats', 1,
    '..####./.####../####.../###..../####.../.####../..####.',
    '434LL 222ULD 102DD 432U 435D 215RD 156LU 113R 220RR'),
  memory('bow', 'luna pudding', 4, '230', 'chain', 3,
    '##...##/###.###/#######/#######/###.###/##...##',
    '254LUUU 064DL 311LDDD 310L 314D 012DRU 062DLU 250RDL 232D'),
  memory('book', 'luna noodle', 4, '1034', 'seats', 2,
    '.##.##./#######/#######/#######/#######/.##.##.',
    '453L 424R 113RRUU 063UULL 303U 011DRU 025LU 342R 154R 144DR 310R 440R'),
  memory('fish', 'noodle pepper', 4, '2103', 'chain', 3,
    '..###...#/.#####.##/#########/#########/.#####.##/..###...#',
    '252RRU 032UU 324UUUL 212LD 053R 354LLD 183UUU 033RU 113D 185U 240DR 374U'),
  memory('house', 'mochi noodle', 4, '3201', 'seats', 2,
    '...#.../..###../.#####./#######/#######/###.###/###.###',
    '043RUL 166UU 114L 341L 326LU 223DD 033U 322U 203RU 046UUR 155D 206U'),
  memory('flower', 'pepper clover', 4, '4210', 'chain', 3,
    '..###../..###../#######/#######/#######/..###../..###..',
    '464LLL 143U 062D 145DLL 252D 231LDD 403RUL 214L 032D 030L 141U 424DR'),
  memory('butterfly', 'biscuit clover', 5, '23104', 'seats', 2,
    '##.....##/####.####/#########/.#######./#########/.###.###./..##.##..',
    '282UU 252DD 470DDD 144UL 310DDD 065U 121RDL 414L 463UUL 035U 125UU 284LD 002UU 336L 366L'),
  memory('boat', 'pepper captain', 4, '1032', 'chain', 4,
    '....#..../...##..../..###.##./.####.##./#########/.#######./..#####..',
    '343LLL 234R 362RDDD 146L 022RR 224D 264U 065D 104RD 356UU 145L 031RU'),
  memory('star', 'luna captain', 5, '42103', 'seats', 3,
    '....#..../...###.../...###.../#########/.#######./..#####../.#######./.##...##.',
    '473R 246U 054DR 423L 133DDL 444URR 156RD 141U 326R 342RU 277U 227L 064R 031D 314R'),
  memory('heart', 'mochi captain', 5, '21304', 'chain', 4,
    '.###.###./#########/#########/#########/.#######./..#####../...###.../....#....',
    '162U 047UU 472UU 421DDDD 202URU 236UURR 283UU 374ULDD 142R 020RDD 413L 141R 333RR 050R 356U'),
];

export function memoryBoard(m) {
  const rows = m.mask.split('/');
  const cats = m.paths.split(' ').map((path, id) => {
    let x = +path[1], y = +path[2];
    const cells = [[x, y]];
    for (const step of path.slice(3)) {
      const [dx, dy] = DIRS[step];
      cells.push([x += dx, y += dy]);
    }
    return makeCat(id, cells, BREEDS[path[0]]);
  });
  const carriers = [...m.queue].map(color => ({ color: +color, cap: 3 }));
  const b = makeBoard(rows[0].length, rows.length, cats,
    { kind: 'normal', benchSize: m.seats, colors: carriers.length, memory: m.id }, carriers);
  b.shape = { name: m.id, mask: [...rows.join('')].map(c => +(c === '#')) };
  return b;
}

export const unlocked = (m, residents) => m.cast.every(id => residents.includes(id));
export function stamp(d, m) {
  const n = d.cafeLife?.memories?.[m.id];
  return n === 2 ? 2 : n === 1 ? 1 : 0;
}
export const collected = d => MEMORIES.filter(m => stamp(d, m)).length;

// One affection heart per featured resident on the first clear. A replay
// can upgrade the card to gold but cannot farm hearts or campaign rewards.
export function finishMemory(d, m, peak, chain) {
  const previous = stamp(d, m);
  const gold = m.goal.kind === 'chain' ? chain >= m.goal.n : peak <= m.goal.n;
  const book = d.cafeLife.memories;
  if (!book || typeof book !== 'object' || Array.isArray(book)) d.cafeLife.memories = {};
  d.cafeLife.memories[m.id] = Math.max(previous, gold ? 2 : 1);
  if (!previous) for (const id of m.cast) addHearts(d, id, 1);
  return { first: !previous, gold, peak, chain };
}
