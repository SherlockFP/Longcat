// Image loader. A missing file resolves to null and the renderer falls back to a procedural shape.
import { assetUrl, COLOR_PAL } from './breeds.js';

// r7 head variants: one per cat id so heads on a board are never all the same face
export const FACES = ['happy', 'sleepy', 'cheeky'];

// R26 perf: only the art the board draws. The r1/v2 heads, kittens, carriers, cushion and teal tile were fallbacks for
// missing r7 art (procedural shapes cover that case too) and cost ~450 KB before the first board could take a tap
const NAMES = [
  'stars.webp', 'v2/obst_puppy.webp', 'v2/obst_yarn.webp',
  // round 7: the sunny boarding room (art-src/r7/assets.md)
  ...['bg_play_room', 'table_top', 'tile_ivory', 'tex_felt', 'belt_wood', 'bench_plank', 'cushion'].map((n) => `r7/${n}.webp`),
  ...COLOR_PAL.flatMap((c) => [`r7/carrier_${c.name}.webp`, `r7/carrier_${c.name}_shut.webp`, `r7/cat_curl_${c.name}.webp`,
    ...FACES.map((f) => `r7/cat_head_${c.name}_${f}.webp`)]),
];

export const IMG = {};

const load = (n) => new Promise((res) => {
  const im = new Image();
  im.onload = () => { IMG[n.replace(/\.\w+$/, '')] = im; res(); };
  im.onerror = () => res(); // missing art: the procedural fallback
  im.src = assetUrl(n);
});
// the carrier colour a file belongs to, -1 for the room and the props
const colorOf = (n) => COLOR_PAL.findIndex((c) =>
  [`r7/carrier_${c.name}.`, `r7/carrier_${c.name}_shut.`, `r7/cat_curl_${c.name}.`, `r7/cat_head_${c.name}_`].some((p) => n.startsWith(p)));
export let artDone = false; // every colour's art has settled
// R27 (qa/codex-r26-rescore.md P1 5): files of each colour not settled yet (1 each before loadAssets: nothing is ready),
// so a board whose colours have landed plays even while an unrelated colour's file still hangs
const pending = COLOR_PAL.map(() => 1);

// colors: the carrier colours of the first board, or null for everything up front. R26 perf: a new player's L1 is all
// orange, so its first tap waits for 16 files instead of 58; the other colours load right after (see artFor)
export function loadAssets(progress, colors = null) {
  pending.fill(0);
  for (const n of NAMES) if (colorOf(n) >= 0) pending[colorOf(n)]++;
  const one = (n) => load(n).then(() => { if (colorOf(n) >= 0) pending[colorOf(n)]--; });
  const first = NAMES.filter((n) => { const c = colorOf(n); return !colors || c < 0 || colors.includes(c); });
  const rest = NAMES.filter((n) => !first.includes(n));
  let ready = 0;
  return Promise.all(first.map((n) => one(n).then(() => progress?.(++ready / first.length)))).then(() => {
    makeMystery7();
    Promise.all(rest.map(one)).then(() => { artDone = true; makeMystery7(); allDone(); }); // after the first screen's art, never against it
  });
}

// the board's colours all have their art (or failed for good): it may draw and take taps
export const artFor = (board) => artDone || !board || board.cats.every((c) => c.color < 0 || !pending[c.color]);

// R26: every colour's art has settled. Art the first screen does not need (pack rooms) waits for it, so it never competes
// with the board's own; one-shot canvas previews drawn before it (shop, chest loot) redraw then
let allDone;
export const allArt = new Promise((r) => { allDone = r; });

// draw src through a CSS filter onto a fresh canvas; null when the engine has no canvas filters
function filtered(src, filter) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  if (!('filter' in g)) return null;
  g.filter = filter;
  g.drawImage(src, 0, 0);
  return c;
}

// r7 mystery head: the happy orange head in plain grey
function makeMystery7() {
  const src = IMG['r7/cat_head_orange_happy'];
  const c = src && filtered(src, 'grayscale(1) brightness(1.12) contrast(0.9)');
  if (c) IMG.head7_mystery = c;
}

// Fur and muzzle colours of the v2 heads (render.js drawHead fallback); R26: the v2 heads are no longer loaded, so it
// stays empty and the fallback draws its plain overlay colours
export const TONE = {};
