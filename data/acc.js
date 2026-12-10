// Café accessories (R23): 14 silly hats and bits for the residents, in 4 sets. Art: src/ui/acc-art.js (inline SVG).
// slot: where it sits on a resident (head | ear | eyes | neck); w: its width as a fraction of the resident's head; ay: the art's
// y (0-100) that lands on the slot point; dx/dy: a nudge (fractions of the head). The per-resident head anchor lives in data/cafe-life.js (hd).
// rar: common | rare | epic. Drops: DROP below (src/game/acc.js); a duplicate pays DUP coins instead.
export const RARITY = ['common', 'rare', 'epic'];
export const DUP = { common: 8, rare: 20, epic: 40 };
export const FIRST = 'party_hat'; // the first boss chest of a new player always holds this one
export const SETS = [
  { id: 'party', name: { en: 'Party', tr: 'Parti' }, coins: 120 },
  { id: 'garden', name: { en: 'Garden', tr: 'Bahçe' }, coins: 120 },
  { id: 'cosy', name: { en: 'Cosy Winter', tr: 'Sıcacık Kış' }, coins: 150 },
  { id: 'fancy', name: { en: 'Fancy', tr: 'Şık' }, coins: 250 },
];
export const ACCS = [
  { id: 'party_hat', set: 'party', rar: 'common', slot: 'head', w: 0.5, ay: 93, dx: 0.02, name: { en: 'Party Hat', tr: 'Parti Şapkası' } },
  { id: 'bow', set: 'party', rar: 'common', slot: 'head', w: 0.38, ay: 52, dx: -0.35, name: { en: 'Big Bow', tr: 'Büyük Fiyonk' } },
  { id: 'star_clips', set: 'party', rar: 'rare', slot: 'head', w: 0.6, ay: 50, dx: -0.28, dy: 0.05, name: { en: 'Star Clips', tr: 'Yıldız Tokalar' } },
  { id: 'bell_collar', set: 'party', rar: 'rare', slot: 'neck', w: 0.95, ay: 45, name: { en: 'Bell Collar', tr: 'Çıngıraklı Tasma' } },
  { id: 'sunhat', set: 'garden', rar: 'common', slot: 'head', w: 1.05, ay: 78, dy: 0.06, name: { en: 'Sun Hat', tr: 'Hasır Şapka' } },
  { id: 'flower_crown', set: 'garden', rar: 'rare', slot: 'head', w: 1, ay: 56, dy: -0.1, name: { en: 'Flower Crown', tr: 'Çiçek Tacı' } },
  { id: 'bandana', set: 'garden', rar: 'common', slot: 'neck', w: 0.95, ay: 40, name: { en: 'Bandana', tr: 'Bandana' } },
  { id: 'scarf', set: 'cosy', rar: 'common', slot: 'neck', w: 1.05, ay: 44, name: { en: 'Woolly Scarf', tr: 'Yün Atkı' } },
  { id: 'beret', set: 'cosy', rar: 'common', slot: 'head', w: 0.95, ay: 72, dy: 0.06, name: { en: 'Beret', tr: 'Bere' } },
  { id: 'headphones', set: 'cosy', rar: 'rare', slot: 'ear', w: 1.1, ay: 66, name: { en: 'Headphones', tr: 'Kulaklık' } },
  { id: 'round_glasses', set: 'fancy', rar: 'rare', slot: 'eyes', w: 0.95, ay: 52, name: { en: 'Round Glasses', tr: 'Yuvarlak Gözlük' } },
  { id: 'chef_hat', set: 'fancy', rar: 'rare', slot: 'head', w: 0.58, ay: 92, dy: 0.02, name: { en: 'Chef Hat', tr: 'Aşçı Şapkası' } },
  { id: 'crown', set: 'fancy', rar: 'epic', slot: 'head', w: 0.5, ay: 88, name: { en: 'Golden Crown', tr: 'Altın Taç' } },
  { id: 'wizard_hat', set: 'fancy', rar: 'epic', slot: 'head', w: 0.55, ay: 96, name: { en: 'Wizard Hat', tr: 'Büyücü Şapkası' } },
];
// where each slot sits, from the resident's head anchor hd = [cx, cy, w] (the face centre and the head width, as fractions
// of the sprite box): [x offset, y offset] in head widths. The art's ay line sits on this point.
export const SLOT = { head: [0, -0.26], ear: [0, 0], eyes: [0.1, 0.02], neck: [-0.04, 0.45] };
// drops: source -> chest tier -> { p: chance in %, r: [common, rare, epic] weights }. Shown on the Collection page.
export const DROP = {
  wood: { common: { p: 15, r: [100, 0, 0] } }, // the milestone chest, every 5th first clear
  bask: { common: { p: 6, r: [100, 0, 0] }, rare: { p: 20, r: [75, 25, 0] }, epic: { p: 50, r: [0, 70, 30] } }, // timed baskets
  boss: { common: { p: 100, r: [90, 10, 0] }, rare: { p: 100, r: [30, 70, 0] }, epic: { p: 100, r: [0, 40, 60] } }, // boss chests
};
