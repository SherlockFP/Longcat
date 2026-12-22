// The cats you freed live on Cat Street: the last ones adopted (game/orders.js) stroll by their shop, slip in through its
// door or sleep on the pavement; after dark most of them sleep. A tap and one remembers the level you got it out of.
import { t, addStrings } from '../i18n.js';
import { loc } from '../game/cafe.js';
import { assetUrl, COLOR_PAL } from '../game/breeds.js';
import { CAT_NAMES, CUSTOMERS, shopName, state } from '../game/orders.js';
import { save } from '../kit/save.js';
import { ZZZ } from './giant.js';

addStrings({
  en: {
    tw0: 'You got me out of level {n}. I tell everyone.', tw1: '{shop} is my home now. Thank you!', tw2: 'Level {n} was so cramped. Here I can stretch.', tw3: 'I remember you! You have a warm finger.',
    tw4: 'I got a bit longer while running. It wore off.', tw5: 'Three naps today. A new record.', twz0: 'Zzz… level {n}… exit on the left… zzz', twz1: 'Five more minutes…', twz2: 'Mrrp… just resting one eye. And the other.',
  },
  tr: {
    tw0: 'Beni {n}. seviyeden sen çıkardın. Herkese anlatıyorum.', tw1: '{shop} artık evim. Sağ ol!', tw2: '{n}. seviye çok dardı. Burada gerinebiliyorum.', tw3: 'Seni hatırlıyorum! Parmağın sıcacıktı.',
    tw4: 'Koşarken biraz uzamıştım. Geçti.', tw5: 'Bugün üç kere uyudum. Yeni rekor.', twz0: 'Zzz… {n}. seviye… çıkış solda… zzz', twz1: 'Beş dakika daha…', twz2: 'Mırr… tek gözümü dinlendiriyorum. Öbürünü de.',
  },
});

const MAX = 6;
const ok = (c) => Array.isArray(c) && Number.isInteger(c[0]) && CAT_NAMES[c[1]] && COLOR_PAL[c[2]];

// built = the shops standing, in street order; the newest live nearest the building site, where the street opens.
// -> { shopId: html } for the pavement right after that shop; { '': html } = cats whose shop is not built yet
export function townies(built, night, day) {
  const rec = state(save.data).shops;
  const out = {};
  let n = 0;
  const put = (shop, at, k) => {
    const r = rec[shop];
    const cats = r ? [...(Array.isArray(r.done) ? r.done : []), ...(Array.isArray(r.cur) ? r.cur : [])].filter(ok).slice(-k) : [];
    cats.forEach((c, i) => {
      if (n >= MAX) return;
      const h = (c[0] * 7 + day * 3) % 5; // what it is up to changes from day to day
      const nap = night ? h !== 0 : h === 4;
      const does = nap ? 'nap' : at && h % 2 ? 'in' : 'walk'; // 'in': it slips into its shop and comes out again
      const line = t(nap ? 'twz' + (c[0] % 3) : 'tw' + ((c[0] + day) % 6), { n: c[0], shop: CUSTOMERS[shop] ? loc(shopName(shop)) : '' });
      out[at] = (out[at] || '') + `<button class="townie ${does}" data-act="shoptalk" style="--i:${i};--t:${15 + (c[0] % 5) * 2}s;--dl:${-((c[0] * 3) % 11)}s" aria-label="${CAT_NAMES[c[1]]}"><i class="tf"><img src="${assetUrl(nap ? `r7/cat_curl_${COLOR_PAL[c[2]].name}.webp` : `r28/walk_${COLOR_PAL[c[2]].name}.webp`)}" alt="" draggable="false"></i>${nap ? ZZZ : ''}<i class="gbub"><b>${CAT_NAMES[c[1]]}</b> ${line}</i></button>`;
      n++;
    });
  };
  for (const shop of [...built].reverse()) put(shop, shop, 2);
  for (const shop of Object.keys(rec)) if (!built.includes(shop)) put(shop, '', 2);
  return out;
}
