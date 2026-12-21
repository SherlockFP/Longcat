// Weekly mystery UI (rules: game/mystery.js, cases: data/mystery.js). It lives inside the Daily: a case card on the
// Daily sheet opens the case, a clear reveals a clue line on the win card, and the victim's shop on Cat Street wears a
// magnifier while the case is open. Self-contained: main.js only spreads `actions` and calls onWin.
import './mystery.css';
import { t, lang, addStrings } from '../i18n.js';
import { assetUrl } from '../game/breeds.js';
import { save } from '../kit/save.js';
import { now } from '../kit/clock.js';
import { audio } from '../kit/audio.js';
import { dayOf } from '../game/econ.js';
import { CAST, CASES, CLUES, FIRST_ACCUSE, WINS_PER_CLUE, roll, caseOf, clues, canAccuse, needClues, canMakeUp, accuse, cross, dailyClue, winClue } from '../game/mystery.js';
import { openSheet } from './ui.js';
import { coinBurst } from './live.js';

addStrings({
  en: {
    mysCase: 'Case of the week', mysClues: 'Clues {n}/5', mysSolved: 'Solved!', mysNoClue: 'Clear today’s Daily for the first clue.',
    mysNext: 'Next clue: clear today’s Daily', mysTomorrow: 'Next clue: tomorrow’s Daily', mysOr: 'or win {n} new levels', mysSuspects: 'Tap a suspect to cross them out',
    mysAccuse: 'Accuse!', mysPick: 'Who did it? Tap them.', mysCancel: 'Not yet', mysFrom: 'Accuse from clue {n}', mysNotThem: 'Not them!',
    mysBook: 'Casebook ({n})', mysBookTitle: 'Casebook', mysBookEmpty: 'No solved cases yet.', mysBack: 'Back', mysLast: 'Last week: it was {name}.',
    mysNewClue: 'New clue', mysWith: 'Solved with {n} clues', mysNextWeek: 'A new case arrives on Monday.',
    mysNo0: '{name}: “Me?! I have never been so flattered.”', mysNo1: '{name}: “Wrong whiskers, detective.”', mysNo2: '{name}: “I was napping. I have witnesses. They were napping too.”',
    mysNo3: '{name}: “Sniff my paws. Go on. See?”', mysNeed: 'Get one more clue and try again.',
  },
  tr: {
    mysCase: 'Haftanın vakası', mysClues: 'İpucu {n}/5', mysSolved: 'Çözüldü!', mysNoClue: 'İlk ipucu için günün bulmacasını çöz.',
    mysNext: 'Sıradaki ipucu: günün bulmacasında', mysTomorrow: 'Sıradaki ipucu: yarınki bulmacada', mysOr: 'ya da {n} yeni bölüm kazan', mysSuspects: 'Üstünü çizmek için şüpheliye dokun',
    mysAccuse: 'Suçluyu buldum!', mysPick: 'Kim yaptı? Üstüne dokun.', mysCancel: 'Dur, emin değilim', mysFrom: '{n}. ipucunda suçla', mysNotThem: 'O değilmiş!',
    mysBook: 'Vaka defteri ({n})', mysBookTitle: 'Vaka defteri', mysBookEmpty: 'Henüz çözülen vaka yok.', mysBack: 'Geri', mysLast: 'Geçen haftanın faili: {name}.',
    mysNewClue: 'Yeni ipucu', mysWith: '{n} ipucuyla çözüldü', mysNextWeek: 'Pazartesi yeni vaka kapıda.',
    mysNo0: '{name}: “Ben mi?! Hiç bu kadar önemsenmemiştim.”', mysNo1: '{name}: “Yanlış bıyık, dedektif.”', mysNo2: '{name}: “Uyuyordum. Şahitlerim var. Onlar da uyuyordu.”',
    mysNo3: '{name}: “Patilerimi kokla. Hadi. Gördün mü?”', mysNeed: 'Bir ipucu daha topla, sonra yine dene.',
  },
});

const loc = (o) => o[lang()] || o.en;
const img = (art, cls = '') => `<img class="${cls}" src="${assetUrl(art + '.webp')}" alt="" draggable="false">`;
const face = (id, cls = '') => img(CAST[id].art, cls);
const name = (id) => CAST[id].name;
const today = () => dayOf(now());
const state = () => roll(save.data, today());
const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7.2" fill="#dff3ff" stroke="#7a4a26" stroke-width="2.6"/><path d="m15.4 15.4 5.4 5.4" stroke="#7a4a26" stroke-width="3.6" stroke-linecap="round"/><g fill="#e0803a"><ellipse cx="10" cy="11.8" rx="2.7" ry="2.1"/><circle cx="6.9" cy="8.9" r="1.15"/><circle cx="10" cy="7.5" r="1.15"/><circle cx="13.1" cy="8.9" r="1.15"/></g></svg>';

// ---- the Daily sheet's card (ui/live.js dailyBody) ----
export function caseCard() {
  const s = state();
  const c = caseOf(s);
  const faces = c.suspects.map((x) => `<i class="${s.x.includes(x.who) || s.out.includes(x.who) ? 'off' : ''}">${face(x.who)}</i>`).join('');
  return `<button class="mys-card" data-act="mystery">${LENS}<span><small>${t('mysCase')} · ${s.done ? t('mysSolved') : t('mysClues', { n: clues(s) })}</small><b>${loc(c.q)}</b><em class="mys-faces">${faces}</em></span></button>`;
}
// ---- Cat Street: the victim's shop (ui.js streetHtml, built shops only) ----
export function caseMarker(shop) {
  const s = state();
  return !s.done && caseOf(s).shop === shop ? `<button class="mys-mark" data-act="mystery" aria-label="${t('mysCase')}">${LENS}</button>` : '';
}

// ---- the case sheet ----
let view = 'case'; // 'case' | 'book' | a casebook case index
let picking = false;
let denial = '';
let lastIdx = -1; // last week's unsolved case: told while this sheet is open, then forgotten

const scene = (c, note) => `<div class="mpaper mys-end"><div class="mphoto" style="--scene:url('${assetUrl(c.bg + '.webp')}')">${face(c.culprit, 'actor a0')}${face(c.victim, 'actor a1')}</div><b class="mnames">${name(c.culprit)} &amp; ${name(c.victim)}</b><h3>${loc(c.title)}</h3><p>${loc(c.end)}</p>${note ? `<div class="mgoal">${note}</div>` : ''}</div>`;

function caseBody(s) {
  const c = caseOf(s);
  const n = clues(s);
  const solved = Object.keys(s.book).length;
  const book = `<button class="link mys-booklink" data-act="mysbook">${t('mysBook', { n: solved })}</button>`;
  if (s.done) return `${scene(c, `${t('mysWith', { n: s.done })}`)}<div class="lnote small">${t('mysNextWeek')}</div>${book}`;
  const day = today();
  const list = c.clues.slice(0, n).map((k, i) => `<li><i>${i + 1}</i>${loc(k)}</li>`).join('');
  const more = n >= CLUES ? '' : `<li class="next"><i>${n + 1}</i>${t(s.d === day ? 'mysTomorrow' : 'mysNext')}${canMakeUp(s, day) ? ' ' + t('mysOr', { n: WINS_PER_CLUE - s.win }) : ''}</li>`;
  const rows = c.suspects.map((x) => {
    const out = s.out.includes(x.who);
    const off = out || s.x.includes(x.who);
    return `<button class="mys-s ${off ? 'off' : ''} ${picking && !out ? 'pick' : ''}" data-act="${picking ? 'mysname' : 'myscross'}" data-who="${x.who}" data-w="${s.w}" aria-pressed="${off}" ${out ? 'disabled' : ''}>${face(x.who)}<span><b>${name(x.who)}${out ? ` <u>${t('mysNotThem')}</u>` : ''}</b><q>${loc(x.says)}</q></span></button>`;
  }).join('');
  const act = canAccuse(s) ? `<button class="btn ${picking ? 'pink' : 'green'} xs mys-go" data-act="mysaccuse">${t(picking ? 'mysCancel' : 'mysAccuse')}</button>`
    : `<span class="mys-wait">${s.need > FIRST_ACCUSE && n >= FIRST_ACCUSE ? t('mysNeed') : t('mysFrom', { n: needClues(s) })}</span>`;
  return `<div class="mys-head">${face(c.victim)}<span><small>${loc(c.title)}</small><b>${loc(c.q)}</b></span></div>
${lastIdx >= 0 ? `<div class="mys-last">${t('mysLast', { name: name(CASES[lastIdx].culprit) })}</div>` : ''}
<ol class="mys-clues">${list}${more}</ol>
<div class="mys-hint" aria-live="polite">${denial || t(picking ? 'mysPick' : 'mysSuspects')}</div>
<div class="mys-list">${rows}</div>
<div class="mys-foot">${act}${book}</div>`;
}
function bookBody(s) {
  const back = `<button class="link" data-act="${view === 'book' ? 'myscase' : 'mysbook'}">${t('mysBack')}</button>`;
  if (view !== 'book') return `${scene(CASES[view], t('mysWith', { n: s.book[view] }))}${back}`;
  const rows = Object.keys(s.book).map((k) => `<button class="mys-row" data-act="mysread" data-i="${k}">${face(CASES[k].culprit)}<b>${loc(CASES[k].title)}</b></button>`).join('');
  return `${rows || `<div class="lnote">${t('mysBookEmpty')}</div>`}${back}`;
}
function render() {
  const s = state();
  openSheet('mystery', 'quests lsheet mys', t(view === 'case' ? 'mysCase' : 'mysBookTitle'), view === 'case' ? caseBody(s) : bookBody(s));
}
// a tap on a sheet from a week that has just ended only redraws it
const fresh = (w) => String(state().w) === w;
const redraw = () => { save.commit(); render(); };

export const actions = {
  mystery() {
    const s = state();
    view = 'case';
    picking = false;
    denial = '';
    lastIdx = s.last;
    s.last = -1;
    redraw();
  },
  myscross({ who, w }) {
    if (fresh(w)) cross(save.data, today(), who);
    denial = '';
    redraw();
  },
  mysaccuse() { picking = !picking; denial = ''; render(); },
  mysname({ who, w }) {
    const before = save.data.coins;
    const r = fresh(w) ? accuse(save.data, today(), who) : null;
    picking = false;
    if (r && !r.ok) denial = t('mysNo' + (state().out.length - 1) % 4, { name: name(who) });
    redraw();
    if (!r) return;
    audio.ui(r.ok ? 'rare' : 'err');
    if (r.ok) coinBurst(document.querySelector('#sheet .mgoal'), before, save.data.coins);
  },
  mysbook() { view = 'book'; render(); },
  myscase() { view = 'case'; render(); },
  mysread({ i }) { view = +i; render(); },
};

// ---- the win card (main.js onWin): a cleared Daily or a completed make-up count reveals the next clue ----
// daily: the Daily's day number on its first clear of that day, else 0; campaign: a new level was cleared
export function onWin({ daily, campaign }) {
  const got = daily ? dailyClue(save.data, daily, today()) : campaign ? winClue(save.data, today()) : false;
  if (!got) return;
  const s = state();
  const card = document.querySelector('#modal .card.win');
  const row = card?.querySelector('.row');
  if (!row) return;
  row.insertAdjacentHTML('beforebegin', `<div class="myswin">${LENS}<span><b>${t('mysNewClue')} ${clues(s)}/${CLUES}</b> ${loc(caseOf(s).clues[clues(s) - 1])}</span></div>`);
  // a full card drops its lesser lines, never Next
  for (const sel of ['.rttm', '.paybd', '.ach.inline', '.drec']) if (card.scrollHeight > card.clientHeight + 1) card.querySelector(sel)?.remove();
}
