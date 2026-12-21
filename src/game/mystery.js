// Weekly mystery: pure logic over the save data `d` (data/mystery.js, UI in src/ui/mystery.js, scripts/check-mystery.mjs).
// d.mystery = { w: week, d: day of the last Daily clue, n: Daily clues, m: made-up clues, win: wins towards the next
// made-up clue, x: crossed out (a note), out: wrongly accused, need: clues the next accusation needs, done: clues used
// when solved (0 = open), last: last week's unsolved case still to be told (-1 = none), book: case index -> clues used }
import { CAST, CASES } from '../../data/mystery.js';
import { weekOf } from './econ.js';

export { CAST, CASES };
export const CLUES = 5;
export const FIRST_ACCUSE = 3;
export const WINS_PER_CLUE = 3;
export const PAY = { 3: 120, 4: 90, 5: 60 };

export const caseIndex = (w) => ((w % CASES.length) + CASES.length) % CASES.length;
export const traitsOf = (sus) => new Set(`${CAST[sus.who].see} ${sus.facts}`.split(' ').filter(Boolean));
export const fits = (clue, sus) => (clue.has ? traitsOf(sus).has(clue.has) : !traitsOf(sus).has(clue.no));
export const remaining = (c, n) => c.suspects.filter((s) => c.clues.slice(0, n).every((k) => fits(k, s))).map((s) => s.who);

const fresh = (w, last = -1) => ({ w, d: -1, n: 0, m: 0, win: 0, x: [], out: [], need: 0, done: 0, last });
const int = (v, min, max, dflt) => (Number.isInteger(v) && v >= min && v <= max ? v : dflt);
function state(d) {
  const o = d.mystery && typeof d.mystery === 'object' ? d.mystery : {};
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => Object.hasOwn(CAST, x)).slice(0, 4) : []);
  const book = {};
  for (const [k, v] of Object.entries(o.book && typeof o.book === 'object' ? o.book : {})) if (CASES[+k] && int(v, FIRST_ACCUSE, CLUES, 0)) book[k] = v;
  d.mystery = { w: int(o.w, 0, 1e7, -1), d: int(o.d, 0, 1e8, -1), n: int(o.n, 0, CLUES, 0), m: int(o.m, 0, CLUES, 0), win: int(o.win, 0, WINS_PER_CLUE - 1, 0), x: ids(o.x), out: ids(o.out), need: int(o.need, 0, CLUES, 0), done: int(o.done, 0, CLUES, 0), last: int(o.last, -1, CASES.length - 1, -1), book };
  return d.mystery;
}

// -> this week's state. A new week starts its case (an unsolved, started one is left in `last` to be told once). A clock
// one week behind (a time zone at the week's edge) keeps the case; further back means a wrong date was saved: start over.
export function roll(d, day) {
  const s = state(d);
  const w = weekOf(day);
  if (s.w === w || s.w === w + 1) return s;
  const last = s.w >= 0 && s.w < w && !s.done && s.n + s.m > 0 ? caseIndex(s.w) : -1;
  Object.assign(s, fresh(w, last));
  return s;
}
export const caseOf = (s) => CASES[caseIndex(s.w)];
export const clues = (s) => Math.min(CLUES, s.n + s.m);
// days of this week gone without a clue (Monday 0): what campaign wins may still make up
export function missed(s, day) {
  const wd = weekOf(day) === s.w ? (day + 3) % 7 : 0;
  return Math.max(0, wd - (s.n - (s.d === day ? 1 : 0)) - s.m);
}
export const canMakeUp = (s, day) => !s.done && clues(s) < CLUES && missed(s, day) > 0;

// the day's Daily was cleared for the first time -> true when it reveals a clue
export function dailyClue(d, day, today = day) {
  const s = roll(d, today);
  if (weekOf(day) !== s.w || day <= s.d || s.done || clues(s) >= CLUES) return false;
  s.d = day;
  s.n++;
  return true;
}
// a new campaign level was cleared -> true when it completes a missed clue
export function winClue(d, day) {
  const s = roll(d, day);
  if (!canMakeUp(s, day)) return false;
  if (++s.win < WINS_PER_CLUE) return false;
  s.win = 0;
  s.m++;
  return true;
}
export const needClues = (s) => Math.max(FIRST_ACCUSE, s.need);
export const canAccuse = (s) => !s.done && clues(s) >= needClues(s);
export function cross(d, day, who) {
  const s = roll(d, day);
  s.x = s.x.includes(who) ? s.x.filter((x) => x !== who) : [...s.x, who];
}
// -> null (not allowed) | { ok: true, coins } | { ok: false }. A wrong one rules that suspect out and asks one more clue.
export function accuse(d, day, who) {
  const s = roll(d, day);
  const c = caseOf(s);
  if (!canAccuse(s) || s.out.includes(who) || !c.suspects.some((x) => x.who === who)) return null;
  if (who !== c.culprit) {
    s.out.push(who);
    s.need = Math.min(CLUES, clues(s) + 1);
    return { ok: false };
  }
  s.done = clues(s);
  s.book[caseIndex(s.w)] = s.done;
  d.coins += PAY[s.done];
  return { ok: true, coins: PAY[s.done] };
}
