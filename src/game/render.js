// Drawing primitives: arc-length paths, patterned cat bodies, head sprites.
import { IMG, TONE, FACES } from './assets.js';
import { NAVY, COLOR_PAL, MYSTERY_PAL } from './breeds.js';

export function shade(hex, f, asHex = false) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  if (asHex) return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
// a colour u of the way from hex a to hex b (opaque: nested layers never darken where they overlap)
const mixHex = (a, b, u) => {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((x >> sh) & 255) * (1 - u) + ((y >> sh) & 255) * u);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

// ---- arc-length path ----
// sharp right-angle corners become round bends (radius ~ half a cell) so bodies read as soft curvy cats
function roundCorners(pts) {
  const out = [pts[0]];
  const idx = [0];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
    if (!l1 || !l2 || Math.abs(Math.atan2(cr, dot)) < 0.5) { idx.push(out.length); out.push(b); continue; }
    const r = Math.min(l1, l2) * 0.5;
    const p0 = [b[0] + (a[0] - b[0]) * (r / l1), b[1] + (a[1] - b[1]) * (r / l1)];
    const p1 = [b[0] + (c[0] - b[0]) * (r / l2), b[1] + (c[1] - b[1]) * (r / l2)];
    idx.push(out.length + 4);
    // a true quarter circle: centre q, from p0 to p1 (a quadratic bends tighter in the middle and pinches a fat body)
    const q = [p0[0] + p1[0] - b[0], p0[1] + p1[1] - b[1]];
    for (let k = 0; k <= 8; k++) {
      const t = (k / 8) * (Math.PI / 2), cs = Math.cos(t), sn = Math.sin(t);
      out.push([q[0] + (p0[0] - q[0]) * cs + (p1[0] - q[0]) * sn, q[1] + (p0[1] - q[1]) * cs + (p1[1] - q[1]) * sn]);
    }
  }
  idx.push(out.length);
  out.push(pts[pts.length - 1]);
  return { out, idx };
}

export function makePath(pts) {
  let idx = null;
  if (pts.length > 2) ({ out: pts, idx } = roundCorners(pts));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // marks[k] = arc length of the k-th input vertex (cell centre), kept true after corner rounding
  return { pts, cum, len: cum[cum.length - 1], marks: idx ? idx.map((i) => cum[i]) : cum };
}

// point + unit tangent at arc length s (clamped)
export function sample(path, s) {
  const { pts, cum } = path;
  s = Math.max(0, Math.min(path.len, s));
  let i = 1;
  while (i < pts.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i];
  const segLen = cum[i] - cum[i - 1] || 1;
  const u = (s - cum[i - 1]) / segLen;
  return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tx: (b[0] - a[0]) / segLen, ty: (b[1] - a[1]) / segLen };
}

function strokeSlice(ctx, path, a, b) {
  const { pts, cum } = path;
  const p0 = sample(path, a);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  for (let i = 0; i < pts.length; i++) if (cum[i] > a + 0.01 && cum[i] < b - 0.01) ctx.lineTo(pts[i][0], pts[i][1]);
  const p1 = sample(path, b);
  ctx.lineTo(p1.x + 0.001, p1.y);
  ctx.stroke();
}

// ---- the plush body's silhouette (r27) ----
// one fat width along the whole cat, easing down to 88% only round the rump
export const RUMP = 0.2; // the rump sits this far (cells) up from the tail cell's centre: the curled tail fits behind it
const rumpAt = (a, b, c) => a + Math.min(c * RUMP, (b - a) * 0.3);
const prof = (s, a, c) => { const u = Math.max(0, Math.min(1, (s - a) / (c * 0.7))); return 0.88 + 0.12 * u * (2 - u); };
// The outline as points [x, y, nx, ny, lit, hw] (on the edge, outward normal, how much it faces the light from the upper
// right, half width): down one flank from the head, round the rump, up the other flank. Every fur layer is built on it
function hull(path, a, b, c, w, step = Math.max(1.5, w * 0.08)) {
  const a1 = rumpAt(a, b, c), A = [], B = [], cap = [];
  const at = (x, y, nx, ny, hw) => [x + nx * hw, y + ny * hw, nx, ny, (nx - ny) * 0.707, hw];
  for (let s = a1; ; s += step) {
    const q = Math.min(s, b), p = sample(path, q), hw = (w / 2) * prof(q, a1, c);
    A.push(at(p.x, p.y, p.ty, -p.tx, hw));
    B.push(at(p.x, p.y, -p.ty, p.tx, hw));
    if (q >= b) break;
  }
  const p = sample(path, a1), hw = (w / 2) * prof(a1, a1, c), t0 = Math.atan2(-p.tx, p.ty), n = Math.ceil((Math.PI * hw) / step);
  for (let i = 1; i < n; i++) { const t = t0 - (Math.PI * i) / n; cap.push(at(p.x, p.y, Math.cos(t), Math.sin(t), hw)); }
  const e = A.reverse().concat(cap, B);
  e.end = sample(path, b);
  return e;
}
// the closed outline, grown by `grow` px
function outline(e, grow = 0) {
  const P = new Path2D();
  for (const [x, y, nx, ny] of e) P.lineTo(x + nx * grow, y + ny * grow);
  const t = Math.atan2(e.end.ty, e.end.tx);
  P.arc(e.end.x, e.end.y, e[0][5] + grow, t + Math.PI / 2, t - Math.PI / 2, true); // under the head
  P.closePath();
  return P;
}
export const bodyShape = (path, a, b, c, w, grow = 0) => outline(hull(path, a, b, c, w), grow);

// ---- shapes ----
export function heart(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.fill();
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}
function cloud(ctx, x, y, r) {
  ctx.beginPath();
  for (const [dx, dy, q] of [[-0.72, 0.2, 0.42], [-0.22, -0.2, 0.56], [0.36, -0.08, 0.48], [0.8, 0.24, 0.38], [0.05, 0.2, 0.44]]) {
    ctx.moveTo(x + (dx + q) * r, y + dy * r);
    ctx.arc(x + dx * r, y + dy * r, q * r, 0, Math.PI * 2);
  }
  ctx.fill();
}
function diamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.72, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.72, y);
  ctx.closePath();
  ctx.fill();
}
export function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ---- body ----
// r27: one plush animal. The body wears the head art's needle felt: the same fur and marking colours, a fine fibre
// grain, a fuzzy edge, felt markings with a little thickness, and one soft light from the upper right.
const CREAM = '#fbe6d2'; // the head art's paws

// a tile of tiny felt fibres, light and dark (made once), drawn at one tile px per device px
let fibre = null;
function fibres(ctx) {
  if (!fibre) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    let r = 11;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (const [col, n, lw] of [['rgba(70,10,20,0.045)', 1300, 1.3], ['rgba(255,250,235,0.06)', 1400, 1.1], ['rgba(70,10,20,0.07)', 900, 0.7], ['rgba(255,250,235,0.10)', 900, 0.7]]) {
      g.strokeStyle = col;
      g.lineWidth = lw;
      for (let i = 0; i < n; i++) {
        const x = rnd() * 128, y = rnd() * 128, t = rnd() * Math.PI * 2, l = 1.5 + rnd() * 3, k = (rnd() - 0.5) * 3;
        const dx = Math.cos(t) * l, dy = Math.sin(t) * l;
        for (const ox of x + dx > 122 ? [0, -128] : x + dx < 6 ? [0, 128] : [0]) for (const oy of y + dy > 122 ? [0, -128] : y + dy < 6 ? [0, 128] : [0]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(x + ox + dx / 2 - dy * 0.15 * k, y + oy + dy / 2 + dx * 0.15 * k, x + ox + dx, y + oy + dy);
          g.stroke();
        }
      }
    }
    fibre = cv;
  }
  const pat = ctx.createPattern(fibre, 'repeat');
  const k = 1 / (Math.abs(ctx.getTransform().a) || 1);
  pat.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  return pat;
}

// short fur sticking out all round the outline, combed toward the tail; the lit upper-right edge is a lighter shade
function fuzz(ctx, e, w, col, lit) {
  const step = Math.max(0.7, w * 0.026), half = e.length / 2;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.55, w * 0.02);
  const P = [new Path2D(), new Path2D()];
  for (let i = 1, k = 0; i < e.length; i++) {
    const [ax, ay, nx, ny, l] = e[i - 1], [bx, by] = e[i], d = Math.hypot(bx - ax, by - ay) || 1, sg = i < half ? 1 : -1;
    const ux = ((bx - ax) / d) * sg, uy = ((by - ay) / d) * sg; // toward the rump on both flanks
    for (let t = 0; t < d; t += step, k++) {
      const h = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1, len = w * (0.01 + 0.036 * h * h), q = len * (0.3 + 1.6 * ((h * 7) % 1));
      const x = ax + ((bx - ax) * t) / d, y = ay + ((by - ay) * t) / d, o = P[l > 0.5 ? 1 : 0];
      o.moveTo(x - nx * w * 0.03, y - ny * w * 0.03);
      o.lineTo(x + nx * len + ux * q, y + ny * len + uy * q);
    }
  }
  ctx.strokeStyle = col; ctx.stroke(P[0]);
  ctx.strokeStyle = lit; ctx.stroke(P[1]);
}

// The tail grows out of the rump and curls round one hip, inside its own cell: thick, fuzzy, with a cream tip.
// tailRoot = where it turns when it wags.
export function tailRoot(path, a, b, c) {
  const p = sample(path, rumpAt(a, b, c));
  return { x: p.x - p.tx * c * 0.2, y: p.y - p.ty * c * 0.2, p };
}
function drawTail(ctx, path, a, b, o, rim) {
  const { pal, c } = o;
  const k = o.w / (c * 0.8); // a kitten's tail is as small as the rest of it
  const { x, y, p } = tailRoot(path, a, b, c);
  const sg = (o.seed || 0) % 2 ? 1 : -1;
  // local frame: u = back from the root, v = toward the hip it curls round (cells)
  const at = (u, v) => [x + (-p.tx * u - p.ty * sg * v) * c * k, y + (-p.ty * u + p.tx * sg * v) * c * k];
  const A = [[-0.02, -0.12], [0.3, -0.14], [0.33, 0.3], [0.02, 0.37]];
  const N = 14, P = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, m = 1 - t, q = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
    P.push(at(q.reduce((z, e, j) => z + e * A[j][0], 0), q.reduce((z, e, j) => z + e * A[j][1], 0)));
  }
  const wid = (i) => c * k * (0.15 + 0.07 * Math.sin((Math.PI * Math.min(1, (i / N) * 1.25)) / 1.3));
  const run = (col, i0, i1, f, g, dx = 0, dy = 0) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = i0; i < i1; i += o.lite ? 0.6 : 0.25) {
      const j = Math.floor(i), e = i - j, [ax, ay] = P[j], [bx, by] = P[Math.min(N, j + 1)], r = (wid(i) * f) / 2 + g;
      const px = ax + (bx - ax) * e + dx, py = ay + (by - ay) * e + dy;
      ctx.moveTo(px + r, py);
      ctx.arc(px, py, r, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  const tip = 9.6;
  if (!o.lite) run('rgba(60,30,10,0.22)', 0, N, 1, 1.4, -c * 0.02, c * 0.035);
  run(rim, 0, N, 1, 0.9);
  if (!o.lite) { // fuzzy: hairs combed toward the tip
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.5, c * 0.018);
    for (const [col, i0, i1] of [[rim, 2, tip], ['#dcb9a0', tip, N]]) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      for (let i = i0; i < i1; i += 0.16) {
        const j = Math.floor(i), [ax, ay] = P[j], [bx, by] = P[j + 1], d = Math.hypot(bx - ax, by - ay) || 1;
        const tx = (bx - ax) / d, ty = (by - ay) / d, px = ax + (bx - ax) * (i - j), py = ay + (by - ay) * (i - j), r = wid(i) / 2, l = c * k * (0.015 + 0.03 * (((i * 100) % 7) / 7));
        for (const e of [-1, 1]) { ctx.moveTo(px - ty * e * r, py + tx * e * r); ctx.lineTo(px - ty * e * (r + l) + tx * l, py + tx * e * (r + l) + ty * l); }
      }
      ctx.stroke();
    }
  }
  const lx = c * k * 0.012, ly = -c * k * 0.016;
  run(mixHex(pal.base, pal.deep, 0.3), 0, tip + 0.6, 1, 0);
  run(CREAM, tip, N, 1, 0);
  for (const [f, u] of o.lite ? [[0.6, 0.2]] : [[0.76, 0], [0.5, 0.25], [0.25, 0.55]]) {
    run(mixHex(pal.base, pal.light, u), 0.4, tip + 0.3, f, 0, lx, ly * (2 - f));
    run(mixHex(CREAM, '#ffffff', 0.3 + u), tip + 0.3, N - 0.4, f, 0, lx, ly * (2 - f));
  }
}

// two cream hind paws peeking out beside the rump, toes back
function hindPaws(ctx, path, a, b, c, w) {
  const s = rumpAt(a, b, c), p = sample(path, s + c * 0.04), k = w / (c * 0.8);
  for (const sg of [-1, 1]) {
    ctx.save();
    ctx.translate(p.x - p.ty * sg * w * 0.5, p.y + p.tx * sg * w * 0.5);
    ctx.rotate(Math.atan2(-p.ty, -p.tx) - sg * 0.35);
    const oval = (col, g, dx = 0) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(dx, 0, c * k * 0.17 + g, c * k * 0.12 + g, 0, 0, Math.PI * 2); ctx.fill(); };
    oval('rgba(60,30,10,0.18)', 2.2);
    oval('#a96f5a', 0.8);
    oval('#f3c9b5', 0);
    oval('#fff0e4', -c * k * 0.022, c * k * 0.008);
    ctx.strokeStyle = 'rgba(170,110,90,0.7)';
    ctx.lineWidth = Math.max(0.7, c * k * 0.022);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const e of [-0.035, 0.035]) { ctx.moveTo(c * k * 0.09, e * c * k); ctx.lineTo(c * k * 0.15, e * c * k * 1.2); }
    ctx.stroke();
    ctx.restore();
  }
}

// felt markings, anchored to the body (from the rump), whole and upright like the ones on the head: one big mark on
// the back, then a pair of small ones on the flanks. Every breed keeps its own pattern (colour is never the only cue)
const MARK = { dots: [disc, 0.17, 0.1], hearts: [heart, 0.21, 0.12], stars: [star, 0.27, 0.14], clouds: [cloud, 0.21, 0.12], spots: [disc, 0.2, 0.09], diamonds: [diamond, 0.27, 0.15] };
function markings(ctx, path, a, b, o) {
  const { pal, w, c } = o;
  const a1 = rumpAt(a, b, c), end = Math.max(a1 + c * 0.2, b - c * 0.68); // the head covers the rest
  const paint = (dx, dy, col) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = ctx.strokeStyle = col;
    if (pal.pat === 'stripes') {
      let i = 0;
      for (let s = a1 - w * 0.12; s < b - c * 0.3; s += c * 0.27, i++) { // tabby bands wrapping the back, thick on the spine
        const p = sample(path, s), hw = w * 0.56, nx = -p.ty, ny = p.tx, th = w * (i % 2 ? 0.085 : 0.14), bow = w * 0.16;
        const q = (n, f) => [p.x + nx * hw * n + p.tx * f, p.y + ny * hw * n + p.ty * f];
        ctx.beginPath();
        ctx.moveTo(...q(-1, -bow));
        ctx.quadraticCurveTo(...q(0, bow + th), ...q(1, -bow));
        ctx.quadraticCurveTo(...q(0, bow - th), ...q(-1, -bow));
        ctx.fill();
      }
    } else if (pal.pat === 'zigzag') { // one bold zigzag down the back
      ctx.lineWidth = w * 0.16;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'butt';
      ctx.beginPath();
      let j = 0;
      for (let s = a1 - c * 0.12; s < b - c * 0.1; s += c * 0.27, j++) {
        const p = sample(path, s), q0 = sample(path, s - c * 0.25), q1 = sample(path, s + c * 0.25);
        const off = (j % 2 ? 1 : -1) * w * (0.11 + 0.12 * Math.max(0, q0.tx * q1.tx + q0.ty * q1.ty)); // calmer round a bend, where the teeth would bunch up
        ctx.lineTo(p.x - p.ty * off, p.y + p.tx * off);
      }
      ctx.stroke();
    } else if (pal.pat === 'qmark') {
      ctx.font = `700 ${w * 0.62}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let s = a1 + c * 0.15; s < end; s += c * 0.52) { const p = sample(path, s); ctx.fillText('?', p.x, p.y + w * 0.03); }
    } else {
      const [fn, big, small] = MARK[pal.pat];
      let i = 0;
      const n = Math.round((end - a1 - c * 0.12) / (c * 0.4)), gap = n ? (end - a1 - c * 0.12) / n : 0; // whole marks from rump to shoulders
      for (; i <= n; i++) {
        const p = sample(path, a1 + c * 0.12 + i * gap), sd = (i >> 1) % 2 ? 1 : -1;
        const put = (off, r) => fn(ctx, p.x - p.ty * off * w, p.y + p.tx * off * w, w * r);
        if (i % 2 === 0) put(sd * 0.05, big);
        else { put(-0.27, small); put(0.27, small * 1.1); }
      }
    }
    ctx.restore();
  };
  if (!o.lite) paint(-w * 0.012, w * 0.035, mixHex(pal.base, pal.deep, 0.75)); // the felt has thickness
  paint(0, 0, pal.mark);
}

// A few small accents along the body spline, under the breed's markings. Still cats are baked (perf.js), so the
// golden sheen and the sparkles cost nothing per frame.
function drawFur(ctx, path, a, b, c, w, skin) {
  const span = b - a - c * 0.32;
  if (span <= 0) return;
  const swirl = skin === 'skin_candy';
  const gold = skin === 'skin_golden';
  if (gold) { // a gold-leaf sheen along the lit ridge of the back
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,84,0.8)';
    ctx.lineWidth = w * 0.09;
    ctx.beginPath();
    for (let q = a; q <= a + span; q += w * 0.12) {
      const p = sample(path, q), k = (p.ty + p.tx) * 0.17 * w;
      ctx.lineTo(p.x + p.ty * k, p.y - p.tx * k);
    }
    ctx.stroke();
    ctx.restore();
  }
  const count = Math.min(9, Math.ceil(span / (c * (swirl ? 0.52 : 0.29))));
  const stars = []; // four-point sparkles: every other one on gold, every third on galaxy
  ctx.fillStyle = gold ? '#ffd23f' : swirl ? 'rgba(255,249,248,0.95)' : '#f4f2ff';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const p = sample(path, a + span * (i + 0.5) / count);
    const sp = !swirl && i % (gold ? 2 : 3) === 1;
    const off = w * (gold ? (sp ? 0.2 : -0.31) : (i % 2 ? 0.24 : -0.22));
    const x = p.x - p.ty * off, y = p.y + p.tx * off;
    if (sp) stars.push(x, y);
    else if (swirl) {
      const dx = p.tx * w * 0.17, dy = p.ty * w * 0.17;
      ctx.moveTo(x - dx, y - dy);
      ctx.quadraticCurveTo(x + dy, y - dx, x + dx, y + dy);
      ctx.quadraticCurveTo(x + dy * 0.3, y - dx * 0.3, x - dx, y - dy);
    } else {
      const r = w * (gold ? 0.075 : i % 3 === 0 ? 0.07 : 0.045);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  if (!stars.length) return;
  const r = w * (gold ? 0.17 : 0.14);
  ctx.fillStyle = gold ? '#fffbe8' : '#ffe45c';
  ctx.beginPath();
  for (let i = 0; i < stars.length; i += 2) {
    const x = stars[i], y = stars[i + 1];
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r * 0.8, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r * 0.8, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
  }
  ctx.fill();
}

// o: { pal (COLOR_PAL entry), c (cell px), w (body width px), alpha, glow, seed, run (leg phase or null), wag (tail
// angle), lite (a cat in flight: no fibres or fuzz) }
// o.part (perf bakes, src/game/perf.js): 'body' = no shadow, no tail; 'still' = no shadow; 'tail' / 'glow' = only that
export function drawBody(ctx, path, a, b, o) {
  const { pal, w, c } = o;
  const al = o.alpha ?? 1, len = b - a, lite = !!o.lite;
  const rim = mixHex(pal.base, pal.deep, 0.8);
  ctx.save();
  ctx.globalAlpha = al;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (o.glow) {
    ctx.fillStyle = `rgba(255,214,59,${0.35 + 0.35 * o.glow})`;
    ctx.fill(bodyShape(path, a, b, c, w, c * (0.12 + 0.08 * o.glow)));
  }
  const tail = () => {
    if (len < c * 0.45) return;
    ctx.save();
    if (o.wag) { const r = tailRoot(path, a, b, c); ctx.translate(r.x, r.y); ctx.rotate(o.wag * 0.3); ctx.translate(-r.x, -r.y); }
    drawTail(ctx, path, a, b, o, rim);
    ctx.restore();
  };
  if (o.part === 'glow' || o.part === 'tail') { if (o.part === 'tail') tail(); ctx.restore(); return; }
  const e = hull(path, a, b, c, w, lite ? w * 0.18 : undefined), sil = outline(e);
  if (!o.part) { // soft contact shadow, down-left of the one warm light
    ctx.translate(-c * 0.05, c * 0.07);
    ctx.fillStyle = 'rgba(60,30,10,0.24)';
    ctx.fill(outline(e, 1.5));
    ctx.translate(c * 0.05, -c * 0.07);
  }

  // little legs (behind the body) while sprinting: they stick out past the fur and swing
  if (o.run != null && len > c * 0.6) {
    let k = 0;
    for (const s of len > c * 1.3 ? [a + c * 0.42, b - c * 0.5] : [b - c * 0.45]) {
      k++;
      const p = sample(path, s);
      const nx = -p.ty, ny = p.tx;
      for (const sg of [-1, 1]) {
        const ph = Math.sin(o.run + k * 1.7 + (sg > 0 ? Math.PI : 0));
        const fx = p.x + nx * sg * w * 0.56 + p.tx * (ph - 0.4) * c * 0.24;
        const fy = p.y + ny * sg * w * 0.56 + p.ty * (ph - 0.4) * c * 0.24;
        for (const [col, lw] of [[rim, w * 0.27 + 2], [pal.base, w * 0.27]]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(fx, fy);
          ctx.stroke();
        }
        ctx.fillStyle = CREAM;
        disc(ctx, fx, fy, w * 0.125);
      }
    }
  } else if (len > c * 0.6) hindPaws(ctx, path, a, b, c, w);

  if (!lite) fuzz(ctx, e, w, mixHex(pal.base, pal.deep, 0.45), pal.base);
  ctx.fillStyle = rim;
  ctx.fill(outline(e, 0.7));
  ctx.fillStyle = mixHex(pal.base, pal.deep, 0.5);
  ctx.fill(sil);
  ctx.save();
  ctx.clip(sil);
  // volume. Every point of the back knows how its two flanks face the light, so the ridge of light and the shaded
  // underside slide round a bend the way they do on a real plush
  const a1 = rumpAt(a, b, c), spine = [];
  for (let s = a1, st = w * (lite ? 0.18 : 0.09); ; s += st) {
    const p = sample(path, Math.min(s, b)), k = (p.ty + p.tx) * 0.15 * w;
    spine.push([p.x, p.y, p.ty * k, -p.tx * k]);
    if (s >= b) break;
  }
  const N = lite ? 4 : 9;
  for (let k = 1; k <= N; k++) {
    const u = k / N, v = Math.min(1, u * 1.5); // u: 0 edge .. 1 ridge
    ctx.strokeStyle = v < 1 ? mixHex(pal.base, pal.deep, 0.5 * (1 - v) * (1 - v)) : mixHex(pal.base, pal.light, 0.75 * (u * 3 - 2));
    ctx.lineWidth = w * (1 - 0.82 * u);
    ctx.beginPath();
    for (const [x, y, dx, dy] of spine) ctx.lineTo(x + dx * u, y + dy * u);
    ctx.stroke();
  }
  // soft bands along the edge that faces away (dir -1) or toward the light (1), as wide as the edge is turned
  const band = (dir, col, ws, alpha) => {
    ctx.fillStyle = col;
    ctx.globalAlpha = al * alpha;
    for (const f of ws) {
      ctx.beginPath();
      for (const [x, y, nx, ny] of e) ctx.lineTo(x + nx, y + ny);
      for (let i = e.length - 1; i >= 0; i--) {
        const [x, y, nx, ny, lit] = e[i], r = w * f * Math.max(-1 / (w * f), Math.min(1, lit * dir * 1.5));
        ctx.lineTo(x - nx * r, y - ny * r);
      }
      ctx.fill();
    }
    ctx.globalAlpha = al;
  };
  const under = lite ? [0.2] : [0.4, 0.33, 0.26, 0.19, 0.12, 0.06];
  band(-1, pal.deep, under, lite ? 0.24 : 0.1);
  if (pal.skin) drawFur(ctx, path, a1, b, c, w, pal.skin);
  markings(ctx, path, a, b, o);
  if (!lite) band(-1, pal.deep, under.slice(2), 0.08); // the markings turn away with the fur
  band(1, mixHex(pal.light, '#ffffff', 0.4), lite ? [0.09] : [0.17, 0.12, 0.08, 0.045], lite ? 0.35 : 0.16);
  if (!lite) {
    ctx.fillStyle = fibres(ctx);
    ctx.fill(sil);
  }
  if (len > c * 0.6) { // the head rests on the shoulders
    const p = sample(path, b), hr = w * 0.6;
    const hx = p.x - c * 0.04, hy = p.y + c * 0.07;
    const gr = ctx.createRadialGradient(hx, hy, hr * 0.75, hx, hy, hr * 1.35);
    gr.addColorStop(0, pal.deep + '88');
    gr.addColorStop(1, pal.deep + '00');
    ctx.fillStyle = gr;
    ctx.fillRect(hx - hr * 1.4, hy - hr * 1.4, hr * 2.8, hr * 2.8);
  }
  ctx.restore();
  if (o.part !== 'body') tail();
  ctx.restore();
}

// Two white front paws peeking out under the chin, on the side the cat faces. (ux, uy) = facing.
export function drawPaws(ctx, x, y, ux, uy, hs, alpha = 1) {
  const pos = Math.abs(ux) >= Math.abs(uy)
    ? [[Math.sign(ux) * 0.1, 0.4], [Math.sign(ux) * 0.36, 0.36]]
    : uy > 0 ? [[-0.17, 0.44], [0.17, 0.44]] : [[-0.3, 0.36], [0.3, 0.36]];
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [px, py] of pos) {
    const cx = x + px * hs, cy = y + py * hs;
    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.ellipse(cx, cy, hs * 0.13, hs * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.ellipse(cx, cy, hs * 0.1, hs * 0.073, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = Math.max(1, hs * 0.018);
    ctx.lineCap = 'round';
    for (const t of [-0.033, 0.033]) {
      ctx.beginPath();
      ctx.moveTo(cx + t * hs, cy - hs * 0.01);
      ctx.lineTo(cx + t * hs, cy + hs * 0.05);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Expression overlays on the head art (all heads share one face layout: eyes at (+-0.17, 0.05), mouth under the nose).
// mood: 0 excited (the art as is), 1 content (^ ^ and a small w mouth), 2 smug (half lids, smirk), 3 sleepy (heavy lids, tiny mouth)
const EYE_X = 0.17, EYE_Y = 0.05;
function eyePatch(ctx, size, ex, fur, top) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ex * size, EYE_Y * size, size * 0.125, size * 0.135, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = fur;
  ctx.fillRect(ex * size - size * 0.2, EYE_Y * size - size * 0.2, size * 0.4, (top + 0.2 - EYE_Y) * size);
  ctx.restore();
}
function mouthPatch(ctx, size, muzzle) {
  ctx.fillStyle = muzzle;
  ctx.beginPath();
  ctx.ellipse(0, size * 0.265, size * 0.13, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
}
function drawMood(ctx, size, mood, tone, wink) {
  const fur = tone.fur, muzzle = tone.muzzle;
  ctx.strokeStyle = NAVY;
  ctx.fillStyle = NAVY;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = Math.max(1.5, size * 0.035);
  ctx.lineWidth = lw;
  const eyes = [-EYE_X, EYE_X];
  if (mood === 1 || wink) {
    for (const ex of eyes) {
      if (wink && mood !== 1 && ex < 0) continue;
      eyePatch(ctx, size, ex, fur, 0.2);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(ex * size, (EYE_Y + 0.06) * size, size * 0.075, 1.15 * Math.PI, 1.85 * Math.PI); // happy ^
      ctx.stroke();
    }
  } else if (mood === 2 || mood === 3) {
    const lid = mood === 2 ? 0.045 : 0.085;
    for (const ex of eyes) {
      eyePatch(ctx, size, ex, fur, lid);
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath();
      if (mood === 2) {
        ctx.moveTo(ex * size - size * 0.115, lid * size);
        ctx.quadraticCurveTo(ex * size, (lid + 0.035) * size, ex * size + size * 0.115, lid * size);
      } else ctx.arc(ex * size, (lid - 0.05) * size, size * 0.11, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }
  if (mood === 1) {
    mouthPatch(ctx, size, muzzle);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(-size * 0.04, size * 0.2, size * 0.04, 0.1 * Math.PI, 0.95 * Math.PI);
    ctx.moveTo(size * 0.08, size * 0.2);
    ctx.arc(size * 0.04, size * 0.2, size * 0.04, 0.05 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (mood === 2) {
    mouthPatch(ctx, size, muzzle);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-size * 0.07, size * 0.215);
    ctx.quadraticCurveTo(size * 0.02, size * 0.25, size * 0.09, size * 0.19);
    ctx.stroke();
  } else if (mood === 4) {
    // worried (fail card): droopy lids sloping down to the outside, a wobbly frown and a sweat drop
    for (const ex of eyes) {
      eyePatch(ctx, size, ex, fur, -0.02);
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      const s = Math.sign(ex);
      ctx.moveTo(ex * size - s * size * 0.1, -0.05 * size);
      ctx.lineTo(ex * size + s * size * 0.12, 0.0 * size);
      ctx.stroke();
      ctx.beginPath(); // brow, inner end raised
      ctx.moveTo(ex * size - s * size * 0.1, -0.13 * size);
      ctx.lineTo(ex * size + s * size * 0.1, -0.08 * size);
      ctx.stroke();
    }
    mouthPatch(ctx, size, muzzle);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-size * 0.08, size * 0.27);
    ctx.quadraticCurveTo(-size * 0.04, size * 0.22, 0, size * 0.25);
    ctx.quadraticCurveTo(size * 0.04, size * 0.22, size * 0.08, size * 0.27);
    ctx.stroke();
    ctx.fillStyle = '#7fd3ff';
    ctx.lineWidth = Math.max(1.2, lw * 0.7);
    ctx.beginPath();
    const dx = size * 0.33, dy = -size * 0.2, r = size * 0.055;
    ctx.moveTo(dx, dy - r * 2.2);
    ctx.quadraticCurveTo(dx + r * 1.2, dy - r * 0.2, dx, dy + r);
    ctx.quadraticCurveTo(dx - r * 1.2, dy - r * 0.2, dx, dy - r * 2.2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 3) {
    mouthPatch(ctx, size, muzzle);
    ctx.fillStyle = '#e0607a';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.225, size * 0.03, size * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = lw * 0.8;
    ctx.stroke();
  }
}

// Head sprite of a carrier color, upright (small lean only). o: { blink 0..1, twitch radians, mood 0..3, wink }
// r7 felt heads (happy / sleepy / cheeky, paws baked in): the variant comes from the cat id, a blink shows the sleepy face
export function head7(colorIdx, v = 0, blink = 0) {
  if (colorIdx < 0) return IMG.head7_mystery || null;
  const pal = COLOR_PAL[colorIdx];
  if (!pal) return null;
  const f = blink > 0.5 ? 'sleepy' : FACES[((v % 3) + 3) % 3];
  return IMG[`r7/cat_head_${pal.name}_${f}`] || null;
}

export function drawHead(ctx, colorIdx, x, y, ang, size, alpha = 1, o = null) {
  const pal = colorIdx < 0 ? MYSTERY_PAL : COLOR_PAL[colorIdx];
  const h7 = head7(colorIdx, o && o.v != null ? o.v : 0, o && o.blink);
  if (h7) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(ang + (o && o.twitch ? o.twitch : 0));
    const d = size * 1.16; // the felt heads carry their paws: a hair bigger than the v2 heads
    ctx.fillStyle = 'rgba(60,30,10,0.22)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.06, size * 0.18, size * 0.46, size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(h7, -d / 2, -d / 2, d, d);
    ctx.restore();
    return;
  }
  const im = colorIdx < 0 ? IMG.head_mystery : IMG['v2/head_' + pal.name];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(ang + (o && o.twitch ? o.twitch : 0));
  ctx.fillStyle = 'rgba(20,40,70,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.1, size * 0.4, size * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  if (im) ctx.drawImage(im, -size / 2, -size / 2, size, size);
  else {
    ctx.fillStyle = pal.base;
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const tone = TONE[colorIdx];
  if (im && tone && tone.fur && o && (o.mood || o.wink) && !(o.blink > 0.5)) drawMood(ctx, size, o.mood || 0, tone, o.wink);
  if (o && o.blink > 0) {
    // eyelids: a fur-colored patch over each eye with a closed-eye curve
    const fur = (tone && tone.fur) || pal.base;
    for (const ex of [-EYE_X, EYE_X]) {
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(1, o.blink * 1.6);
      eyePatch(ctx, size, ex, fur, 0.2);
      ctx.restore();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = Math.max(1.5, size * 0.035);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex * size, 0.02 * size, size * 0.085, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A round badge with a color's fur pattern (carrier corner): colour-blind players match by pattern too.
export function drawPatBadge(ctx, pal, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = pal.base;
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.mark;
  ctx.strokeStyle = pal.mark;
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 0.2;
  const m = r * 0.5;
  switch (pal.pat) {
    case 'stripes':
      for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(k * r, -m); ctx.lineTo(k * r, m); ctx.stroke(); }
      break;
    case 'zigzag':
      ctx.beginPath(); ctx.moveTo(-m, m * 0.6); ctx.lineTo(-m * 0.4, -m * 0.6); ctx.lineTo(m * 0.4, m * 0.6); ctx.lineTo(m, -m * 0.6); ctx.stroke();
      break;
    case 'dots': disc(ctx, -m * 0.5, -m * 0.3, r * 0.2); disc(ctx, m * 0.5, m * 0.1, r * 0.2); disc(ctx, -m * 0.1, m * 0.55, r * 0.17); break;
    case 'hearts': heart(ctx, 0, 0, r * 0.45); break;
    case 'stars': star(ctx, 0, 0, r * 0.62); break;
    case 'clouds': cloud(ctx, 0, 0, r * 0.5); break;
    case 'spots': disc(ctx, -m * 0.4, -m * 0.35, r * 0.26); disc(ctx, m * 0.5, m * 0.3, r * 0.2); break;
    case 'qmark': ctx.font = `700 ${r * 1.3}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, r * 0.06); break;
    default: diamond(ctx, 0, 0, r * 0.66);
  }
  ctx.restore();
}

// small chevron that shows which way a cat exits. ang: direction in radians (0 = right).
export function drawChevron(ctx, x, y, ang, size, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.4, -size * 0.6);
  ctx.lineTo(size * 0.4, 0);
  ctx.lineTo(-size * 0.4, size * 0.6);
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = size * 0.62;
  ctx.stroke();
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = size * 0.32;
  ctx.stroke();
  ctx.restore();
}

export function drawArrow(ctx, x, y, ang, size, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffd43b';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.55);
  ctx.lineTo(size * 0.5, 0);
  ctx.lineTo(size * 0.18, 0);
  ctx.lineTo(size * 0.18, size * 0.5);
  ctx.lineTo(-size * 0.18, size * 0.5);
  ctx.lineTo(-size * 0.18, 0);
  ctx.lineTo(-size * 0.5, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawPaw(ctx, x, y, s, alpha, color = 'rgba(120,70,30,0.55)') {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.15, s * 0.28, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.3, -0.18], [-0.1, -0.35], [0.1, -0.35], [0.3, -0.18]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, s * 0.1, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- mechanics art (all procedural) ----
const ptsRound = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
};

const ptsRoundAdd = (ctx, x, y, w, h, r) => (ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h));

// "?" bubble over a hidden mystery cat
export function drawQuestion(ctx, x, y, size, pop = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#fff6e5';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = NAVY;
  ctx.font = `700 ${size * 0.72}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

// small round count badge (dog zzz counter, thaw counter)
export function drawBadge(ctx, x, y, r, text, fill = '#7c5cff') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${r * 1.15}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text), 0, r * 0.06);
  ctx.restore();
}

// Frost over a frozen cat: a thin see-through ice coat (about 30% white) with a crisp rim, so the cat's own colour
// and pattern stay fully readable and the player can plan carriers around it. A few glints, a bigger cap on the head.
// crack 0..1: a chipped coat keeps a crack (1), a bonk flashes one that fades.
export function drawIce(ctx, path, a, b, w, c, head, hs, crack = 0, alpha = 1, tint = null) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const pts = [];
  for (const m of path.marks || []) if (m >= a - 0.5 && m <= b + 0.5) pts.push(sample(path, m));
  if (!pts.length) pts.push(sample(path, b));
  const half = c * 0.47;
  const H = Math.max(hs * 0.56, half);
  const cube = (x, y, r) => ptsRoundAdd(ctx, x - r, y - r, r * 2, r * 2, r * 0.38);
  const shape = () => {
    ctx.beginPath();
    for (const p of pts) cube(p.x, p.y, half);
    cube(head.x, head.y, H);
  };
  // one union fill so overlaps never double the frost
  shape();
  ctx.fillStyle = 'rgba(232,247,255,0.3)';
  ctx.fill();
  if (tint) { // the ice takes on the cat's colour, so a cat under 4 cubes still reads at a glance
    ctx.save();
    ctx.globalAlpha = alpha * 0.3;
    ctx.fillStyle = tint;
    ctx.fill();
    ctx.restore();
  }
  // soft inner frost along the rim only (the middle stays clear)
  ctx.save();
  ctx.clip();
  shape();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = c * 0.16;
  ctx.stroke();
  ctx.restore();
  shape();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(70,150,210,0.95)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // glints: one on the head cap, one on every other cell
  const all = [[head.x, head.y, H]].concat(pts.filter((_, k) => k % 2 === 0).map((p) => [p.x, p.y, half]));
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineCap = 'round';
  all.forEach(([x, y, r]) => {
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.66, y - r * 0.2);
    ctx.lineTo(x - r * 0.66, y - r * 0.62);
    ctx.lineTo(x - r * 0.2, y - r * 0.62);
    ctx.stroke();
  });
  if (crack > 0) {
    ctx.globalAlpha = alpha * Math.min(1, crack);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(head.x + H * 0.2, head.y - H * 0.95);
    ctx.lineTo(head.x - H * 0.06, head.y - H * 0.45);
    ctx.lineTo(head.x + H * 0.26, head.y - H * 0.1);
    ctx.lineTo(head.x - H * 0.04, head.y + H * 0.4);
    ctx.moveTo(head.x - H * 0.06, head.y - H * 0.45);
    ctx.lineTo(head.x - H * 0.5, head.y - H * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; // white halo, then the dark crack: reads on any fur colour
    ctx.lineWidth = Math.max(4, hs * 0.11);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,70,120,0.95)';
    ctx.lineWidth = Math.max(2, hs * 0.055);
    ctx.stroke();
  }
  ctx.restore();
}

// Yarn ball: pink wound ball with a loose thread. rot in radians.
export function drawYarn(ctx, x, y, r, rot = 0, alpha = 1) {
  const art = IMG['v2/obst_yarn'];
  if (art) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20,40,70,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.45, r * 0.95, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(rot);
    const d = r * 2.75;
    try { ctx.filter = 'grayscale(1) brightness(1.3) contrast(1.1)'; } catch (e) { /* older engines keep the art colour */ } // no cat is white-grey: the ball never reads as a pink cat
    ctx.drawImage(art, -d / 2, -d / 2 - r * 0.05, d, d);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,40,70,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.28, r * 0.95, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(rot);
  // thread
  ctx.lineCap = 'round';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = r * 0.34;
  ctx.beginPath();
  ctx.moveTo(r * 0.7, r * 0.55);
  ctx.bezierCurveTo(r * 1.35, r * 0.7, r * 1.1, r * 1.2, r * 1.5, r * 1.05);
  ctx.stroke();
  ctx.strokeStyle = '#ff5c93';
  ctx.lineWidth = r * 0.18;
  ctx.stroke();
  // ball
  ctx.fillStyle = '#ff6b9a';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(2.5, r * 0.17);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineWidth = r * 0.13;
  for (const [k, col] of [[-0.55, '#ff9fc0'], [0.0, '#e0407a'], [0.55, '#ff9fc0']]) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * (0.5 + k * 0.5 + 0.35), k * 1.3 + 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.17, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Sleeping (or awake) dog over two cells. a,b = centres of its two cells, c = cell size.
// o: { asleep, breathe 0..1, bob px, alpha, flip }
export function drawDog(ctx, ax, ay, bx, by, c, o = {}) {
  const asleep = o.asleep !== false;
  const al = o.alpha ?? 1;
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + (o.bob || 0);
  const ang = Math.atan2(by - ay, bx - ax);
  const br = 1 + 0.035 * (o.breathe || 0);
  const art = IMG['v2/obst_puppy'];
  if (art) {
    // sprite is a sleeping puppy lying left-to-right: keep it upright on rows, lay it down on columns
    ctx.save();
    ctx.globalAlpha = al;
    ctx.translate(mx, my);
    ctx.fillStyle = 'rgba(20,40,70,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, c * 0.32, c * 0.95, c * 0.38, ang, 0, Math.PI * 2);
    ctx.fill();
    const vert = Math.abs(by - ay) > Math.abs(bx - ax);
    ctx.rotate(vert ? (by > ay ? -Math.PI / 2 : Math.PI / 2) : 0);
    if (!vert && ax > bx) ctx.scale(-1, 1);
    if (!asleep) ctx.translate(0, -c * 0.06);
    const d = c * 2.15;
    ctx.drawImage(art, -d / 2, -d / 2, d * (1 / br), d * br);
    // awake: the sprite sleeps, so open eyes (and a yawn) are drawn over its closed ones, in sprite space
    if (o.eyes) {
      for (const [ex, ey] of [[-0.129, -0.033], [0.066, -0.04]]) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = NAVY;
        ctx.lineWidth = Math.max(1.5, d * 0.014);
        ctx.beginPath();
        ctx.ellipse(ex * d, ey * d, d * 0.042, d * 0.05 * o.eyes, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = NAVY;
        ctx.beginPath();
        ctx.ellipse(ex * d + d * 0.006, ey * d + d * 0.006, d * 0.024, d * 0.03 * o.eyes, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        disc(ctx, ex * d + d * 0.014, ey * d - d * 0.008, d * 0.008);
      }
    }
    if (o.yawn > 0) {
      ctx.fillStyle = NAVY;
      ctx.beginPath();
      ctx.ellipse(-0.012 * d, 0.085 * d, d * 0.03, d * 0.045 * o.yawn, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8fa3';
      ctx.beginPath();
      ctx.ellipse(-0.012 * d, 0.1 * d, d * 0.018, d * 0.022 * o.yawn, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.globalAlpha = al;
  ctx.translate(mx, my);
  ctx.fillStyle = 'rgba(20,40,70,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, c * 0.3, c * 1.0, c * 0.4, ang, 0, Math.PI * 2);
  ctx.fill();
  // body: a fat pill along the two cells
  ctx.save();
  ctx.rotate(ang);
  ctx.scale(1, br);
  ctx.fillStyle = '#d9a066';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(3, c * 0.075);
  ptsRound(ctx, -c * 0.9, -c * 0.36, c * 1.8, c * 0.72, c * 0.36);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b97a3c';
  ptsRound(ctx, -c * 0.3, -c * 0.34, c * 0.52, c * 0.3, c * 0.15);
  ctx.fill();
  ctx.fillStyle = '#fff6e5';
  ptsRound(ctx, c * 0.12, c * 0.08, c * 0.6, c * 0.2, c * 0.1);
  ctx.fill();
  // tail nub
  ctx.fillStyle = '#d9a066';
  ctx.beginPath();
  ctx.arc(c * 0.93, -c * 0.06, c * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // head at the first cell end, upright face
  const hx = (ax - mx) * 1.25;
  const hy = (ay - (ay + by) / 2) * 1.25 - c * 0.1;
  ctx.translate(hx, hy);
  ctx.fillStyle = '#e8b27a';
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(3, c * 0.075);
  for (const sg of [-1, 1]) {
    ctx.fillStyle = '#9a5f2a';
    ctx.beginPath();
    ctx.ellipse(sg * c * 0.31, -c * 0.08 + (asleep ? c * 0.08 : 0), c * 0.14, c * 0.24, sg * (asleep ? 0.2 : 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#e8b27a';
  ctx.beginPath();
  ctx.arc(0, 0, c * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff6e5';
  ctx.beginPath();
  ctx.ellipse(0, c * 0.1, c * 0.17, c * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.beginPath();
  ctx.ellipse(0, c * 0.05, c * 0.06, c * 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(2, c * 0.05);
  ctx.lineCap = 'round';
  for (const sg of [-1, 1]) {
    if (asleep) {
      ctx.beginPath();
      ctx.arc(sg * c * 0.12, -c * 0.07, c * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else {
      ctx.fillStyle = NAVY;
      ctx.beginPath();
      ctx.arc(sg * c * 0.12, -c * 0.07, c * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export const FONT = '"Fredoka","Baloo 2",ui-rounded,"Segoe UI",system-ui,sans-serif';
