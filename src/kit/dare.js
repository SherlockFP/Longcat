// Friend challenge links: ?c=<code> names one exact board and one goal. No accounts, no backend: the link is all there
// is, so decode() trusts nothing in it (shape, numbers, names) and clamps every field.
// v2 (current): a short, typeable core, then optional extras after a dot:
//   <rev><k><n>-<b>-<m><g>[m][p<day>][-<i>][.<base64url JSON extras>]      e.g. 3l13-5-c3-ab12cd
//   The number before the kind is the board revision (src/core/curated.js). New links
//   use linkRev(n); replies preserve the original revision. From rev 10 the prefix
//   is two digits, e.g. 10l13-5-c3. Legacy v1 and rev 2 decode without a rev.
//   k: l level | d daily | s Cat Show | r Café Rush; m: c chain | s seats | t time (tenths of a second); a trailing m on
//   the goal = match (the chain is already the board's best); p<day>: a painted daily dare's day (econ.dayOf, base 36),
//   so the friend gets the sender's paint puddles (core/paint.js); i: share id. The core alone plays the exact board and goal
//   (it is what the clip burns in, so a friend can type it); the extras carry the names and the reply thread:
//   { nm: sender name, r: the share id this run answered, pg: that dare's target, th: [[name, value], ...] the latest
//     earlier runs on this board (oldest first, at most 3), rd: round of the back-and-forth (1 = the first dare),
//     dy: a daily dare's day, R26 links only (R27 moved it into the core, so the typed code and the QR carry it too) }
// v1 (still decoded): base64url JSON { v: 1, n, b, k, m: 'chain'|'seats'|'time', g, nm?, x?, i?, r?, pg? }.
import { PORTAL, inviteUrl } from './portal.js';
import { BOARD_REV } from '../core/curated.js';

export const MODES = ['chain', 'seats', 'time'];

// R11 fix 2: ONE address for every share: the full link, the typed code on the clip and the QR all start with it. The
// public https address when the build names one (VITE_PUBLIC_URL, RELEASE.md), else this page
const PUBLIC_URL = (import.meta.env && import.meta.env.VITE_PUBLIC_URL) || '';
export function publicBase() {
  if (PORTAL) return inviteUrl('') || location.origin + location.pathname; // R17: a portal build links to the portal's own game page
  if (PUBLIC_URL) return /\/$/.test(PUBLIC_URL) || /\.html?$/.test(PUBLIC_URL) ? PUBLIC_URL : PUBLIC_URL + '/';
  return location.origin + location.pathname;
}
// R17: the link that opens one dare code (a portal build: the portal's invite link carrying it as the 'c' param)
export const gameLink = (code) => (PORTAL ? inviteUrl(code) || publicBase() : publicBase() + '?c=' + code);
const KINDS = ['l', 'd', 's', 'r'];
const MAX_LEN = 400;
const MCH = { chain: 'c', seats: 's', time: 't' };
const CHM = { c: 'chain', s: 'seats', t: 'time' };
const ID = /^[a-z0-9]{1,8}$/;
const THREAD = 3;

const int = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : null);

// letters, digits, spaces and a few name marks only; at most 12 characters
export function cleanName(s) {
  if (typeof s !== 'string') return '';
  return s.normalize('NFC').replace(/[^\p{L}\p{N} '.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
}

function b64url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const x of bytes) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeV1(d) {
  const o = { v: 1, n: d.n, b: d.b, k: d.k, m: d.m, g: d.g };
  const nm = cleanName(d.nm);
  if (nm) o.nm = nm;
  if (d.x) o.x = 1;
  if (d.i && /^[a-z0-9]{1,8}$/.test(d.i)) o.i = d.i;
  if (d.r && /^[a-z0-9]{1,8}$/.test(d.r) && Number.isFinite(d.pg)) { o.r = d.r; o.pg = d.pg; }
  return b64url(JSON.stringify(o));
}

// the typeable part: board, seats, goal, share id (lower case; what the clip shows)
export function shortCode(d) {
  const rev = int(d.rev || 3, 2, BOARD_REV) ?? 3;
  const dy = d.k === 'd' && Number.isFinite(d.dy) ? 'p' + int(d.dy, 0, 1e6).toString(36) : '';
  return `${rev}${KINDS.includes(d.k) ? d.k : 'l'}${d.n}-${d.b}-${MCH[d.m]}${d.g}${d.m === 'chain' && d.x ? 'm' : ''}${dy}${d.i && ID.test(d.i) ? '-' + d.i : ''}`;
}
// R11 fix round 2 (sol-r12-2 virality): the QR (win card picture and the clip's end card) also carries the reply
// context, compact and still lower-case: -r<target>-<answered share id> after the share id. A scanned counter-dare then
// lands in the sender's Friend Results like the text link does; names, the thread and the round stay in the link (on the
// production address a chain / seats reply then stays at QR version 4, the size the 360 px read was tuned for).
// decode() also reads an optional -<round> after it. R27: a painted daily reply has no room for both at version 4: the
// QR keeps the day (the friend plays the painted board) and drops the reply context (the link still carries it)
export function qrCode(d) {
  const core = shortCode(d);
  if (!(d.i && ID.test(d.i) && d.r && ID.test(d.r) && Number.isFinite(d.pg)) || (d.k === 'd' && Number.isFinite(d.dy))) return core;
  return `${core}-r${Math.max(0, Math.round(d.pg))}-${d.r}`;
}
export function encode(d) {
  const ex = {};
  const nm = cleanName(d.nm);
  if (nm) ex.nm = nm;
  if (d.r && ID.test(d.r) && Number.isFinite(d.pg)) { ex.r = d.r; ex.pg = d.pg; }
  const th = (Array.isArray(d.th) ? d.th : []).slice(-THREAD).map((e) => [cleanName(e.nm), Math.round(+e.v) || 0]);
  if (th.length) ex.th = th;
  if (Number.isFinite(d.rd) && d.rd > 1) ex.rd = Math.min(99, Math.round(d.rd));
  return shortCode(d) + (Object.keys(ex).length ? '.' + b64url(JSON.stringify(ex)) : '');
}
const V2 = /^([1-9]\d?)([ldsr])(\d{1,3})-(\d{1,2})-([cst])(\d{1,4})(m?)(?:p([0-9a-z]{1,4}))?(?:-([a-z0-9]{1,8})(?:-r(\d{1,4})-([a-z0-9]{1,8})(?:-(\d{1,2}))?)?)?$/;
const goalRange = (m, b) => (m === 'chain' ? [2, 8] : m === 'seats' ? [0, b] : [30, 9000]); // time: 3 s .. 15 min, in tenths
function decodeV2(code, baseBench) {
  const dot = code.indexOf('.');
  const core = (dot < 0 ? code : code.slice(0, dot)).toLowerCase(); // typed from a video: the phone may capitalise it
  const mm = V2.exec(core);
  if (!mm) return null;
  const rev = +mm[1];
  if (rev < 2 || rev > BOARD_REV) return null;
  const n = int(mm[3], 1, 999);
  const m = CHM[mm[5]];
  const base = baseBench(n, rev);
  const b = int(mm[4], base, base + 2) ?? base;
  const g = int(mm[6], ...goalRange(m, b));
  const out = { n, b, k: mm[2], m, g, nm: '' };
  if (m === 'chain' && mm[7]) out.x = 1;
  if (mm[8] && out.k === 'd') out.dy = int(parseInt(mm[8], 36), 0, 1e6);
  if (mm[9]) out.i = mm[9];
  if (rev >= 3) out.rev = rev;
  if (mm[10] != null && mm[11]) { // the QR's compact reply context (qrCode)
    const pg = int(mm[10], ...goalRange(m, b));
    if (pg != null) { out.r = mm[11]; out.pg = pg; }
    const rd = int(mm[12], 1, 99);
    if (rd && rd > 1) out.rd = rd;
  }
  if (dot < 0) return out;
  let ex;
  try { ex = JSON.parse(unb64url(code.slice(dot + 1))); } catch { return out; } // a mangled tail still plays the board
  if (!ex || typeof ex !== 'object' || Array.isArray(ex)) return out;
  out.nm = cleanName(ex.nm);
  if (typeof ex.r === 'string' && ID.test(ex.r)) {
    const pg = int(ex.pg, ...goalRange(m, b));
    if (pg != null) { out.r = ex.r; out.pg = pg; }
  }
  if (Array.isArray(ex.th)) {
    const th = ex.th.slice(-THREAD).filter((e) => Array.isArray(e)).map((e) => ({ nm: cleanName(e[0]), v: int(e[1], ...goalRange(m, b)) })).filter((e) => e.v != null);
    if (th.length) out.th = th;
  }
  const rd = int(ex.rd, 1, 99);
  if (rd && rd > 1) out.rd = rd;
  const dy = out.k === 'd' && out.dy == null && typeof ex.dy === 'number' ? int(ex.dy, 0, 1e6) : null; // an R26 link's day; int(null) would be day 0
  if (dy != null) out.dy = dy;
  return out;
}

// R12 (sol-r12-3 fix 6): what a player pastes or types into Friend Results -> the code alone: a whole link, the clip's
// printed address (no scheme) or the bare code, spaces and the share text around it dropped; decode() then judges it
export const codeOf = (s) => String(s || '').replace(/\s+/g, '').replace(/^.*[?&]c=/i, '').replace(/[&#].*$/, '');
// baseBench(n, rev): the board's own seat count; a link may add at most two seats (the sender's perk seats), never remove any
export function decode(code, baseBench) {
  if (typeof code !== 'string' || !code || code.length > MAX_LEN || !/^[A-Za-z0-9_.-]+$/.test(code)) return null;
  if (/^\d/.test(code)) return decodeV2(code, baseBench); // a v1 code starts with eyJ
  if (code.includes('.')) return null;
  let o;
  try { o = JSON.parse(unb64url(code)); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1) return null;
  const n = int(o.n, 1, 999);
  const m = MODES.includes(o.m) ? o.m : null;
  if (n == null || !m) return null;
  const k = KINDS.includes(o.k) ? o.k : 'l';
  const base = baseBench(n);
  const b = int(o.b, base, base + 2) ?? base;
  let g;
  if (m === 'chain') g = int(o.g, 2, 8);
  else if (m === 'seats') g = int(o.g, 0, b);
  else g = int(o.g, 30, 9000); // 3 s .. 15 min, in tenths
  if (g == null) return null;
  const out = { n, b, k, m, g, nm: cleanName(o.nm) };
  if (m === 'chain' && o.x === 1) out.x = 1;
  if (typeof o.i === 'string' && /^[a-z0-9]{1,8}$/.test(o.i)) out.i = o.i;
  if (typeof o.r === 'string' && /^[a-z0-9]{1,8}$/.test(o.r)) {
    const pg = m === 'chain' ? int(o.pg, 2, 8) : m === 'seats' ? int(o.pg, 0, b) : int(o.pg, 30, 9000);
    if (pg != null) { out.r = o.r; out.pg = pg; }
  }
  return out;
}

// a fresh share id for the funnel (not a user id: random, per share)
export const shareId = () => Math.floor(Math.random() * 36 ** 6).toString(36).padStart(6, '0');

// how the run went against the goal: 'beat' | 'tie' | 'miss' (v = the player's own chain / seats / tenths)
export function judge(m, g, v) {
  if (m === 'chain') return v > g ? 'beat' : v === g ? 'tie' : 'miss';
  if (m === 'seats') return v < g ? 'beat' : v === g ? 'tie' : 'miss';
  return v < g ? 'beat' : v === g ? 'tie' : 'miss';
}

// Turkish genitive of a name with an apostrophe (Ana'nın, Ali'nin, Murat'ın, Gül'ün): last vowel harmony, -n- after a vowel
export function trGenitive(name) {
  const vow = 'aıoueiöüAIOUEİÖÜ';
  const low = name.toLocaleLowerCase('tr');
  let last = '';
  for (const c of low) if (vow.toLocaleLowerCase('tr').includes(c)) last = c;
  const suf = { a: 'ın', ı: 'ın', o: 'un', u: 'un', e: 'in', i: 'in', ö: 'ün', ü: 'ün' }[last] || 'in';
  const endsVowel = vow.toLocaleLowerCase('tr').includes(low.at(-1) || '');
  return `${name}'${endsVowel ? 'n' : ''}${suf}`;
}
