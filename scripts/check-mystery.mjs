import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CAST, CASES, CLUES, PAY, fits, remaining, traitsOf, caseIndex, roll, caseOf, clues, missed, dailyClue, winClue, canAccuse, needClues, accuse } from '../src/game/mystery.js';
import { SHOPS, SHOPS_NEW } from '../data/street.js';

// ---- the deduction, every case ----
assert.equal(CASES.length, 10);
assert.equal(new Set(CASES.map((c) => c.id)).size, 10);
const shops = new Set([...SHOPS, ...SHOPS_NEW].map((s) => s.id));
const both = (o, max, where) => {
  for (const l of ['en', 'tr']) {
    assert(typeof o?.[l] === 'string' && o[l].trim(), `${where}: missing ${l}`);
    assert(o[l].length <= max, `${where}: ${l} is ${o[l].length} > ${max}`);
  }
};
for (const [id, c] of Object.entries(CAST)) assert(existsSync(new URL(`../public/assets/${c.art}.webp`, import.meta.url)), id + ' portrait');
for (const c of CASES) {
  assert(shops.has(c.shop) && CAST[c.victim] && existsSync(new URL(`../public/assets/${c.bg}.webp`, import.meta.url)), c.id);
  both(c.title, 30, c.id + ' title');
  both(c.q, 52, c.id + ' q');
  both(c.end, 130, c.id + ' end');
  const who = c.suspects.map((s) => s.who);
  assert.equal(new Set(who).size, 4, c.id);
  assert(who.includes(c.culprit) && !who.includes(c.victim), c.id);
  for (const s of c.suspects) both(s.says, 52, `${c.id} ${s.who}`);
  assert.equal(c.clues.length, CLUES, c.id);
  for (const k of c.clues) {
    both(k, 56, c.id + ' clue');
    assert(!!k.has !== !!k.no, c.id + ' one predicate per clue');
    assert(c.suspects.some((s) => traitsOf(s).has(k.has || k.no)), `${c.id}: nobody shows "${k.has || k.no}"`);
    assert(c.suspects.some((s) => !fits(k, s)), `${c.id}: clue rules nobody out: ${k.en}`);
    assert(c.suspects.some((s) => s.who === c.culprit && fits(k, s)), `${c.id}: clue clears the culprit: ${k.en}`);
    for (const x of who) assert(!`${k.en} ${k.tr}`.includes(CAST[x].name), `${c.id}: a clue names ${x}`);
  }
  assert(remaining(c, 2).length >= 2, c.id + ' solved too early');
  assert(remaining(c, 3).length <= 2, c.id + ' 3 clues');
  assert.deepEqual(remaining(c, CLUES), [c.culprit], c.id + ' 5 clues');
  console.log(c.id.padEnd(9), [1, 2, 3, 4, 5].map((n) => remaining(c, n).length).join(' '), '->', c.culprit);
}

// ---- weeks, clues, rewards ----
const monday = 7 * 3000 - 3; // weekOf(monday) === 3000
const save = () => ({ coins: 0 });
const wrong = (c) => c.suspects.find((s) => s.who !== c.culprit).who;

let d = save(); // one Daily a day, five days; accuse from the 3rd clue
for (let i = 0; i < 3; i++) {
  assert(dailyClue(d, monday + i));
  assert(!dailyClue(d, monday + i), 'a repeat gives no clue');
}
assert.equal(clues(d.mystery), 3);
assert(canAccuse(d.mystery));
let c = caseOf(d.mystery);
assert.deepEqual(accuse(d, monday + 2, c.culprit), { ok: true, coins: PAY[3] });
assert.equal(accuse(d, monday + 2, c.culprit), null, 'paid once');
assert.equal(d.coins, PAY[3]);
assert(!dailyClue(d, monday + 3), 'solved: no more clues');
assert.equal(Object.keys(d.mystery.book).length, 1);
roll(d, monday + 7); // next week: a new case, nothing to tell, the casebook stays
assert.equal(d.mystery.last, -1);
assert.equal(clues(d.mystery), 0);
assert.notEqual(caseOf(d.mystery), c);
assert.equal(Object.keys(d.mystery.book).length, 1);

d = save(); // wrong accusations never dead-end
for (let i = 0; i < 3; i++) dailyClue(d, monday + i);
c = caseOf(d.mystery);
const others = c.suspects.map((s) => s.who).filter((w) => w !== c.culprit);
assert.deepEqual(accuse(d, monday + 2, others[0]), { ok: false });
assert.equal(needClues(d.mystery), 4);
assert.equal(accuse(d, monday + 2, c.culprit), null, 'needs one more clue');
dailyClue(d, monday + 3);
assert.deepEqual(accuse(d, monday + 3, others[1]), { ok: false });
dailyClue(d, monday + 4);
assert.deepEqual(accuse(d, monday + 4, others[2]), { ok: false });
assert.equal(needClues(d.mystery), 5);
assert(canAccuse(d.mystery), 'always possible at 5');
assert.equal(accuse(d, monday + 4, others[0]), null, 'already out');
assert.deepEqual(accuse(d, monday + 4, c.culprit), { ok: true, coins: PAY[5] });

d = save(); // starts on Friday, finishes on Sunday
const fri = monday + 4;
assert.equal(missed(roll(d, fri), fri), 4);
dailyClue(d, fri);
assert.equal(missed(d.mystery, fri), 4);
for (let i = 1; i <= 6; i++) assert.equal(winClue(d, fri), i % 3 === 0);
assert.equal(clues(d.mystery), 3);
dailyClue(d, fri + 1);
dailyClue(d, fri + 2);
assert.equal(clues(d.mystery), 5);
assert(canAccuse(d.mystery));

d = save(); // Monday: nothing missed, wins count for nothing
for (let i = 0; i < 9; i++) assert(!winClue(d, monday));
assert.equal(clues(d.mystery), 0);
d = save(); // made-up clues never exceed the days passed
for (let i = 0; i < 30; i++) winClue(d, monday + 2);
assert.equal(clues(d.mystery), 2);

d = save(); // rollback: an earlier day gives nothing; one week back keeps the case; far back starts over
dailyClue(d, monday + 2);
assert(!dailyClue(d, monday + 1));
assert(!dailyClue(d, monday - 1), 'previous week');
assert.equal(clues(d.mystery), 1);
assert.equal(roll(d, monday - 1).w, 3000);
assert.equal(roll(d, monday - 30).w, 2995);
assert.equal(clues(d.mystery), 0);

d = save(); // unfinished case: told once next week
dailyClue(d, monday);
roll(d, monday + 7);
assert.equal(d.mystery.last, caseIndex(3000));
d = save(); // a Daily started on Sunday and cleared on Monday belongs to neither case
assert(!dailyClue(d, monday + 6, monday + 7));
assert(dailyClue(d, monday + 7));

// old and broken saves start this week's case
for (const mystery of [undefined, {}, 'bad', { w: 'x', n: 99, x: [1], book: { 99: 3, 0: 'a' } }]) {
  d = { coins: 0, mystery };
  roll(d, monday);
  assert.deepEqual([d.mystery.w, clues(d.mystery), d.mystery.done, d.mystery.x.length, Object.keys(d.mystery.book).length], [3000, 0, 0, 0, 0]);
}
console.log('Weekly mystery: 10 cases deducible; clues, rewards, late start, rollback and week change verified.');
