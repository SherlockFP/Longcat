import './puzzles.css';
import { t, lang, addStrings } from '../i18n.js';
import { assetUrl } from '../game/breeds.js';
import { PUZZLES, CHAPTERS, chapterOf, puzzleOpen, puzzleStamp, puzzlesSolved, PUZZLE_REWARD } from '../game/puzzles.js';
import { ALL_SHOPS } from '../game/street.js';
import { save } from '../kit/save.js';

addStrings({
  en: {
    pzTitle: 'Shopkeeper’s Puzzles', pzShort: 'Puzzles', pzBadge: 'Puzzles', pzHud: '{name}’s puzzle {n}', pzOpen: 'Solve it', pzReplay: 'Play again',
    pzNext: 'Next puzzle', pzAgain: 'Retry for gold', pzGold: 'Gold · Use at most {n} seats', pzGoldWon: 'Gold medal!',
    pzNeed: 'Finish the {shop} on Cat Street and {name} moves in with three puzzles.', pzToStreet: 'To Cat Street',
    pzReward: 'First solve: +{c} coins · +{s} star', pzPaid: '+{c} coins · +{s} star', pzPeak: 'Peak seats {p}', pzWon: 'Solved',
    pzLoose: 'Solved, but the trick is still hiding. Use at most {n} seats to find it.',
    pzRule_thaw2: 'Twins count as two neighbours: one tap can thaw two frozen cats.',
    pzRule_page2: 'Flaps count the cats that leave, not the taps. A mother + kitten count two.',
    pzRule_hurdle: 'A spring cat hops one thing. A mother + kitten are ONE thing, however long.',
    pzRule_split: 'A carrier with one place left takes the mother. Her kitten waits for the next.',
    pzRule_domino: 'A gate opens when its colour’s carrier leaves. Parked cats can chain through it.',
  },
  tr: {
    pzTitle: 'Esnafın Bulmacaları', pzShort: 'Bulmacalar', pzBadge: 'Bulmaca', pzHud: '{name} · bulmaca {n}', pzOpen: 'Çöz', pzReplay: 'Tekrar oyna',
    pzNext: 'Sonraki bulmaca', pzAgain: 'Altın için tekrarla', pzGold: 'Altın · En çok {n} minder', pzGoldWon: 'Altın madalya!',
    pzNeed: 'Kedi Sokağı’nda {shop} binasını bitir, {name} üç bulmacasıyla taşınsın.', pzToStreet: 'Kedi Sokağı’na git',
    pzReward: 'İlk çözüm: +{c} jeton · +{s} yıldız', pzPaid: '+{c} jeton · +{s} yıldız', pzPeak: 'En çok {p} minder', pzWon: 'Çözüldü',
    pzLoose: 'Çözüldü, ama numara hâlâ saklı. Bulmak için en çok {n} minder kullan.',
    pzRule_thaw2: 'İkizler iki komşu sayılır: tek dokunuş iki donmuş kediyi birden eritir.',
    pzRule_page2: 'Kapaklar dokunuşu değil, çıkan kediyi sayar. Anne + yavru iki sayılır.',
    pzRule_hurdle: 'Yaylı kedi tek engelin üstünden atlar. Anne + yavru ne kadar uzun olsa da TEK engeldir.',
    pzRule_split: 'Tek yeri kalan taşıyıcı anneyi alır. Yavrusu bir sonrakini bekler.',
    pzRule_domino: 'Kapı, kendi rengindeki taşıyıcı gidince açılır. Bekleyen kediler zincirle geçer.',
  },
});

// [title, setup (before the solve), payoff (after it)] per board, EN then TR. R27: the payoff tells the twist, so a loose
// board (a clear without the twist exists, game/puzzles.js) says it on gold only; a plain clear gets pzLoose
const STORY = {
  thaw1: [['Frozen butter', 'The butter froze solid overnight. Crumb needs two warm paws on each block.', 'The twins hugged both blocks at once. Croissants by breakfast!'],
    ['Donmuş tereyağı', 'Tereyağı gece buz kesmiş. Crumb’ın her kalıba iki sıcak pati lazım.', 'İkizler iki kalıba birden sarıldı. Kahvaltıya kruvasan hazır!']],
  thaw2: [['The cold pantry', 'Two trays are stuck to the pantry shelf, and the twins are busy napping.', 'One warm cuddle, two trays free. The twins asked for the crusts.'],
    ['Soğuk kiler', 'İki tepsi kilerin rafına yapışmış, ikizler de uykuda.', 'Tek sıcak sarılma, iki tepsi kurtuldu. İkizler kenarlarını istedi.']],
  thaw3: [['Snow day bread', 'Snow outside, a sleepy dog by the door, and the dough is frozen again.', 'Bread for the whole street, and a warm roll for the dog.'],
    ['Karlı gün ekmeği', 'Dışarıda kar, kapıda uykulu bir köpek, hamur yine donmuş.', 'Bütün sokağa ekmek, köpeğe de sıcak bir çörek.']],
  page1: [['The stuck storybook', 'Two pages are stuck together. One reader opens the first, two open the second.', 'A mother read to her kitten on the way out. Both pages flipped at once!'],
    ['Açılmayan masal kitabı', 'İki sayfa birbirine yapışmış. Bir okur ilkini, iki okur ikincisini açar.', 'Anne çıkarken yavrusuna masal okudu. İki sayfa birden açıldı!']],
  page2: [['Quiet hour', 'Page shelves a book for every cat who leaves quietly. Count the readers.', 'Two by two, the shelves filled up. Not a single shh needed.'],
    ['Sessizlik saati', 'Page sessizce çıkan her kedi için bir kitap kaldırır. Okurları say.', 'İkişer ikişer raflar doldu. Tek bir şşt bile gerekmedi.']],
  page3: [['The frozen footnote', 'A draught froze a reader by the window, and two chapters are still shut.', 'The family’s goodbye opened both chapters. The reader thawed for the ending.'],
    ['Donmuş dipnot', 'Pencereden esen rüzgâr bir okuru dondurdu, iki bölüm de hâlâ kapalı.', 'Ailenin vedası iki bölümü birden açtı. Okur da sona yetişip eridi.']],
  hop1: [['Over the flower bed', 'A family naps across the tulip path. Is it too wide to jump?', 'One big hop over both. The kitten opened one eye and went back to sleep.'],
    ['Çiçek tarhının üstünden', 'Bir aile lale yolunun ortasında uyuyor. Atlamak için fazla mı geniş?', 'İkisinin üstünden tek büyük zıplayış. Yavru bir gözünü açıp yine uyudu.']],
  hop2: [['Two springs, one hedge', 'Two bouncy helpers, one sleepy family and a very small garden.', 'Boing, boing. The family never noticed a thing.'],
    ['İki yay, bir çit', 'İki zıpzıp yardımcı, uykulu bir aile ve minicik bir bahçe.', 'Hop, hop. Aile hiçbir şey fark etmedi.']],
  hop3: [['Frost on the roses', 'Frost on the path, a dog on the doorstep and a family in the middle.', 'Petal’s roses made it to market, only a little bit frosty.'],
    ['Güllerde kırağı', 'Yolda kırağı, eşikte bir köpek, ortada da bir aile.', 'Petal’ın gülleri pazara yetişti, sadece azıcık buzlu.']],
  tea1: [['One seat left', 'The express tea cart has one seat left. Mother and kitten both want it.', 'Mother rode ahead to pour the tea. The kitten came with the biscuits.'],
    ['Tek boş yer', 'Ekspres çay arabasında tek yer kalmış. Anne de yavru da onu istiyor.', 'Anne çayı doldurmak için önden gitti. Yavru da kurabiyelerle geldi.']],
  tea2: [['Afternoon rush', 'Earl’s busiest hour: the first cart takes just one passenger.', 'Every cup poured, every saucer licked clean.'],
    ['İkindi telaşı', 'Earl’ün en yoğun saati: ilk araba tek yolcu alıyor.', 'Her fincan doldu, her tabak yalanıp temizlendi.']],
  tea3: [['Twin tickets', 'Two small carts today, and the twins will not let go of each other’s paws.', 'They rode in separate carts and waved the whole way.'],
    ['İkiz biletler', 'Bugün iki küçük araba var, ikizler de birbirinin patisini bırakmıyor.', 'Ayrı arabalara bindiler, yol boyunca el salladılar.']],
  toy1: [['Toy soldiers', 'Three blue soldiers guard the shelf. The green parcel is behind two gates.', 'One tap, two carriers, both gates open. Bobbin wound up the music box.'],
    ['Oyuncak askerler', 'Üç mavi asker rafı koruyor. Yeşil paket iki kapının arkasında.', 'Tek dokunuş, iki taşıyıcı, iki kapı birden açık. Bobbin müzik kutusunu kurdu.']],
  toy2: [['Domino day', 'Bobbin set up a thousand dominoes. Well, twelve cats.', 'Click, click, clack! The gates fell open one after another.'],
    ['Domino günü', 'Bobbin bin tane domino dizdi. Yani, on iki kedi.', 'Tık, tık, tak! Kapılar art arda açıldı.']],
  toy3: [['The big parcel', 'A mother and kitten came for the same toy mouse. Two gates stand in the way.', 'The chain rolled all the way to the door. The mouse squeaked. Bobbin checked.'],
    ['Büyük paket', 'Bir anne ile yavrusu aynı oyuncak fare için gelmiş. Önlerinde iki kapı var.', 'Zincir kapıya kadar yuvarlandı. Fare ciyakladı. Bobbin de kontrol etti.']],
};

export const storyOf = (p) => STORY[p.id][lang() === 'tr' ? 1 : 0];
export const shopOf = (p) => ALL_SHOPS.find((s) => s.id === p.shop);
export const shopName = (s) => s.name[lang()] || s.name.en;
export const ruleOf = (p) => t('pzRule_' + p.twist);
const pic = (asset, cls) => `<img class="${cls}" src="${assetUrl('r7/' + asset + '.webp')}" alt="" draggable="false">`;

// the next board to offer: the first unsolved one of an open chapter, from p onwards
export const nextPuzzle = (d, p) => [...PUZZLES.slice(PUZZLES.indexOf(p) + 1), ...PUZZLES.slice(0, PUZZLES.indexOf(p))].find((a) => puzzleOpen(d, a) && !puzzleStamp(d, a));

export function puzzlePage({ p, result }) {
  const d = save.data;
  const shop = shopOf(p);
  const k = chapterOf(p).indexOf(p);
  const mark = puzzleStamp(d, p);
  const open = puzzleOpen(d, p);
  const [title, setup, payoff] = storyOf(p);
  const next = result && nextPuzzle(d, p);
  const tiles = CHAPTERS.map((id) => PUZZLES.filter((a) => a.shop === id).map((a, i) => {
    const done = puzzleStamp(d, a);
    const lock = !puzzleOpen(d, a);
    return `<button data-act="puzzles" data-id="${a.id}" class="mtile ${lock ? 'mlock' : ''} ${done ? 'printed' : ''}" aria-pressed="${a === p}" aria-label="${shopName(shopOf(a))} ${i + 1} · ${storyOf(a)[0]}">${pic('keeper_' + id, 'pzk')}<b>${i + 1}</b>${done === 2 ? pic('hud_star', 'seal') : done ? '<i>✓</i>' : lock ? pic('icon_lock', 'seal') : ''}</button>`;
  }).join('')).join('');
  const caption = !open ? '' : result ? (result.first ? t('pzPaid', { c: PUZZLE_REWARD.coins, s: PUZZLE_REWARD.stars }) : t('pzPeak', { p: result.peak }))
    : mark ? t('pzWon') : t('pzReward', { c: PUZZLE_REWARD.coins, s: PUZZLE_REWARD.stars });
  const cta = !open ? `<button class="btn" data-act="pzstreet">${t('pzToStreet')}</button>`
    : next ? `<button class="btn" data-act="puzzles" data-id="${next.id}">${t('pzNext')}</button>`
      : `<button class="btn" data-act="pzplay" data-id="${p.id}">${t(mark === 1 ? 'pzAgain' : mark ? 'pzReplay' : 'pzOpen')}</button>`;
  return `<div id="puzzles" class="screen on ${result ? 'reveal' : ''}">
    <header><button class="round" data-act="cafeback" aria-label="${t('back')}">‹</button><h2>${t('pzTitle')}</h2><b>${puzzlesSolved(d)}/${PUZZLES.length}</b></header>
    <section class="mpaper" aria-live="polite">
      <div class="mphoto solo" style="--scene:url('${assetUrl('r7/street_bg.webp')}')">
        ${pic('street_' + shop.id, 'prop')}${pic('keeper_' + shop.id, 'actor a0' + (open ? '' : ' unseen'))}
        <span class="mnum">${shopName(shop)} · ${k + 1}/3</span>
        ${mark ? pic(mark === 2 ? 'hud_medal' : 'icon_paw', 'ribbon') : ''}
      </div>
      <b class="mnames">${shop.keeper.name}</b>
      <h3>${title}</h3>
      <p>${!open ? t('pzNeed', { shop: shopName(shop), name: shop.keeper.name }) : mark === 2 || (mark && !p.loose) ? payoff : mark ? t('pzLoose', { n: p.gold }) : setup}</p>
      ${open ? `<p class="pzrule">${ruleOf(p)}</p>` : ''}
      <div class="mgoal">${pic('hud_medal', 'mmedal')}${result?.gold ? t('pzGoldWon') : t('pzGold', { n: p.gold })}</div>
    </section>
    <small class="mcaption">${caption}</small>
    <div class="mcta">${cta}</div>
    <nav aria-label="${t('pzTitle')}">${tiles}</nav>
  </div>`;
}
