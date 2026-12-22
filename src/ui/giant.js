// Giant Cat UI (boards and rules: game/giant.js): the giant asleep on Cat Street, its card, and the row of all ten.
import './giant.css';
import { t, lang, addStrings } from '../i18n.js';
import { assetUrl, COLOR_PAL } from '../game/breeds.js';
import { save } from '../kit/save.js';
import { GIANTS, EVERY, GIANT_REWARD, giantOpen, giantDone, nextGiant, lengthOf } from '../game/giant.js';
import { openSheet } from './ui.js';

addStrings({
  en: {
    giTitle: 'Giant cats', giSize: '{n} squares, nose to tail', giRule: 'Every carrier that leaves makes it pull its tail in. It is the last one out.',
    giPlay: 'Wake it gently', giAgain: 'Play again', giNext: 'Next giant', giPay: 'First time: +{c} coins · +{s} stars', giPaid: '+{c} coins · +{s} stars',
    giDone: 'Home and stretched out', giLock: 'Naps on level {n}', giWoke: 'A giant cat fell asleep on Cat Street!', giHud: 'Giant {name}',
  },
  tr: {
    giTitle: 'Dev kediler', giSize: 'Burnundan kuyruğuna {n} kare', giRule: 'Giden her taşıyıcı kuyruğunu biraz içeri çektirir. En son o çıkar.',
    giPlay: 'Usulca uyandır', giAgain: 'Tekrar oyna', giNext: 'Sıradaki dev', giPay: 'İlk seferde: +{c} jeton · +{s} yıldız', giPaid: '+{c} jeton · +{s} yıldız',
    giDone: 'Evinde, boylu boyunca yatıyor', giLock: '{n}. seviyede uykuya dalacak', giWoke: 'Kedi Sokağı’nda dev bir kedi uyuyakaldı!', giHud: 'Dev {name}',
  },
});

// id -> [en, tr]: name, asleep, home again
const TALE = {
  dumpling: [['Dumpling', 'Ate one dumpling. Lay down for a second. That was Tuesday.', 'Yawned, said “is it lunch?”, and left at full length.'],
    ['Mantı', 'Bir tabak mantı yedi, bir saniye uzandı. O gün salıydı.', 'Esnedi, “yemek hazır mı?” dedi ve boylu boyunca gitti.']],
  noodle: [['Udon', 'Nobody has seen both ends of Udon on the same day.', 'Its head got home at noon. The tail arrived for dinner.'],
    ['Erişte', 'Erişte’nin iki ucunu aynı gün gören olmadı.', 'Kafası öğlen eve vardı, kuyruğu akşam yemeğine yetişti.']],
  scarf: [['Muffler', 'Three kittens tried to wear it. It did not notice.', 'It is now officially the warmest thing on the street.'],
    ['Atkı', 'Üç yavru onu atkı sanıp boynuna doladı. Haberi bile olmadı.', 'Artık resmen sokağın en sıcak şeyi.']],
  river: [['Little River', 'It flows round corners and stops for naps.', 'It ran home. Downhill, naturally.'],
    ['Dere', 'Köşelerden kıvrılır, uykusu gelince durur.', 'Eve aktı gitti. Tabii ki yokuş aşağı.']],
  ladder: [['Ladder', 'The fire brigade borrows it. For cats in trees.', 'Two kittens came down from the roof along its back.'],
    ['Merdiven', 'İtfaiye ağaçtaki kediler için onu ödünç alıyor.', 'İki yavru, onun sırtından kayarak çatıdan indi.']],
  train: [['Last Train', 'All stops: Bakery, Library, Nap.', 'It left on time. The end of it left nine minutes later.'],
    ['Son Tren', 'Tüm duraklar: Fırın, Kütüphane, Uyku.', 'Tam vaktinde kalktı. Son vagonu dokuz dakika sonra.']],
  moon: [['Half Moon', 'Curled up it is a full moon. It is hardly ever curled up.', 'That night the street needed no lamps.'],
    ['Yarımay', 'Kıvrılınca dolunay olur. Ama pek kıvrılmaz.', 'O gece sokakta lamba yakmaya gerek kalmadı.']],
  comet: [['Comet Tail', 'Passes by once every 76 naps.', 'Make a wish. It already wished for tuna.'],
    ['Kuyruklu', 'Her yetmiş altı uykuda bir buradan geçer.', 'Bir dilek tut. O ton balığı diledi bile.']],
  dragon: [['Dragon', 'Breathes warm air. Mostly snoring.', 'It guards the bakery now. Against leftovers.'],
    ['Ejderha', 'Ağzından sıcak hava üfler. Yani horlar.', 'Artık fırını koruyor. Artan çöreklerden.']],
  equator: [['Equator', 'Lies all the way round. Please step over.', 'It stretched once and touched both ends of the street.'],
    ['Ekvator', 'Dünyayı boydan boya sarar. Üstünden atlayınız.', 'Bir gerindi, sokağın iki ucuna birden dokundu.']],
};
export const taleOf = (g) => TALE[g.id][lang() === 'tr' ? 1 : 0];
const curl = (g, cls = '') => `<img class="${cls}" src="${assetUrl(`r7/cat_curl_${COLOR_PAL[g.color].name}.webp`)}" alt="" draggable="false">`;
export const ZZZ = '<em class="zz"><i>z</i><i>z</i><i>z</i></em>';

// Cat Street: the next giant snores by the building site; once all the open ones are home, the last one keeps the spot
export function giantSpot() {
  const d = save.data;
  const g = nextGiant(d);
  const last = g || GIANTS.filter((x) => giantOpen(d, x)).at(-1);
  return last ? `<button class="gispot" data-act="giant" aria-label="${t('giTitle')}">${curl(last)}${g ? ZZZ : ''}<span>${taleOf(last)[0]}</span></button>` : '';
}

// the card: res = { first } right after a clear
export function giantSheet(g, res) {
  const d = save.data;
  const done = giantDone(d, g), open = giantOpen(d, g);
  const [name, nap, home] = taleOf(g);
  const next = done && nextGiant(d);
  const chips = GIANTS.map((x, i) => {
    const o = giantOpen(d, x);
    return `<button class="gichip ${o ? '' : 'lock'}" data-act="giant" data-id="${x.id}" aria-pressed="${x === g}" aria-label="${o ? taleOf(x)[0] : t('giLock', { n: (i + 1) * EVERY })}">${curl(x)}${giantDone(d, x) ? '<i>✓</i>' : o ? '' : `<i class="n">${(i + 1) * EVERY}</i>`}</button>`;
  }).join('');
  const btn = !open ? '' : res && next ? `<button class="btn" data-act="giant" data-id="${next.id}">${t('giNext')}</button>` : `<button class="btn" data-act="giplay" data-id="${g.id}">${t(done ? 'giAgain' : 'giPlay')}</button>`;
  openSheet('giant', 'quests lsheet gi', t('giTitle'), `<div class="gihero ${done ? '' : 'nap'} ${open ? '' : 'lock'}">${curl(g)}${done || !open ? '' : ZZZ}</div>
<b class="giname">${open ? name : '???'}</b><small class="gisize">${t('giSize', { n: lengthOf(g) })}</small>
<p class="gitale">${!open ? t('giLock', { n: (GIANTS.indexOf(g) + 1) * EVERY }) : done ? home : nap}</p>
${open && !done ? `<p class="girule">${t('giRule')}</p>` : ''}
${open ? `<div class="mgoal">${t(res?.first ? 'giPaid' : done ? 'giDone' : 'giPay', { c: GIANT_REWARD.coins, s: GIANT_REWARD.stars })}</div>` : ''}
${btn}<div class="gichips">${chips}</div>`);
}
