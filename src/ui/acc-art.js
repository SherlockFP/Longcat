// Accessory art (R23): hand-made inline SVG in the game's felt style (soft shapes, warm colours, a navy outline, one small
// highlight). Every piece is drawn in a 100 x 100 box; data/acc.js ay says which line of the art lands on the resident's slot point.
// Looks good from 24 to 40 px: few, bold shapes. data/acc.js says which slot and how big; accSvg(id) -> an <svg> string.
import { HD, HEAD } from '../../data/cafe-life.js';
import { SLOT, ACCS } from '../../data/acc.js';

const N = '#1d2b53';
const O = `stroke="${N}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const hl = (x, y, rx, ry, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="#fff" opacity=".55"/>`;
const star = (cx, cy, R, r, fill) => {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const k = i % 2 ? r : R; p.push(`${(cx + Math.cos(a) * k).toFixed(1)} ${(cy + Math.sin(a) * k).toFixed(1)}`); }
  return `<path d="M${p.join('L')}Z" fill="${fill}" ${O}/>`;
};
const flower = (cx, cy, r, c) => `<g ${O} stroke-width="2">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(cx + Math.cos((a * Math.PI) / 180) * r).toFixed(1)}" cy="${(cy + Math.sin((a * Math.PI) / 180) * r).toFixed(1)}" r="${r * 0.9}" fill="${c}"/>`).join('')}<circle cx="${cx}" cy="${cy}" r="${r * 0.7}" fill="#ffd23f"/></g>`;

const ART = {
  party_hat: `<path d="M50 8 L80 93 Q50 101 20 93 Z" fill="#ff7aa8" ${O}/><circle cx="40" cy="62" r="5" fill="#ffe27a"/><circle cx="57" cy="44" r="4.5" fill="#ffe27a"/><circle cx="62" cy="76" r="5" fill="#ffe27a"/><circle cx="50" cy="9" r="8" fill="#ffe27a" ${O}/>${hl(43, 40, 3, 11, 12)}`,
  bow: `<path d="M50 52 C34 18 4 26 8 52 C4 80 34 84 50 52Z" fill="#ff6b8b" ${O}/><path d="M50 52 C66 18 96 26 92 52 C96 80 66 84 50 52Z" fill="#ff6b8b" ${O}/><circle cx="50" cy="52" r="10" fill="#e2476b" ${O}/>${hl(24, 42, 5, 9, -30)}`,
  star_clips: `${star(32, 62, 24, 11, '#ffd23f')}${star(72, 34, 15, 7, '#ffb52e')}${hl(26, 54, 3, 5, -25)}`,
  bell_collar: `<path d="M6 30 Q50 64 94 30 L94 48 Q50 82 6 48Z" fill="#e2476b" ${O}/><circle cx="50" cy="72" r="15" fill="#ffd23f" ${O}/><path d="M36 76 H64" stroke="${N}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="82" r="3" fill="${N}"/>${hl(44, 64, 4, 6, 20)}`,
  sunhat: `<ellipse cx="50" cy="78" rx="48" ry="16" fill="#f3c978" ${O}/><path d="M24 78 Q22 38 50 38 Q78 38 76 78 Q50 88 24 78Z" fill="#f3c978" ${O}/><path d="M24 68 Q50 78 76 68 L76 78 Q50 88 24 78Z" fill="#66b36b" ${O}/>${hl(40, 52, 4, 8, 15)}`,
  flower_crown: `<path d="M6 74 Q50 38 94 74" fill="none" stroke="#3f9a52" stroke-width="7" stroke-linecap="round"/><ellipse cx="38" cy="58" rx="9" ry="5" transform="rotate(-22 38 58)" fill="#66b36b" ${O}/><ellipse cx="62" cy="58" rx="9" ry="5" transform="rotate(22 62 58)" fill="#66b36b" ${O}/>${flower(50, 53, 10, '#ff8a3d')}${flower(26, 62, 9, '#ff6b8b')}${flower(74, 62, 9, '#fff3b0')}${flower(10, 72, 6, '#ffd23f')}${flower(90, 72, 6, '#ff6b8b')}`,
  bandana: `<path d="M5 24 Q50 44 95 24 Q92 54 50 96 Q8 54 5 24Z" fill="#e04a4a" ${O}/><circle cx="40" cy="48" r="4" fill="#fff"/><circle cx="62" cy="46" r="4" fill="#fff"/><circle cx="50" cy="68" r="4" fill="#fff"/>${hl(24, 34, 3, 7, -50)}`,
  scarf: `<path d="M4 28 Q50 56 96 28 L96 48 Q50 76 4 48Z" fill="#d9533d" ${O}/><path d="M62 58 L86 52 L92 96 L70 98Z" fill="#d9533d" ${O}/><path d="M64 70 L89 65 M66 82 L91 78" stroke="#ffe2a8" stroke-width="5" stroke-linecap="round"/><path d="M14 40 Q50 64 86 40" fill="none" stroke="#ffe2a8" stroke-width="4" stroke-linecap="round" opacity=".9"/>`,
  beret: `<path d="M6 74 Q4 30 52 24 Q96 26 94 70 Q50 86 6 74Z" fill="#7a5cc9" ${O}/><path d="M52 24 L56 12" stroke="${N}" stroke-width="5" stroke-linecap="round"/><path d="M6 74 Q50 88 94 70" fill="none" stroke="#5a3fae" stroke-width="5"/>${hl(32, 46, 4, 10, 40)}`,
  headphones: `<path d="M12 62 Q12 24 50 24 Q88 24 88 62" fill="none" stroke="${N}" stroke-width="12" stroke-linecap="round"/><path d="M12 62 Q12 24 50 24 Q88 24 88 62" fill="none" stroke="#5dc8d8" stroke-width="6" stroke-linecap="round"/><rect x="3" y="48" width="24" height="38" rx="11" fill="#ff8a3d" ${O}/><rect x="73" y="48" width="24" height="38" rx="11" fill="#ff8a3d" ${O}/><rect x="9" y="56" width="9" height="22" rx="4" fill="#ffd2a8"/><rect x="82" y="56" width="9" height="22" rx="4" fill="#ffd2a8"/>`,
  round_glasses: `<circle cx="27" cy="52" r="21" fill="#bfe9ff" fill-opacity=".35" stroke="#b5651d" stroke-width="5"/><circle cx="73" cy="52" r="21" fill="#bfe9ff" fill-opacity=".35" stroke="#b5651d" stroke-width="5"/><path d="M47 48 Q50 42 53 48" fill="none" stroke="#b5651d" stroke-width="5" stroke-linecap="round"/><path d="M6 46 L0 40 M94 46 L100 40" stroke="#b5651d" stroke-width="5" stroke-linecap="round"/>${hl(19, 44, 3, 6, 30)}${hl(65, 44, 3, 6, 30)}`,
  chef_hat: `<path d="M26 94 L22 62 C4 60 4 28 28 28 C30 8 70 8 72 28 C96 28 96 60 78 62 L74 94 Z" fill="#fff8ec" ${O}/><path d="M40 62 V90 M52 62 V90 M64 62 V90" stroke="#e6d9c2" stroke-width="3" stroke-linecap="round"/><path d="M23 70 H77" stroke="${N}" stroke-width="3" stroke-linecap="round"/>${hl(38, 30, 5, 3, -20)}`,
  crown: `<path d="M10 90 L6 28 L30 54 L50 14 L70 54 L94 28 L90 90 Z" fill="#ffd23f" ${O}/><path d="M10 74 H90 V90 H10 Z" fill="#f0a81a" ${O}/><circle cx="50" cy="60" r="6" fill="#e2476b" ${O}/><circle cx="26" cy="82" r="3.5" fill="#5dc8d8"/><circle cx="74" cy="82" r="3.5" fill="#5dc8d8"/><circle cx="50" cy="82" r="3.5" fill="#e2476b"/>${hl(32, 40, 3, 8, 30)}`,
  wizard_hat: `<path d="M54 4 Q70 10 70 40 L82 74 Q98 78 98 90 Q50 104 2 90 Q2 78 18 74 L38 42 Q40 10 54 4Z" fill="#4b3fa8" ${O}/><path d="M18 74 Q50 88 82 74" fill="none" stroke="#ffd23f" stroke-width="6"/>${star(46, 52, 9, 4, '#ffd23f')}<circle cx="62" cy="34" r="4" fill="#ffd23f"/>${hl(52, 26, 3, 9, 8)}`,
};

export const accSvg = (id, cls = '') => (ART[id] ? `<svg class="accsvg ${cls}" viewBox="0 0 100 100" aria-hidden="true">${ART[id]}</svg>` : '');
export const hasArt = (id) => !!ART[id];
export const silhouette = (id) => (ART[id] ? `<svg class="accsvg sil" viewBox="0 0 100 100" aria-hidden="true"><g opacity=".28">${ART[id].replace(/fill="(?!none)[^"]*"/g, 'fill="#1d2b53"').replace(/stroke="[^"]*"/g, 'stroke="#1d2b53"').replace(/fill-opacity="[^"]*"/g, '')}</g></svg>` : '');

// the overlay on a resident sprite: left / top / width in % of the sprite box, from its head anchor (data/cafe-life.js HD)
export function placeAcc(resId, id) {
  const a = ACCS.find((x) => x.id === id);
  if (!a) return null;
  const [cx, cy, w] = HD[resId] || HEAD;
  const [sx, sy] = SLOT[a.slot];
  const wid = w * a.w;
  return { left: (cx + (sx + (a.dx || 0)) * w) * 100, top: (cy + (sy + (a.dy || 0)) * w - (a.ay / 100) * wid) * 100, width: wid * 100 }; // the svg is square: its top = the slot point minus ay
}
// the overlay element for a guest button: a full-box span (so it follows the sprite's own reaction animations) holding the svg
export function accOverlay(resId, id) {
  const p = placeAcc(resId, id);
  if (!p) return null;
  const s = document.createElement('span');
  s.className = 'acc7';
  s.setAttribute('aria-hidden', 'true');
  s.dataset.acc = id;
  s.innerHTML = accSvg(id);
  const v = s.firstChild;
  v.style.cssText = `left:${p.left.toFixed(1)}%;top:${p.top.toFixed(1)}%;width:${p.width.toFixed(1)}%;transform:translateX(-50%)`;
  return s;
}
