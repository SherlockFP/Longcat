// Cat choir: one short tune per map chapter, played on real recordings (harp and xylophone; a real cat closes a chain and
// the level). No DOM, no save: kit/audio.js plays it, scripts/check-choir.mjs checks it.

// D F G A C (F major / D minor pentatonic), the set of public/sfx/music.mp3 (measured: A440, +1 cent): semitones above D4
export const SCALE = [0, 3, 5, 7, 10, 12, 15];
export const freqOf = (degree) => 293.665 * 2 ** (SCALE[degree] / 12);

// [scale degrees, beats], 14 notes each, original; the last PHRASE notes are the closing phrase played on a win.
// Order = data/hub.js CHAPTERS, cycling after the 12th.
export const PHRASE = 5;
export const TUNES = [
  ['13453123454321', '11211121111112'], // Sunny Doorstep
  ['32312343453210', '11112112112113'], // Yarn Lane
  ['01231234354310', '21121121111122'], // Cushion Hill
  ['35434231213210', '21211222111113'], // Tea Garden
  ['11343553421231', '11211121111112'], // Fish Market
  ['54531342314321', '12111121111212'], // Bakery Corner
  ['03132453212310', '22112211211113'], // Library Steps
  ['34565434132311', '11121112111212'], // Flower Row
  ['12131454643231', '11112112112112'], // Toy Square
  ['55343122134321', '11211121121113'], // Music Park
  ['31023453543105', '21122112111123'], // Lantern Bridge
  ['53421310234320', '22222222111113'], // Moon Roof
].map(([n, b]) => ({ notes: [...n].map(Number), beats: [...b].map(Number) }));

// the departure chord: F major under a tune that ends on F, D minor under one that ends on D
export const chordOf = (tune) => (tune.notes.at(-1) === 1 ? [1, 3, 4] : [0, 1, 3]);

// recorded notes (public/sfx, sources in CREDITS.md): file -> its measured pitch in Hz
export const HARP = { harp1: 291.5, harp2: 349, harp3: 438, harp4: 519, harp5: 655 };
export const XYLO = { xylo1: 790, xylo2: 1055.5 };
export const CATS = { mrrp1: 565, mrrp2: 1077, mrrp3: 550 };
// the file that needs the least retuning for f, and its playback rate
export function pick(bank, f) {
  const name = Object.keys(bank).sort((a, b) => Math.abs(Math.log2(f / bank[a])) - Math.abs(Math.log2(f / bank[b])))[0];
  return { name, rate: f / bank[name] };
}
