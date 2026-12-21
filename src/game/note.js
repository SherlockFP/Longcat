// The little painted note a boarding cat sings. One sprite per colour, painted once; at most MAX in the air.
import { COLOR_PAL } from './breeds.js';

const S = 64, MAX = 6;
const sprites = [];

function sprite(color) {
  if (sprites[color]) return sprites[color];
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const pal = COLOR_PAL[color];
  const shape = () => { // an eighth note: head, stem, flag
    g.beginPath();
    g.ellipse(24, 46, 13, 10, -0.4, 0, Math.PI * 2);
    g.moveTo(31, 45);
    g.lineTo(31, 9);
    g.quadraticCurveTo(36, 8, 38, 12);
    g.bezierCurveTo(42, 19, 57, 20, 52, 37);
    g.bezierCurveTo(50, 28, 43, 26, 37, 25);
    g.lineTo(37, 45);
    g.closePath();
  };
  g.lineJoin = 'round';
  shape();
  g.lineWidth = 9;
  g.strokeStyle = '#fff8ea';
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = pal.deep;
  g.stroke();
  g.fillStyle = pal.base;
  g.fill();
  g.fillStyle = pal.light;
  g.beginPath();
  g.ellipse(20, 42, 5, 3, -0.5, 0, Math.PI * 2);
  g.fill();
  return (sprites[color] = cv);
}

export function pushNote(parts, x, y, cs, color, clock) {
  const notes = parts.filter((p) => p.kind === 'note');
  if (notes.length >= MAX) parts.splice(parts.indexOf(notes[0]), 1);
  const side = notes.length % 2 ? -1 : 1;
  // up and to the right of the mouth, clear of the carrier's n/3 tag
  parts.push({ kind: 'note', x: x + cs * (0.5 + side * 0.08), y, s: cs * 0.4, rise: cs * 0.7, side, color, delay: clock, life: 0.85, max: 0.85 });
}

export function drawNote(ctx, p) {
  const u = 1 - p.life / p.max;
  const s = p.s * Math.min(1, 0.5 + u * 4);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - u) * 2.2);
  ctx.translate(p.x + Math.sin(u * 5) * p.side * p.s * 0.22, p.y - p.rise * u * (2 - u));
  ctx.rotate(p.side * (0.12 + Math.sin(u * 6) * 0.14));
  ctx.drawImage(sprite(p.color), -s / 2, -s / 2, s, s);
  ctx.restore();
}
