import './memories.css';
import { t, lang, addStrings } from '../i18n.js';
import { nameOf } from './cafe-life.js';
import { assetUrl } from '../game/breeds.js';
import { MEMORIES, stamp, collected } from '../game/memories.js';
import { RESIDENTS, hasResident, loc } from '../game/cafe.js';
import { save } from '../kit/save.js';

addStrings({
  en: {
    memTitle: 'Café stories', memShort: 'Stories', memHud: 'Story {n}', memOpen: 'Play the story',
    memReplay: 'Play again', memNext: 'Next story', memNeed: 'Welcome {name} to the café to unlock this story.',
    memChain: 'Gold · Get a ×{n} chain', memSeats: 'Gold · Use at most {n} seats',
    memHow: 'Clear the board to keep this photo. No lives needed.',
    memHeart: '+1 heart per cat', memGold: 'Gold photo!',
    memAgain: 'Retry for gold', memBack: 'Back to the café', memScore: 'Peak seats {p} · Best chain ×{c}',
    memBoard: 'Start over', memPage: 'Photo {n}', memWon: 'In your album',
  },
  tr: {
    memTitle: 'Kafe Anıları', memShort: 'Anılar', memHud: 'Anı {n}', memOpen: 'Hikâyeyi oyna',
    memReplay: 'Tekrar oyna', memNext: 'Sonraki anı', memNeed: '{name} kafeye taşınınca bu hikâye açılır.',
    memChain: 'Altın için ×{n} zincir yap', memSeats: 'Altın için en çok {n} minder',
    memHow: 'Fotoğrafı kazanmak için tahtayı bitir. Can harcamazsın.',
    memHeart: 'Her kediye +1 kalp', memGold: 'Altın fotoğraf!',
    memAgain: 'Altın için tekrarla', memBack: 'Kafeye dön', memScore: 'En çok {p} minder · En iyi zincir ×{c}',
    memBoard: 'Baştan oyna', memPage: '{n}. fotoğraf', memWon: 'Albümünde',
  },
});

// One location, one prop, a question before play and a payoff after the rescue.
// Names stay separate so the player can rename both cats without breaking Turkish suffixes.
const scenes = {
  cup: ['bakery', 'decor_counter_counter',
    ['The first customer', 'Someone ordered warm milk, then vanished. Who left those tiny paw prints?', 'The customer was asleep in the saucer. We serve milk in a bigger cup now.'],
    ['İlk müşteri', 'Ilık süt isteyen müşteri kayboldu. Tezgahtaki minik pati izleri kimin?', 'Müşteri fincan tabağında uyuyakalmış. Artık sütü kocaman bir kupada veriyoruz.']],
  cookie: ['bakery', 'decor_counter_pastry',
    ['Cookie thieves', 'One cookie. Two very innocent faces. Where did the middle go?', 'One ate the middle. The other saved the edges to share. Our first doughnut!'],
    ['Kurabiye hırsızları', 'Bir kurabiye, iki masum surat. Peki kurabiyenin ortası nerede?', 'Biri ortasını yedi, diğeri kenarlarını paylaşmak için sakladı. İlk halka çöreğimiz!']],
  moon: ['starry', 'decor_window_seat',
    ['Moon in a bowl', 'The moon fell into the water bowl. Can a paw fish it out?', 'One little splash turned the moon into a hundred stars.'],
    ['Kâsedeki ay', 'Ay su kabına düşmüş. Bir patiyle çıkar mı acaba?', 'Pati suya bir değdi, ay yüzlerce yıldıza bölündü.']],
  bow: ['play_room', 'hud_yarn',
    ['A knot for two', 'Two cats tugged on opposite ends of a ribbon. Neither would let go.', 'They met in the middle, nose to nose. The ribbon tied itself into a bow.'],
    ['İki uç bir düğüm', 'İkisi de kurdelenin bir ucundan tuttu. Bırakmaya hiç niyetleri yok.', 'Tam ortada burun buruna geldiler. Kurdele de kendi kendine fiyonk oldu.']],
  book: ['rainy', 'decor_cushion_shelf',
    ['The lost page', 'Rain on the window, a story before bed… but the last page is missing.', 'It was tucked under a tail. They liked their own ending better.'],
    ['Kayıp sayfa', 'Camda yağmur, patilerin arasında bir masal kitabı… Son sayfa nerede?', 'Kuyruğun altındaymış. Ama ikisi de kendi uydurdukları sonu daha çok sevdi.']],
  fish: ['garden', 'hud_fish',
    ['Catch of the day', 'A silver tail flashed in the fountain. Two expert anglers took their places.', 'They caught a spoon. It was very good at scooping tuna.'],
    ['Günün avı', 'Fıskiyede gümüş bir kuyruk parladı. İki usta balıkçı iş başında.', 'Bir kaşık yakaladılar. Ton balığı yemek için birebir.']],
  house: ['rainy', 'shop_crate',
    ['Room for two', 'A parcel came for the café. The empty box only fits one cat.', 'Two holes for tails, a skylight for ears. Both fit perfectly.'],
    ['İki kişilik ev', 'Kafeye bir paket geldi. Boş kutuya sanki tek kedi sığıyor.', 'Kuyruklar için iki delik, kulaklar için bir çatı penceresi. İkisi de sığdı!']],
  flower: ['garden', 'decor_patio_planters',
    ['The secret garden', 'Someone buried a favourite toy in the flower bed last spring.', 'A tiny flower grew through the bell. Now the wind plays with it.'],
    ['Gizli bahçe', 'Geçen bahar biri en sevdiği oyuncağı saksıya gömdü.', 'Çıngırağın içinden minik bir çiçek çıkmış. Şimdi onunla rüzgâr oynuyor.']],
  butterfly: ['garden', 'decor_counter_plant',
    ['Butterfly school', 'A butterfly landed on a whisker. How long can two cats stay still?', 'Three whole seconds. A new café record!'],
    ['Kıpırdama!', 'Minik bir kelebek bıyığın ucuna kondu. İkisi ne kadar kıpırdamadan durabilir?', 'Tam üç saniye. Yeni kafe rekoru!']],
  boat: ['rainy', 'decor_patio_fountain',
    ['Paper sailors', 'A paper boat is stuck on the far side of the fountain. The crew needs a breeze.', 'A mighty sneeze brought the boat home. The crew promoted the pepper shaker.'],
    ['Kâğıt kaptanlar', 'Kâğıt tekne fıskiyenin öbür ucunda kaldı. Mürettebata biraz rüzgâr lazım.', 'Kocaman bir hapşırık tekneyi kıyıya getirdi. Karabiberlik artık ikinci kaptan.']],
  star: ['starry', 'decor_roof_telescope',
    ['A new star', 'There’s a blinking light above the roof. Has anyone named it yet?', 'It was a firefly on the lens. They named it anyway.'],
    ['Yeni yıldız', 'Çatının üstünde bir ışık yanıp sönüyor. Acaba bir adı var mı?', 'Merceğe konan bir ateş böceğiymiş. Yine de bir isim buldular.']],
  heart: ['starry', 'decor_roof_beanbags',
    ['The last light', 'It’s closing time. Why is there still a light on downstairs?', 'Two cups of milk are waiting. One for the first customer, one for a friend.'],
    ['Son ışık', 'Kapanış saati geldi. Aşağıda neden hâlâ bir ışık yanıyor?', 'Tezgahta iki kupa süt bekliyor. Biri ilk müşteri için, diğeri dostu için.']],
};

const copy = m => scenes[m.id][lang() === 'tr' ? 3 : 2];
const pic = (asset, cls) => `<img class="${cls}" src="${assetUrl('r7/' + asset + '.webp')}" alt="" draggable="false">`;
const missing = m => m.cast.find(id => !hasResident(id));
const ink = ['#da7335', '#e15d77', '#585ab3', '#de5886', '#628cba', '#138e9a', '#c5603b', '#a354b4', '#ce508a', '#287bb4', '#bc7026', '#d84b60'];
function silhouette(m) {
  const rows = m.mask.split('/');
  const cells = rows.flatMap((row, y) => [...row].map((s, x) => s === '#' ? `M${x} ${y}h1v1h-1Z` : '')).join('');
  return `<svg viewBox="-1 -1 ${rows[0].length + 2} ${rows.length + 2}" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width=".28" d="${cells}"/></svg>`;
}

export function memoryPage({ m, result }) {
  const page = MEMORIES.indexOf(m);
  const mark = stamp(save.data, m);
  const [bg, prop] = scenes[m.id];
  const [title, intro, ending] = copy(m);
  const lock = missing(m);
  const need = lock && RESIDENTS.find(r => r.id === lock);
  const next = [...MEMORIES.slice(page + 1), ...MEMORIES.slice(0, page)].find(a => !missing(a) && !stamp(save.data, a));
  const cast = m.cast.map(id => nameOf(id)).join(' &amp; ');
  const actors = m.cast.map((id, i) => {
    const outfit = save.data.cafe.wear[id];
    const pose = ['hat','scarf','crown'].includes(outfit) ? outfit : mark && (page + i) % 2 ? 'job' : 'idle';
    return pic('res7_' + id + '_' + pose, 'actor a' + i + (hasResident(id) ? '' : ' unseen'));
  }).join('');
  const tiles = MEMORIES.map((a, i) => {
    const done = stamp(save.data, a);
    return `<button data-act="memories" data-id="${a.id}" class="mtile ${missing(a) ? 'mlock' : ''} ${done ? 'printed' : ''}" style="--ink-m:${ink[i]}" aria-pressed="${m === a}" aria-label="${t('memPage', { n: i + 1 })} · ${copy(a)[0]}">${silhouette(a)}${done === 2 ? pic('hud_star', 'seal') : done ? '<i>✓</i>' : missing(a) ? pic('icon_lock', 'seal') : ''}</button>`;
  }).join('');
  const goal = t(m.goal.kind === 'seats' ? 'memSeats' : 'memChain', m.goal);
  const caption = result ? (result.first ? t('memHeart') : t('memScore', { p: result.peak, c: result.chain })) : mark ? t('memWon') : t('memHow');
  const advance = result && next;
  return `<div id="memories" class="screen on ${result ? 'reveal' : ''}" style="--ink-m:${ink[page]}">
    <header><button class="round" data-act="residents" aria-label="${t('back')}">‹</button><h2>${t('memTitle')}</h2><b>${collected(save.data)}/${MEMORIES.length}</b></header>
    <section class="mpaper" aria-live="polite">
      <div class="mphoto ${m.cast.length === 1 ? 'solo' : ''}" style="--scene:url('${assetUrl('r7/bg_' + bg + '.webp')}')">
        ${pic(prop, 'prop')}${actors}
        <span class="mnum">${silhouette(m)}${String(page + 1).padStart(2,'0')}</span>
        ${mark ? pic(mark === 2 ? 'hud_medal' : 'icon_paw', 'ribbon') : ''}
        ${result ? '<span class="mhearts" aria-hidden="true">♥</span>' : ''}
      </div>
      <b class="mnames">${cast}</b>
      <h3>${title}</h3>
      <p>${need ? t('memNeed', { name: nameOf(lock) }) : mark ? ending : intro}</p>
      <div class="mgoal">${pic('hud_medal', 'mmedal')}${result?.gold ? t('memGold') : goal}</div>
    </section>
    <small class="mcaption">${need ? '' : result?.first ? '♥ ' : ''}${need ? t('resUnlock', { task: loc(need.task.name) }) : caption}</small>
    <div class="mcta">${need ? `<button class="btn" data-act="memcafe" data-id="${need.task.id}">${t('memBack')}</button>` :
      `<button class="btn" data-act="${advance ? 'memories' : 'memplay'}" data-id="${advance ? next.id : m.id}">${t(advance ? 'memNext' : mark === 1 ? 'memAgain' : mark ? 'memReplay' : 'memOpen')}</button>`}</div>
    <nav aria-label="${t('memTitle')}">${tiles}</nav>
  </div>`;
}
