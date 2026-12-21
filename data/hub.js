// Home level map (src/ui/hub.js): the road is cut into chapters of CHAPTER_LEN levels; each chapter is a stop of the cat
// town with its own signpost. Names cycle after the list ends (the chapter number keeps counting).
export const CHAPTER_LEN = 10;
export const CHAPTERS = [
  { en: 'Sunny Doorstep', tr: 'Güneşli Eşik' },
  { en: 'Yarn Lane', tr: 'Yumak Sokağı' },
  { en: 'Cushion Hill', tr: 'Minder Tepesi' },
  { en: 'Tea Garden', tr: 'Çay Bahçesi' },
  { en: 'Fish Market', tr: 'Balık Pazarı' },
  { en: 'Bakery Corner', tr: 'Fırın Köşesi' },
  { en: 'Library Steps', tr: 'Kütüphane Merdiveni' },
  { en: 'Flower Row', tr: 'Çiçekçiler Sırası' },
  { en: 'Toy Square', tr: 'Oyuncak Meydanı' },
  { en: 'Music Park', tr: 'Müzik Parkı' },
  { en: 'Lantern Bridge', tr: 'Fener Köprüsü' },
  { en: 'Moon Roof', tr: 'Ay Çatısı' },
];
// R27: the painted chapter plates (public/assets/r27/map_01..12.webp, built by art-src/r27/build_map.py from these numbers;
// rebuild the plates after a change here). Design units: 390 wide, scaled to the column. road[i] = the x of the plate's i-th
// level off the road's middle; the plate repeats after 12 chapters.
export const MAP = { w: 390, h: 1196, ext: 140, cx: 198, base: 130, gap: 104, road: [
  [-38, -70, -66, -20, 38, 70, 60, 8, -42, 0], [38, 70, 64, 16, -40, -70, -58, -6, 42, 0],
  [-52, -70, -22, 46, 72, 34, -32, -70, -44, 0], [50, 72, 40, -20, -66, -70, -28, 36, 50, 0],
  [-60, -64, -8, 58, 70, 20, -48, -72, -40, 0], [36, 72, 62, 6, -52, -72, -44, 18, 46, 0],
  [-46, -72, -46, 12, 62, 70, 26, -34, -48, 0], [56, 66, 14, -50, -72, -36, 28, 68, 42, 0],
  [-34, -70, -70, -26, 34, 72, 64, 14, -38, 0], [44, 72, 52, -8, -60, -70, -36, 24, 46, 0],
  [-56, -72, -34, 24, 28, 10, -44, -72, -42, 0], [40, 68, 68, 24, -34, -70, -64, -14, 40, 0],
],
// the ground colour under a plate that is still loading, and the small life in the air over it (hub.css .hmlife)
ground: ['#8abf52', '#deb24c', '#dcdff4', '#2f6f62', '#ecd094', '#f5c0a8', '#cf9148', '#85c863', '#8ed0c6', '#c4d9f0', '#c98a4a', '#343a7a'],
life: ['butterfly', 'leaf', 'snow', 'firefly', 'glint', 'petal', 'leaf', 'butterfly', 'petal', 'snow', 'firefly', 'firefly'],
};
