// R11 look lane: the world changes with the chapter.
// 1. Every chapter (10 levels) has a theme: the painted map plates (hub.js, R27), the play table (game/shop-look.js) and
//    the road card of the wide-screen panel (mapBg) all follow it.
// 2. The desktop backdrop: the sides of the phone column (index.html html::before) show a painted cat street whose
//    time of day follows the chapter. Only that wide-screen rule references the image, so phones never fetch it.
import { assetUrl } from '../game/breeds.js';

const MAP = { garden: 'map_bg', autumn: 'look-map-autumn', snow: 'look-map-snow', lantern: 'look-map-lantern', beach: 'look-map-beach', bakery: 'look-map-bakery' };
// one theme per chapter stop (data/hub.js CHAPTERS), cycling after Moon Roof; neighbours never repeat
const ORDER = ['garden', 'autumn', 'snow', 'lantern', 'beach', 'bakery', 'autumn', 'garden', 'bakery', 'snow', 'beach', 'lantern'];
const DESK = ['look-desk-day', 'look-desk-sunset', 'look-desk-snow', 'look-desk-night'];

const url = (name) => `url('${assetUrl('r7/' + name + '.webp')}')`; // single quotes: it also goes inside style="..."
export const mapTheme = (c) => ORDER[(Math.max(1, c) - 1) % ORDER.length];
export const mapBg = (c) => url(MAP[mapTheme(c)]);

// the desktop backdrop for the player's chapter (index.html reads --look-desk only on wide screens)
let deskC = 0;
export function deskFor(c) {
  if (c === deskC) return;
  deskC = c;
  document.documentElement.style.setProperty('--look-desk', url(DESK[(Math.max(1, c) - 1) % DESK.length]));
}
