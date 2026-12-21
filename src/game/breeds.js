// Breed palettes (ASSETS.md) and sprite mapping.
export const HEAD_OF = {
  tabby: 'orange', ginger: 'ginger', tuxedo: 'black', calico: 'calico',
  siamese: 'siamese', gray: 'gray', black: 'black', cream: 'white',
};

// style: stripes | faint | patches | points | tux | plain
export const PALETTE = {
  tabby:   { base: '#f89529', stripe: '#cf4508', belly: '#f6d0b3', style: 'stripes' },
  ginger:  { base: '#ffb54a', stripe: '#f08a1c', belly: '#ffe3bd', style: 'faint' },
  tuxedo:  { base: '#2e2125', stripe: '#453336', belly: '#fffaf8', style: 'tux' },
  calico:  { base: '#f8e9de', stripe: '#f0861f', belly: '#fff6ee', accent: '#3d2924', style: 'patches' },
  siamese: { base: '#f2d3b5', stripe: '#8a4833', belly: '#fbe8d4', accent: '#5c2c1c', style: 'points' },
  gray:    { base: '#86747b', stripe: '#67555a', belly: '#e1cab8', style: 'stripes' },
  black:   { base: '#2e2125', stripe: '#453336', belly: '#58474b', style: 'plain' },
  cream:   { base: '#f3deb8', stripe: '#d9bb86', belly: '#fff3de', style: 'faint' },
  kitten_red:  { base: '#fcc17b', stripe: '#cfa272', belly: '#fadbbc', style: 'faint' },
  kitten_blue: { base: '#e3b887', stripe: '#ee9b43', belly: '#f7ddbf', style: 'faint' },
};

export const COLLARS = ['red', 'blue', 'green', 'purple'];
export const COLLAR = { red: '#e53935', blue: '#1e88e5', green: '#43a047', purple: '#8e44ad' };
// absolute in the browser: a relative url() set in a CSS custom property resolves against the built stylesheet
// in /assets/ (gave /assets/assets/... and missing art on the deployed build)
export const assetUrl = (name) =>
  typeof document !== 'undefined' ? new URL(`assets/${name}`, document.baseURI).href : `assets/${name}`;

// one fur color per carrier color (index = COLORS in core/board.js), r27: read off the head art, so the body, the head and
// the badges wear the same fur. deep: its shaded side. pat: stripes | zigzag | dots | hearts | stars | clouds | spots | diamonds
export const COLOR_PAL = [
  { name: 'orange', base: '#f98d2f', mark: '#c94f12', light: '#ffc27a', deep: '#b23c06', pat: 'stripes' },
  { name: 'blue', base: '#69b0ea', mark: '#2358b8', light: '#b4dcff', deep: '#1c54ac', pat: 'dots' },
  { name: 'pink', base: '#fb7f98', mark: '#cf2646', light: '#ffc0d0', deep: '#bb2456', pat: 'hearts' },
  { name: 'green', base: '#93cb45', mark: '#2c7a26', light: '#c9ee8a', deep: '#3c7d14', pat: 'zigzag' },
  { name: 'purple', base: '#9450c6', mark: '#ffc12e', light: '#cf9cf0', deep: '#4d1c94', pat: 'stars' },
  { name: 'mint', base: '#4fc6ad', mark: '#fdf3e2', light: '#a6f0de', deep: '#138069', pat: 'clouds' },
  { name: 'yellow', base: '#fdc331', mark: '#e8761a', light: '#ffe894', deep: '#d47408', pat: 'spots' },
  { name: 'red', base: '#df3634', mark: '#fdeed6', light: '#ff8f86', deep: '#8c0a22', pat: 'diamonds' },
];
// mystery cat: a neutral grey cat with dark question marks until a neighbour leaves (no hue, never reads as a colour)
export const MYSTERY_PAL = { name: 'mystery', base: '#a9aebb', mark: '#454c60', light: '#dfe2ea', deep: '#4c536b', pat: 'qmark' };
export const NAVY = '#1d2b53';
