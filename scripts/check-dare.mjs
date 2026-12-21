// Friend challenge links: round trip, and every hostile payload is refused or clamped.
import { createHash } from 'node:crypto';
import { encode, encodeV1, decode, judge, cleanName, trGenitive, shortCode, qrCode, codeOf } from '../src/kit/dare.js';
import { qrMatrix } from '../src/kit/qr.js';
import { boardOf, linkRev, R13, R14, R21, R25, R27 } from '../src/core/curated.js';
import { generate, levelKind } from '../src/core/generate.js';

const bad = [];
const must = (ok, msg) => { if (!ok) bad.push(msg); };
const base = () => 5;
const raw = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

const c = encodeV1({ n: 27, b: 5, k: 'l', m: 'chain', g: 4, nm: 'Ana' }); // an old v1 link keeps working
must(JSON.stringify(decode(c, base)) === JSON.stringify({ n: 27, b: 5, k: 'l', m: 'chain', g: 4, nm: 'Ana' }), 'round trip');
must(decode(encode({ n: 3, b: 5, k: 'd', m: 'seats', g: 0, nm: 'Gülşen' }), base).nm === 'Gülşen', 'unicode name');
for (const x of ['', 'x'.repeat(500), 'a+b/c=', '!!!', raw([1]), raw(null), raw({ v: 2, n: 1, m: 'chain', g: 3 }), raw({ v: 1, n: 'abc', m: 'chain', g: 3 }), raw({ v: 1, n: 5, m: 'boss', g: 3 }), raw({ v: 1, n: 5, m: 'chain', g: 'x' })])
  must(decode(x, base) === null, 'refuse ' + x.slice(0, 30));
const cl = decode(raw({ v: 1, n: 1e9, b: 99, k: 'zz', m: 'chain', g: 99, nm: '<img src=x onerror=alert(1)>Bobbybobbybobby' }), base);
must(cl && cl.n === 999 && cl.b === 7 && cl.k === 'l' && cl.g === 8, 'clamp numbers ' + JSON.stringify(cl));
must(cl && !/[<>=()]/.test(cl.nm) && cl.nm.length <= 12, 'clean name ' + (cl && cl.nm));
must(decode(raw({ v: 1, n: 5, b: 1, m: 'seats', g: 9 }), base).b === 5, 'a link never removes seats');
must(decode(raw({ v: 1, n: 5, b: 5, m: 'seats', g: 9 }), base).g === 5, 'seats goal within the bench');
must(decode(raw({ v: 1, n: 5, m: 'time', g: 1 }), base).g === 30, 'time floor');
const mx = decode(encodeV1({ n: 13, b: 5, k: 'l', m: 'chain', g: 3, x: 1, i: 'ab12cd' }), base);
must(mx && mx.x === 1 && mx.i === 'ab12cd', 'match flag + share id round trip ' + JSON.stringify(mx));
const hx = decode(raw({ v: 1, n: 5, m: 'seats', g: 2, x: 1, i: '<script>' }), base);
must(hx && !('x' in hx) && !('i' in hx), 'match flag only on chain, hostile id dropped ' + JSON.stringify(hx));
// v2: the short typeable core (what the clip burns in) + the extras (names, reply, thread, round)
const s2 = shortCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 3, i: 'ab12cd' });
must(s2 === '3l13-5-c3-ab12cd', 'short code ' + s2);
must(JSON.stringify(decode(s2, base)) === JSON.stringify({ n: 13, b: 5, k: 'l', m: 'chain', g: 3, nm: '', i: 'ab12cd', rev: 3 }), 'core alone plays the board ' + JSON.stringify(decode(s2, base)));
must(shortCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 3, rev: 3 }) === '3l13-5-c3', 'a reply on a token-3 board keeps its 3');
// R11 fix 2: a link of the older token (2) still decodes, without rev: it opens the generated board it was made on
must(JSON.stringify(decode('2l6-5-c3-ab12cd', base)) === JSON.stringify({ n: 6, b: 5, k: 'l', m: 'chain', g: 3, nm: '', i: 'ab12cd' }), 'a token-2 link keeps its board');
let seenRev = null;
decode('3l6-5-c3', (n, rev) => { seenRev = rev; return 5; });
must(seenRev === 3, 'baseBench sees the link revision');
// R11 fix round 1: the curated L7 arrived in revision 4; its links say 4 and decode with it, every other link still says 3
must(shortCode({ n: 7, b: 5, k: 'l', m: 'seats', g: 2, rev: 4 }) === '4l7-5-s2' && decode('4l7-5-s2', base)?.rev === 4, 'a rev-4 link round trips');
must(shortCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 3, rev: 3 }).startsWith('3l13-'), 'a rev-3 link still says 3');
// R11x: the leading digit is also the level-schedule version (5 = schedule 2; 2, 3, 4 and v1 = schedule 1). L34 was
// a 'super' hard level (4 seats) before the
// boss schedule and is a plain hard one (5 seats) on it: a token made before (4, 3, 2 or v1: no schedule) still opens
// the old board, byte for byte (sha256 of the pre-boss generator's L34, commit fdbfbfd), a new token (5) the new one
const bb = (n, rev) => boardOf(n, rev).meta.benchSize;
const sha = (b) => createHash('sha256').update(JSON.stringify(b)).digest('hex');
const OLD34 = '7cc1f6115c7fbbec043e748b483e66cb47d607018ea6d877d54652ab46bf16f5';
must(levelKind(34, 1) === 'super' && levelKind(34) === 'hard', 'L34 changed kind ' + levelKind(34, 1) + ' > ' + levelKind(34));
const o34 = decode('3l34-4-c3-ab12cd', bb);
must(o34 && o34.rev === 3 && o34.b === 4 && sha(boardOf(o34.n, o34.rev)) === OLD34, 'an old token-3 L34 link opens the old board ' + JSON.stringify(o34));
must(sha(generate(34, 1)) === OLD34 && sha(generate(34)) !== OLD34, 'the legacy schedule path is the pre-boss generator');
const v34 = decode(encodeV1({ n: 34, b: 4, k: 'l', m: 'chain', g: 3 }), bb);
must(v34 && !v34.rev && sha(boardOf(v34.n, v34.rev || 2)) === OLD34, 'a v1 L34 link (no rev: main.js reads it as 2) opens the old board');
must(decode('2l34-4-c3', bb)?.b === 4, 'an old link keeps the old seat count');
const n34 = encode({ n: 34, b: 5, k: 'l', m: 'chain', g: 3, i: 'qq11', nm: 'Ana', rev: linkRev(34) });
const d34 = decode(n34, bb);
must(n34.startsWith('7l34-5-c3-qq11.') && d34 && d34.rev === 7 && d34.n === 34 && d34.b === 5 && d34.nm === 'Ana', 'a new token round-trips ' + n34 + ' ' + JSON.stringify(d34));
must(d34 && JSON.stringify(boardOf(d34.n, d34.rev)) === JSON.stringify(generate(34)), 'a new token opens the current board');
must(decode('5l20-5-c3', bb)?.rev === 5 && boardOf(20, 5).meta.kind === 'boss' && boardOf(20, 4).meta.kind === 'normal' && boardOf(20, 3).meta.kind === 'normal', 'L20: boss on a new token, the old normal board on an old one');
must(decode('4l34-4-c3', bb)?.b === 4 && sha(boardOf(34, 4)) === OLD34, 'a token-4 link (R11 fix round 1, the curated L7) is still schedule 1');
// R11x shape lane: schedule 1 has no shaped boards and no folded quilts. An old token for L16 (now the heart) or L22 (now
// the first quilt) opens the old plain board byte for byte (sha256 of the pre-R11x generator, commit fdbfbfd); a new one
// the shaped / folded board
{
  const OLD = { 16: '965ed2a8b8f4fa40906f8cee57339ee17760f7cb210f499a47244138c54ea673', 22: '2f90aeabebd2549c44f21d56aefcc7f81cbbe2f448940207c2d60eaecded04db' };
  for (const tok of ['3l16-5-c2', '4l16-5-c2', '2l16-5-c2', '3l22-5-c2', '4l22-5-c2']) {
    const d = decode(tok, bb);
    const b = d && boardOf(d.n, d.rev || 2);
    must(b && !b.shape && !b.folds && sha(b) === OLD[d.n], `old token ${tok} opens the old plain board`);
  }
  const h = boardOf(16, linkRev(16));
  must(linkRev(16) === 10 && h.shape?.name === 'heart' && boardOf(16, 9).shape?.name === 'heart', 'a new L16 link opens the heart (the R21 re-deal is a heart too)');
  must(boardOf(16, 8).shape.name === 'heart' && linkRev(24) === 10, 'an 8 / 7 L16 link keeps the R13 heart');
  const q = boardOf(22, decode(shortCode({ n: 22, b: 5, k: 'l', m: 'chain', g: 2, rev: linkRev(22) }), bb).rev);
  must(q.folds && q.folds.length >= 1, 'a new L22 link opens the quilt');
  // below L15 both schedules deal the same boards, so linkRev keeps those links on their old digit
  const strip = (b) => { const m = { ...b.meta }; delete m.shape; delete m.folds; return JSON.stringify({ ...b, meta: m }); };
  for (let n = 1; n < 15; n++) must(strip(generate(n, 1)) === strip(generate(n, 2)), `L${n} is the same board on both schedules`);
  for (let n = 1; n < 15; n++) must(linkRev(n) === (R27[n] ? 11 : R25[n] ? 10 : R21[n] ? 9 : R14[n] ? 8 : R13[n] ? 7 : 3), `L${n} link prefix ${linkRev(n)}`);
  // R12: the teaching pair took L9 and the old L9 moved to L10. A token 3-5 L9 link still opens the old L9 (a 2 the
  // generated one), a token 3-5 L10 link the generated L10; a new 6 link opens the new boards
  const OL9 = JSON.stringify({ ...boardOf(10, 6), meta: { ...boardOf(10, 6).meta, n: 9 } });
  for (const tok of ['3l9-5-c3', '4l9-5-c3', '5l9-5-c3']) must(JSON.stringify(boardOf(9, decode(tok, bb).rev)) === OL9, `old token ${tok} opens the old L9`);
  for (const tok of ['3l10-5-c3', '5l10-5-c3']) { const d = decode(tok, bb); must(JSON.stringify(boardOf(10, d.rev)) === JSON.stringify(generate(10, d.rev >= 5 ? 2 : 1)), `old token ${tok} opens the generated L10`); }
  must(JSON.stringify(boardOf(9, 6)) !== OL9 && boardOf(9, 6).meta.cur === 'pair' && boardOf(10, decode('6l10-5-c3', bb).rev).meta.cur === 'pair', 'an L9 / L10 link of token 6 opens the R12 boards');
  // R14: L9 retuned (rev 8). A token 6 / 7 L9 link opens the R12 teaching pair byte for byte (sha256 before R14), a new 8
  // link the retuned one
  const R12L9 = '8865587902a8e5fcd1e752949100c24298e46ac9881c8090fead536294bb1430';
  for (const tok of ['6l9-5-c3', '7l9-5-c3']) must(sha(boardOf(9, decode(tok, bb).rev)) === R12L9, `old token ${tok} opens the R12 L9`);
  const n9 = shortCode({ n: 9, b: 5, k: 'l', m: 'chain', g: 3, rev: linkRev(9) });
  must(n9 === '8l9-5-c3' && decode(n9, bb)?.rev === 8 && JSON.stringify(boardOf(9, 8)) === JSON.stringify(R14[9]()) && sha(boardOf(9, 8)) !== R12L9, 'a new L9 link (token 8) opens the R14 board ' + n9);
  // R13: the opening boards (L1-3, L5-7, L10) arrived in rev 7 (the same digit 7 is schedule 3 from L16: the two lanes'
  // levels do not overlap). An older token (2-6) opens the board it was made on, a 7
  // token the new one; L4 / L8 / L9 links keep their digit
  const was = { 1: generate(1), 3: generate(3, 2), 5: generate(5, 2), 6: boardOf(6, 6), 7: boardOf(7, 4), 10: boardOf(10, 6) };
  for (const n of [1, 3, 5, 6, 7, 10]) {
    for (const tok of [`3l${n}-5-c3`, `6l${n}-5-c3`]) { const d = decode(tok, bb); const b = boardOf(n, d.rev); must(!R13[n] || JSON.stringify(b) !== JSON.stringify(R13[n]()), `old token ${tok} keeps the old board`); if (d.rev === 6) must(JSON.stringify(b) === JSON.stringify(was[n]), `old token ${tok} opens the rev 6 board`); }
    const code = shortCode({ n, b: 5, k: 'l', m: 'chain', g: 3, rev: n === 10 ? 7 : linkRev(n) });
    const d7 = decode(code, bb);
    must(code === `7l${n}-5-c3` && d7?.rev === 7 && JSON.stringify(boardOf(n, d7.rev)) === JSON.stringify(R13[n]()), `a new L${n} link (token 7) opens the R13 board: ${code}`);
  }
  must(boardOf(10, 7).meta.kind === 'boss' && boardOf(10, 6).meta.cur === 'pair' && JSON.stringify(boardOf(4, 7)) === JSON.stringify(boardOf(4, 3)) && JSON.stringify(boardOf(8, 7)) === JSON.stringify(boardOf(8, 5)), 'R13: L10 a mini boss only on token 7; L4 / L8 unchanged');
}
// R13: schedule 3 (token 7) deals new boards from L16 (far more shapes, padlocks / gates / twins past L100). A token 5 or
// 6 link made before keeps opening its schedule-2 board byte for byte (sha256 of the R12 generator, commit 06cbe02);
// L15 is the same board on both, so its links keep the 5
{
  const OLD2 = { 16: 'e70bcbc2c70bb7eec4f2783a337de973e16c4044fa10fa11bac8047056a91607', 50: 'ce4362e4cc3bd287187b082b807f2e84daef5e74119bd20971842494957fc61f', 101: '94d59a57f16031e1738bc80c8e7083543fc5c345f6e89b0af57e3201d685309e', 141: '2de2a3efcaaf5a28185d4ef28c99db714f0228bb2b3396d7793ce34ae642ec2f' };
  for (const n of Object.keys(OLD2).map(Number)) for (const r of [5, 6]) {
    const d = decode(`${r}l${n}-5-c3`, bb);
    must(d && d.rev === r && sha(boardOf(n, d.rev)) === OLD2[n], `old token ${r} L${n} opens its schedule-2 board`);
  }
  must(sha(generate(15, 2)) === 'c2f601c4fd179f0519a9a73a2f8428312c89704b9ad032f443d0280a12460d89' && JSON.stringify(generate(15, 2)) === JSON.stringify(generate(15)) && linkRev(15) === 10 && JSON.stringify(boardOf(15, 8)) === JSON.stringify(generate(15)), 'L15: one board on schedules 2 and 3 (an 8 link keeps it, 9 and 10 have separate deals)');
  for (const n of [21, 50, 141]) {
    const code = shortCode({ n, b: 5, k: 'l', m: 'chain', g: 3, rev: n === 21 ? 7 : linkRev(n) });
    const d = decode(code, bb);
    must(code.startsWith('7l') && d && d.rev === 7 && JSON.stringify(boardOf(n, d.rev)) === JSON.stringify(generate(n)), `a new L${n} link (token 7) opens the schedule-3 board`);
  }
  must(sha(boardOf(101, 7)) !== OLD2[101] && boardOf(101, 7).cats.some((c) => c.mech === 'lock') && !boardOf(101, 6).cats.some((c) => c.mech === 'lock'), 'L101: the padlock lesson on a new link only');
  // R14: the L101 padlock lesson retuned (rev 8): a token 7 link keeps the R13 lesson byte for byte, a new 8 link the new one
  const R13L101 = '7af5bbf8685ccc1d4dc6ed165c89237f4890d3db00106e0265646e4cdb4fa492';
  must(sha(boardOf(101, decode('7l101-5-c3', bb).rev)) === R13L101 && JSON.stringify(boardOf(101, 7)) === JSON.stringify(generate(101)), 'old token 7 L101 opens the R13 padlock lesson');
  const c101 = shortCode({ n: 101, b: 5, k: 'l', m: 'chain', g: 3, rev: linkRev(101) });
  must(c101 === '8l101-5-c3' && decode(c101, bb)?.rev === 8 && JSON.stringify(boardOf(101, 8)) === JSON.stringify(R14[101]()) && sha(boardOf(101, 8)) !== R13L101, 'a new L101 link (token 8) opens the R14 lesson ' + c101);
  must(decode('al16-5-c3', bb) === null && decode('1l16-5-c3', bb) === null, 'an unknown token digit is refused');
  // R21 (rev 9): the difficulty retune. 21 listed levels are re-dealt from another generator seed; a token 2-8 link made on one
  // keeps the board it was made on (sha256 of the rev-8 board, commit 6f785ff + R20), a new token (9) opens the retuned one;
  // every other level keeps its digit and its board on both revisions
  const OLD14_S1 = '29bef26feb30140eeab5c254f83181d3c4b1bab774c17d478b755bfe2f781d16';
  const OLD21 = {"14":"588c3bafd5f616c8314ae0a3512535169fb3722ea0e6e0a93a40572876ffc487","15":"c2f601c4fd179f0519a9a73a2f8428312c89704b9ad032f443d0280a12460d89","16":"e70bcbc2c70bb7eec4f2783a337de973e16c4044fa10fa11bac8047056a91607","17":"6674290c7018e83523db06cddfdb3715b1fe9f965624ccf45cd1b9bf45e9796f","18":"762cf1da15196f5a783c5deb8abdd8ab62373037fbf2f324b9d340c3712c3705","19":"fb6b96612318d5248c8f65c07c8d9d3ea647e9b75f95ff07869ee8025ba8bfe2","20":"7660e9261ac0be68403baa0d8f466d5e93aa38c4c3af4a9aee9f9748f1fd120e","25":"6b808cfb3c8ea15d9739db3592a7f2e93520104f171c8802ce6b91844bb0df96","30":"fc7a7a4a66a3f6423abacf9d94cf1908ce533753b9093c699c300c8f8423103c","40":"5daab64f87755efb2662bc65e6c5063300f7665d8c01f9811a015fb03ecaaa6a","41":"138f40de01c8c16108688c0d727a3b5d7709aaa8098597fae149ccbdf037b714","47":"c0e82611f032a7af0e094b1d64060a2afeda5bc655341563e02c2e6fe86de18c","49":"4d3a50057d077f43b75424ff367743144861053df01e87a67e67d9058f9ced46","51":"be42d3b9ca92601cbde172b18251aa083acb7d066836bc859b6d9685e040e28c","52":"086878ea28839fca1d9ffd091adb4020f1e01f9a3fad0eb73ce741a5cc3b644f","55":"2486b3f6f17b0e25b50e019045ccbc0576aff73fa2cd937bf7a6835111db6f3f","56":"be5e847dcdde786f8814ddfea39eac1df897b4609dee3756a3f4158ce25967a7","57":"81fbc2ca66fc14ea0eacca765692567a575f7a20a5db681b10f5a0ae9368bc38","61":"50faad38a901f04e4248879f23b22c241861cb86d58a766b132859316ed2781e","64":"f732d5bfcf54a754409b29f3db22048d353e17691fcf299ccbd72f9ac67044b6","67":"b2a774768fe3ea5f7c20f3d05c6f6eda361625e94c44f7b6eef6f67693a71c61","75":"078cc142b9535d37d56f1bd7903da46aeab17446d765d1824119dc04cd9b47b5","80":"a53c1f28f0911a9b27e2f56a107fc8746843f0fc128cb447ba03dc09410f3011","82":"2b6d2683f5bbcd5f8e974c8656323e68d7ee313a2544e8c971a82c2f70f7a3a7","87":"60cf66e082bbcf86a8d57f69ea418de4033da5a1af00fe24c702a393fe38a89b","88":"a56a5b3a38db70bfa205e185deccb775d3ec77ceadb2c98ef8bea4863c0f82cd","89":"6b6cb552c789b2c953d6dc6e7e0de54e6fdfb3bc5334d30cec13360945e25409","98":"7b572004aeda0145b8e2c7d00bed54228080fea476b82a5a6dabb386c8b33903","100":"35d95ab1e2ef8633681bae3f9a87d36a0e8ab052f565485e1b6b157e768ba60f"};
  for (const n of Object.keys(R21).map(Number)) {
    const old = n < 15 ? 3 : n === 15 ? 5 : 7; // the digit a link made on that level said before R21
    const d = decode(`${old}l${n}-5-c3`, bb);
    must(d && sha(boardOf(n, d.rev || 2)) === (n === 14 ? OLD14_S1 : OLD21[n]), `old token ${old} L${n} opens the board it was made on`); // L14: a token 3 link is the schedule-1 board, which differs from the rev-8 one in its meta
    if (n === 14) for (const r of [5, 7]) must(sha(boardOf(14, r)) === OLD21[14], `old token ${r} L14 opens the rev-8 board`);
    must(sha(boardOf(n, 8)) === OLD21[n], `L${n}: a rev-8 link opens the rev-8 board`);
    const code = shortCode({ n, b: 5, k: 'l', m: 'chain', g: 3, rev: R25[n] || R27[n] ? 9 : linkRev(n) });
    const d9 = decode(code, bb);
    must(code === `9l${n}-5-c3` && d9?.rev === 9 && JSON.stringify(boardOf(n, d9.rev)) === JSON.stringify(R21[n]()) && sha(boardOf(n, 9)) !== OLD21[n], `a new L${n} link (token 9) opens the R21 board: ${code}`);
  }
  // every other level: the same board and the same link digit on rev 8 and 9
  for (const n of [1, 2, 3, 8, 9, 13, 21, 31, 50, 53, 60, 86, 101, 120]) must(sha(boardOf(n, 9)) === sha(boardOf(n, 8)) && linkRev(n) !== 9, `L${n} is unchanged by R21`);
  must(linkRev(9) === 8 && linkRev(101) === 8, 'R21 leaves the R14 levels alone');
}
// All 100 board tokens issued by f54fbc4 before the two-digit prefix, including
// the levels that used an older schedule. Pin the boards and their metadata together.
{
  const prev = '7773777387333999999977779777797777777779977777979799779997779779779777777797777979777799977777777979';
  const before = [];
  for (let n = 1; n <= 100; n++) {
    const d = decode(`${prev[n - 1]}l${n}-5-c3`, base);
    const old = boardOf(n, d.rev);
    before.push([n, d.rev, old]);
    const rev = linkRev(n);
    must(rev === (R27[n] ? 11 : R25[n] ? 10 : d.rev), `L${n} share revision ${rev}`);
    const board = boardOf(n);
    // L8 and L12 still share rev 3, which predates the shape and fold fields in meta.
    const previous = n === 8 || n === 12 ? boardOf(n, 9) : old;
    must((sha(board) !== sha(previous)) === !!(R25[n] || R27[n]), `L${n} change list`);
    if (rev < 10) continue;
    const spec = { n, b: 5, k: 'l', m: 'chain', g: 3, rev, i: 'abc123', r: 'xyz987', pg: 2, nm: 'Deniz' };
    const qr = qrCode(spec);
    must(shortCode(spec) === `${rev}l${n}-5-c3-abc123`, `L${n} two-digit short code`);
    must(qrMatrix('https://longcat-746.pages.dev/?c=' + qr).version <= 4, `L${n} compact reply QR`);
    for (const code of [encode(spec), qr.toUpperCase()]) {
      const current = decode(code, bb);
      must(current?.rev === rev && current.r === spec.r && current.pg === 2 && sha(boardOf(current.n, current.rev)) === sha(board), `L${n} rev ${rev} reply`);
    }
  }
  must(sha(before) === '85d1f2ef4bed21b1f62b9147092538ea258bfd10f0b049a64199002f56d9dec7', 'pre-R25 campaign links keep all 100 boards');
  // R27: the rev 10 boards (every link made before the set pieces) and the set pieces themselves, byte for byte
  must(sha(Array.from({ length: 100 }, (_, i) => boardOf(i + 1, 10))) === '7198a37e65c70d3a5c25957f36d2d564842f11ac069e9c155a339e0800b3fc37', 'rev 10 links keep all 100 boards');
  must(sha(Object.values(R27).map((f) => f())) === '5fe1aeb6e3c6269b4292eff74f3e83a208069322a56192f90645b9c19f298406', 'the R27 set pieces never change under a shared link');
  for (const prefix of ['0', '01', '09', '010', '12', '99', '100']) {
    must(decode(prefix + 'l24-5-c3', base) === null, `reject invalid revision ${prefix}`);
  }
}
must(decode(s2.toUpperCase(), base)?.i === 'ab12cd', 'a typed (capitalised) core still decodes');
must(decode('2d4-5-s0', base)?.m === 'seats' && decode('2d4-5-s0', base).g === 0 && decode('2d4-5-s0', base).k === 'd', 'daily no-park core');
must(decode('2r9-5-t123', base)?.g === 123, 'time core');
// R11 fix round 2: the QR's compact reply context: still lower-case and typeable, decodes to the same reply as the link
{
  const rp = { n: 13, b: 5, k: 'l', m: 'chain', g: 4, i: 'zz9k01', r: 'ab12cd', pg: 3, rd: 3, nm: 'Ana' };
  const q = qrCode(rp);
  must(q === '3l13-5-c4-zz9k01-r3-ab12cd', 'qr code ' + q);
  const dq = decode(q, base);
  must(dq && dq.r === 'ab12cd' && dq.pg === 3 && dq.i === 'zz9k01' && dq.g === 4, 'qr reply round trip ' + JSON.stringify(dq));
  const dl = decode(encode(rp), base);
  must(dl && dl.r === dq.r && dl.pg === dq.pg, 'qr and link carry the same reply');
  must(decode(q + '-3', base)?.rd === 3, 'a round after the reply decodes');
  must(qrCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 4, i: 'zz9k01' }) === shortCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 4, i: 'zz9k01' }), 'a first dare: the qr is the short core');
  must(decode('3l13-5-c4-zz9k01-r99-ab12cd', base)?.pg === 8, 'qr reply target clamped');
  must(decode('3l13-5-c4-zz9k01-r3-<x>', base) === null, 'hostile qr reply refused');
  must(decode(q.toUpperCase(), base)?.r === 'ab12cd', 'a capitalised qr reply still decodes');
  // on the production address a reply QR stays at version 4 (the size the 360 px read was tuned for) up to a 3-digit level
  for (const n of [13, 130]) {
    const v = qrMatrix('https://longcat-746.pages.dev/?c=' + qrCode({ ...rp, n })).version;
    must(v <= 4, `reply QR version on the production address, level ${n}: ${v}`);
  }
  // R12: the printed code (the clip / card show the QR's code without the scheme) typed or pasted into Friend Results
  // decodes to the same reply as the link; codeOf finds the code in a link, the printed address or the share text
  const printed = 'longcat-746.pages.dev/?c=' + q;
  for (const s of [printed, 'https://' + printed + '#x', ' ' + q.toUpperCase() + ' ', 'Ana dared you: https://' + printed, 'https://longcat-746.pages.dev/?c=' + encode(rp), q.slice(0, 13) + ' ' + q.slice(13)]) {
    const dt = decode(codeOf(s), base);
    must(dt && dt.r === dl.r && dt.pg === dl.pg && dt.i === 'zz9k01' && dt.n === 13 && dt.g === 4, 'typed code imports the reply: ' + s + ' ' + JSON.stringify(dt));
  }
  for (const s of ['', null, 'hello', '<script>alert(1)</script>', 'https://evil.example/?c=3l13-5-c4-zz9k01-r3-<x>', 'x'.repeat(500)]) must(decode(codeOf(s), base) === null, 'typed junk refused ' + String(s).slice(0, 30));
  const tc = decode(codeOf('?c=3L13-9-C99-zz9k01-R99-ab12cd'), base);
  must(tc && tc.b === 7 && tc.g === 8 && tc.pg === 8, 'typed code clamped like the link ' + JSON.stringify(tc));
}
must(decode('2l2-5-c2m', base)?.x === 1, 'match flag on the core');
const full = encode({ n: 13, b: 5, k: 'l', m: 'chain', g: 4, nm: 'Deniz', i: 'qq11', r: 'ab12cd', pg: 3, th: [{ nm: 'Ana', v: 3 }], rd: 2 });
must(full.startsWith('3l13-5-c4-qq11.') && full.length < 160 && /^[A-Za-z0-9_.-]+$/.test(full), 'full v2 link ' + full);
const fd = decode(full, base);
must(fd && fd.nm === 'Deniz' && fd.r === 'ab12cd' && fd.pg === 3 && fd.rd === 2 && fd.th.length === 1 && fd.th[0].nm === 'Ana' && fd.th[0].v === 3, 'v2 round trip ' + JSON.stringify(fd));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const hostile = decode('2l13-9-c99m-ab12cd.' + b64({ nm: '<b>Mallorymallorymallory', r: 'x/y', pg: 50, th: [[1, 99], ['<i>', 'x'], ['A', 1], ['B', 2], ['C', 3], ['D', 4]], rd: 1e9, z: 'junk' }), base);
must(hostile && hostile.b === 7 && hostile.g === 8 && hostile.x === 1 && !/[<>]/.test(hostile.nm) && hostile.nm.length <= 12 && !('r' in hostile), 'v2 clamps core + drops a bad reply ' + JSON.stringify(hostile));
must(hostile && hostile.th.length <= 3 && hostile.th.every((e) => e.v >= 2 && e.v <= 8 && !/[<>]/.test(e.nm)) && hostile.rd === 99, 'thread + round clamped ' + JSON.stringify(hostile && hostile.th));
must(decode('2l13-5-c3.zzzz', base)?.n === 13, 'a mangled tail still plays the board');
must(decode('2l13-5-c3.' + b64([1, 2]), base)?.th === undefined, 'array extras ignored');
for (const x of ['2', '2x13-5-c3', '2l13-5-q3', '2l-5-c3', '2l13-5-c3-ABCDEFGHIJ', '2l1234-5-c3', 'eyJ2.Ijox', '2l13-5-c3 ', '2l13-5-c3..x' + 'y'.repeat(400)])
  must(decode(x, base) === null, 'v2 refuse ' + x.slice(0, 24));
must(decode('2l13-1-s9', base).b === 5 && decode('2l13-5-s9', base).g === 5, 'v2: never fewer seats, seats goal within the bench');
must(decode('2l13-5-t1', base).g === 30, 'v2 time floor');
must(judge('chain', 4, 5) === 'beat' && judge('chain', 4, 4) === 'tie' && judge('chain', 4, 3) === 'miss', 'judge chain');
must(judge('seats', 2, 1) === 'beat' && judge('seats', 2, 3) === 'miss', 'judge seats');
must(judge('time', 250, 249) === 'beat' && judge('time', 250, 260) === 'miss', 'judge time');
must(cleanName('  a\u0000b  ') === 'ab', 'control chars');
// R26: a daily dare carries its day (the paint puddles); other kinds and hostile values drop it
must(decode(encode({ n: 31, b: 5, k: 'd', m: 'seats', g: 2, dy: 20442 }), base)?.dy === 20442, 'daily dare day round trip');
must(!('dy' in decode(encode({ n: 31, b: 5, k: 'l', m: 'seats', g: 2, dy: 20442 }), base)), 'no day on a level dare');
must(!('dy' in decode('3d31-5-s2.' + raw({ dy: 'x' }), base)) && decode('3d31-5-s2.' + raw({ dy: 1e12 }), base).dy === 1e6, 'hostile day dropped or clamped');
must(!('dy' in decode('3d31-5-s2.' + raw({ dy: null }), base)), 'a null day is no day (not day 0)');
// R27 (qa/codex-r26-rescore.md P1 2): the typed code and the QR carry the paint day too, so every share form plays the
// painted board; an R26 link (day in the extras only) and an older core without a day still decode
{
  const dd = { n: 31, b: 5, k: 'd', m: 'seats', g: 2, dy: 20800, i: 'ab12cd', r: 'zz9k01', pg: 3, rev: 10 };
  const sc = shortCode(dd);
  must(sc === '10d31-5-s2pg1s-ab12cd', 'daily short code with its day ' + sc);
  for (const code of [sc, sc.toUpperCase(), qrCode(dd), encode(dd)]) must(decode(code, base)?.dy === 20800, 'paint day in ' + code);
  must(qrCode(dd) === sc && decode(encode(dd), base)?.r === 'zz9k01', 'a painted daily reply QR keeps the day (the link keeps the reply)');
  must(decode(qrCode({ ...dd, dy: undefined }), base)?.r === 'zz9k01', 'an unpainted daily reply QR keeps its reply context');
  must(decode('10d31-5-s2-ab12cd.' + raw({ dy: 20800 }), base)?.dy === 20800, 'an R26 link: the day from the extras');
  must(!('dy' in decode('10d31-5-s2-ab12cd', base)), 'an old core: no day, no paint');
  must(!('dy' in decode('10l31-5-s2pg1s', base)) && shortCode({ ...dd, k: 'l' }) === '10l31-5-s2-ab12cd', 'no day on a level dare');
  must(decode('10d31-5-s2pzzzzz', base) === null, 'an overlong day is refused');
  must(qrMatrix('https://longcat-746.pages.dev/?c=' + qrCode({ ...dd, n: 130 })).version <= 4, 'a painted daily reply QR stays at version 4');
}
for (const [n, g] of [['Ana', "Ana'nın"], ['Ali', "Ali'nin"], ['Murat', "Murat'ın"], ['Gül', "Gül'ün"], ['Oğuz', "Oğuz'un"], ['Elif', "Elif'in"]]) must(trGenitive(n) === g, 'tr genitive ' + n + ' ' + trGenitive(n));

// R11: the QR on the clip's end card. Two matrices must equal a reference encoder's (node-qrcode 1.5.4, byte mode,
// level M, the same mask), hashed row by row; the auto mask, a dare link's size and the no-fit case
const qrHash = (q) => { let s = ''; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) s += q.get(x, y) ? '1' : '0'; return createHash('sha256').update(s).digest('hex'); };
const q1 = qrMatrix('https://example.github.io/long-cat-out/?c=2l13-5-c3-ab12cd', 5);
must(q1 && q1.version === 4 && qrHash(q1) === '31bb6470e867527c6395c01af7d5b7f72048d5e581fc523ac8a70d73b7472e7c', 'qr v4 matrix');
const q2 = qrMatrix('https://example.github.io/long-cat-out/?c=' + 'q'.repeat(120), 2);
must(q2 && q2.version === 9 && qrHash(q2) === '9d42762f71b7518e66be522b0b66496ba682609b53f5f55d723abbe2d036b53b', 'qr v9 matrix (two block sizes, version bits)');
const qa = qrMatrix('https://example.github.io/long-cat-out/?c=2l13-5-c3m-ab12cd');
must(qa && qa.size <= 33, 'a dare link fits a 33-module code ' + (qa && qa.size));
must(qrMatrix('z'.repeat(300)) === null, 'qr: too long is refused');

if (bad.length) { console.error('check-dare FAILED:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('check-dare ok');
