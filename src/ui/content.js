// Content lane UI: the themed packs past L60 (HUD chip, pack intro, hub notice, the packs sheet), the one-time
// cards for the spring cat and the swivel bed, and the pack hosts moving into the café (as visiting cats).
// main.js calls init() at boot, levelStart() after ui.play() and onWin() after ui.win(). State: save.data.content.
import { defer } from './notice.js';
import { t, lang } from '../i18n.js';
import { save } from '../kit/save.js';
import { assetUrl } from '../game/breeds.js';
import { grant } from '../game/econ.js';
import { VISITORS } from '../game/live.js';
import { packOf } from '../core/content-mech.js';
import { PACKS, HOSTS, PACK_FROM, PACK_LEN, PACK_REWARD, PACK_REWARD_LAP, owedHosts } from '../../data/content.js';
import { preload } from '../game/content.js';
import { allArt } from '../game/assets.js';
import './content.css';

// teaching levels' one-line hint (main.js TUT_KEY)
export const TUT = { 61: 'tutSpring', 81: 'tutSwivel', 101: 'tutLock', 121: 'tutGate', 141: 'tutTwin', 601: 'tutPaint' }; // R13 lessons (schedule 3), R26 paint puddles

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const loc = (o) => (o && typeof o === 'object' ? o[lang()] || o.en || '' : o || '');
const portrait = (host, cls = '') => `<img class="${cls}" src="${assetUrl((HOSTS[host]?.dir || 'r7') + '/vis7_' + host + '.webp')}" alt="" draggable="false" onerror="this.style.visibility='hidden'">`;
const ROMAN = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const packName = (p) => (p.lap ? t('packLap', { name: loc(p.pack.name), lap: ROMAN[p.lap] || p.lap + 1 }) : loc(p.pack.name));

// ---- state (save.data.content; save.js keeps only its own default keys, so this one is read back from storage) ----
function D() {
  const d = save.data;
  if (d.content && typeof d.content === 'object') return d.content;
  let c = null;
  try {
    const raw = JSON.parse(localStorage.getItem('lco_save') || 'null');
    if (raw && raw.content && typeof raw.content === 'object') c = raw.content;
  } catch { /* blocked storage: fresh */ }
  c = c || {};
  for (const k of ['intro', 'seen', 'done', 'hosts']) if (!c[k] || typeof c[k] !== 'object') c[k] = {};
  d.content = c;
  return c;
}

// the pack hosts that already moved in live in the café like the season's visiting cats (nooks, daily visit, gift)
function registerHosts() {
  const d = save.data;
  for (const id of Object.keys(D().hosts)) {
    if (!HOSTS[id]) continue;
    VISITORS[id] = { name: HOSTS[id].name, line: HOSTS[id].line };
    if (d.vis && !d.vis[id]) d.vis[id] = D().hosts[id];
  }
}

// R27: a save already past a pack (cleared before its host existed) gets that host, once, with one line at the hub
export function catchUp() {
  const c = D();
  const day = Math.max(1, Math.floor(Date.now() / 86400000));
  const got = owedHosts(save.data.level, c).map((i) => {
    c.done[i] = 1; // the reward was paid (or the pack predates it): never again
    c.hosts[PACKS[i].host] = day;
    return HOSTS[PACKS[i].host].name;
  });
  if (!got.length) return;
  defer('packcatch', () => (got.length === 1 ? t('packMoved', { host: got[0] }) : t('packCatch', { n: got.length })));
  save.commit();
}

let game = null;
const queue = [];

export function init(o) {
  game = o.game;
  // R26 perf: the pack room of the player's level loads after all the board art, not against it (R27: only that one)
  allArt.then(() => preload(packOf(save.data.level)?.pack.theme));
  catchUp();
  registerHosts();
  // sounds for the new pieces: a pop for the spring's hop, a tick when a bed turns
  const prev = game.on.mech;
  game.on.mech = (e) => {
    if (prev) prev(e);
    if (game.demo || !o.audio) return;
    if (e.type === 'spring' || e.type === 'unlock' || e.type === 'paint') o.audio.pop();
    else if (e.type === 'spin' || e.type === 'gate') o.audio.tick();
  };
  if (import.meta.env && import.meta.env.DEV) {
    window.__qaContent = {
      state: () => JSON.parse(JSON.stringify(D())),
      reset: () => { save.data.content = { intro: {}, seen: {}, done: {}, hosts: {} }; save.commit(); },
      pack: (n) => packOf(n),
      cards: () => [...document.querySelectorAll('#cmodal .card')].map((c) => c.dataset.k),
      mechs: () => (game && game.board ? game.board.cats.filter((c) => c.mech === 'spring' || c.mech === 'swivel').map((c) => ({ id: c.id, mech: c.mech })) : []),
      sheet: () => packsSheet(),
      finish: (n) => onWin(n, true),
    };
  }
}

// ---- level start: the pack room, the HUD chip, and any card owed (pack intro, a new piece) ----
// mark = false (a Shopkeeper's puzzle): a new piece's card still shows, but the campaign keeps its own New! card for it
export function levelStart(n, special, board, mark = true, advancing = false) {
  const p = special ? null : packOf(n);
  if (p) preload(p.pack.theme); // R26: a board in a pack room needs its room now, not after every colour's art
  if (game) {
    game.lv = special ? save.data.level : n;
    game.theme = p ? p.pack.theme : null;
  }
  clearTimeout(storyT);
  document.getElementById('cmodal')?.remove();
  queue.length = 0;
  if (p) chip(p);
  const c = D();
  const ik = p && (p.pack.story && !p.lap ? 's' + p.idx : p.idx); // R27: a save inside L141-300 saw the old lap's card, not this story's opening
  if (p && !c.intro[ik]) {
    c.intro[ik] = 1;
    if (!advancing || (p.pack.story && !p.lap)) queue.push({ k: 'intro', p }); // a story pack opens with its line
  }
  for (const m of ['spring', 'swivel', 'lock', 'gate', 'twin']) {
    if (!c.seen[m] && (board.cats.some((x) => x.mech === m) || (board.objs || []).some((o) => o.kind === m && o.giant == null))) {
      if (mark) c.seen[m] = 1;
      if (!advancing) queue.push({ k: 'mech', m });
    }
  }
  if (!c.seen.paint && board.paint) { // R26: the first painted board (L601 or a daily puzzle)
    if (mark) c.seen.paint = 1;
    if (!advancing) queue.push({ k: 'mech', m: 'paint' });
  }
  save.commit();
  next();
}

// R11: the pack rides inside the level plaque as its second line (it used to hang under it and touch the front
// carrier's 0/3 tag on narrow phones); a tap still opens the packs sheet
function chip(p) {
  const wrap = document.querySelector('#hud .logo-wrap .lvl-pill') || document.querySelector('#hud .logo-wrap');
  if (!wrap) return;
  wrap.classList.add('pk');
  const el = document.createElement('button');
  el.className = 'cpchip';
  el.type = 'button';
  el.style.setProperty('--pc', p.pack.color);
  // the chip counts the board being played (3/20 = the third board of the pack)
  el.innerHTML = `<i></i><span>${esc(t('packChip', { name: packName(p), a: p.i + 1, b: PACK_LEN }))}</span>`;
  el.addEventListener('click', () => packsSheet());
  wrap.appendChild(el);
}

// ---- cards ----
function next() {
  const c = queue.shift();
  if (!c) return;
  if (c.k === 'mech') mechCard(c.m);
  else introCard(c.p);
}

function modal(k, html, cls = '') {
  document.getElementById('cmodal')?.remove();
  const root = document.getElementById('ui') || document.body;
  const el = document.createElement('div');
  el.id = 'cmodal';
  el.className = 'backdrop cpkb';
  el.innerHTML = `<div class="card cpk ${cls}" data-k="${k}">${html}</div>`;
  el.querySelector('[data-cgo]')?.addEventListener('click', () => { el.remove(); next(); });
  root.appendChild(el);
  return el;
}

const SPRING_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <g class="cg"><rect x="4" y="44" width="212" height="48" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <rect x="14" y="52" width="70" height="32" rx="16" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/><circle cx="74" cy="68" r="15" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/>
  <circle cx="69" cy="64" r="2.6" fill="#1d2b53"/><circle cx="80" cy="64" r="2.6" fill="#1d2b53"/>
  <g class="coil"><circle cx="40" cy="40" r="13" fill="#ffd43b" stroke="#fff" stroke-width="3"/><path d="M34 47 46 44 34 40 46 36 34 33" fill="none" stroke="#1d2b53" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
  <rect x="104" y="52" width="56" height="32" rx="16" fill="#5aa9e6" stroke="#1d2b53" stroke-width="3"/>
  <path class="arc" d="M92 52 Q132 2 190 52" fill="none" stroke="#e8590c" stroke-width="4" stroke-dasharray="7 7" stroke-linecap="round"/><path d="M182 42 192 54 177 55" fill="none" stroke="#e8590c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg>`;
const SWIVEL_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <rect x="4" y="4" width="212" height="88" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <g class="spinbed"><circle cx="110" cy="48" r="34" fill="#BD582F"/><circle cx="110" cy="48" r="23" fill="#fff6e5"/><path d="M100 13 110 4 120 13z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.5" stroke-linejoin="round"/></g>
  <circle cx="110" cy="48" r="15" fill="#9b7bea" stroke="#1d2b53" stroke-width="3"/><circle cx="105" cy="45" r="2.4" fill="#1d2b53"/><circle cx="115" cy="45" r="2.4" fill="#1d2b53"/>
  <path d="M150 22a46 46 0 0 1 0 52" fill="none" stroke="#2f9e44" stroke-width="4" stroke-linecap="round"/><path d="M143 70 150 76 156 68" fill="none" stroke="#2f9e44" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="22" y="34" width="44" height="28" rx="14" fill="#6bd36b" stroke="#1d2b53" stroke-width="3" class="leave"/><path d="M28 80 H60" stroke="#1d2b53" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7" opacity=".5"/>
</svg>`;

// R13 cards: the padlock + the gold key, a colour gate before its carrier, two twins holding paws
const LOCK_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <rect x="4" y="4" width="212" height="88" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <rect x="20" y="36" width="64" height="32" rx="16" fill="#9b7bea" stroke="#1d2b53" stroke-width="3"/><circle cx="74" cy="52" r="15" fill="#9b7bea" stroke="#1d2b53" stroke-width="3"/>
  <circle cx="86" cy="30" r="13" fill="#fff" stroke="#1d2b53" stroke-width="2.5"/><path d="M81 29a5 5 0 0 1 10 0" fill="none" stroke="#1d2b53" stroke-width="2.5"/><rect x="79" y="29" width="14" height="10" fill="#ffc93c" stroke="#1d2b53" stroke-width="2"/>
  <rect x="128" y="36" width="64" height="32" rx="16" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/><circle cx="182" cy="52" r="15" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/>
  <circle cx="194" cy="30" r="13" fill="#fff" stroke="#1d2b53" stroke-width="2.5"/><circle cx="189" cy="30" r="4.5" fill="#ffc93c" stroke="#1d2b53" stroke-width="2"/><path d="M193 30h8M198 30v4M201 30v3" stroke="#c98a00" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M120 52H100" stroke="#e8590c" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"/><path d="M106 45 98 52 106 59" fill="none" stroke="#e8590c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const GATE_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <rect x="4" y="4" width="212" height="88" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <rect x="14" y="40" width="58" height="30" rx="15" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/><circle cx="64" cy="55" r="14" fill="#ff8a3d" stroke="#1d2b53" stroke-width="3"/>
  <g fill="#5aa9e6" stroke="#1d2b53" stroke-width="2.5" stroke-linejoin="round"><path d="M92 74V44l5-7 5 7v30z"/><path d="M108 74V46l4-6 4 6v28z"/><path d="M122 74V46l4-6 4 6v28z"/><path d="M136 74V44l5-7 5 7v30z"/><rect x="90" y="54" width="58" height="7"/></g>
  <rect x="166" y="34" width="40" height="34" rx="6" fill="#5aa9e6" stroke="#1d2b53" stroke-width="3"/><path d="M172 34v-8h28v8" fill="none" stroke="#1d2b53" stroke-width="3"/><path d="M178 80h16" stroke="#1d2b53" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 6"/>
</svg>`;
const TWIN_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <rect x="4" y="4" width="212" height="88" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <rect x="70" y="16" width="30" height="64" rx="15" fill="#6bd36b" stroke="#1d2b53" stroke-width="3"/><circle cx="85" cy="24" r="14" fill="#6bd36b" stroke="#1d2b53" stroke-width="3"/>
  <rect x="120" y="16" width="30" height="64" rx="15" fill="#6bd36b" stroke="#1d2b53" stroke-width="3"/><circle cx="135" cy="24" r="14" fill="#6bd36b" stroke="#1d2b53" stroke-width="3"/>
  <path d="M98 40h24" stroke="#1d2b53" stroke-width="9" stroke-linecap="round"/><path d="M98 40h24" stroke="#ffe14d" stroke-width="5" stroke-linecap="round"/>
  <path d="M110 40l-7-11h14zM110 40l-7 11h14z" fill="#ffe14d" stroke="#1d2b53" stroke-width="2" stroke-linejoin="round"/>
  <path d="M85 8V2M135 8V2" stroke="#2f9e44" stroke-width="4" stroke-linecap="round"/><path d="M79 6l6-6 6 6M129 6l6-6 6 6" fill="none" stroke="#2f9e44" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
// R26: a pink cat runs through a blue puddle and comes out blue
const PAINT_SVG = `<svg viewBox="0 0 220 96" class="cpill" aria-hidden="true">
  <rect x="4" y="4" width="212" height="88" rx="10" fill="#fff0d3" stroke="#e8d5b0" stroke-width="2"/>
  <rect x="12" y="34" width="58" height="30" rx="15" fill="#ff7fb0" stroke="#1d2b53" stroke-width="3"/><circle cx="62" cy="49" r="14" fill="#ff7fb0" stroke="#1d2b53" stroke-width="3"/>
  <circle cx="57" cy="45" r="2.4" fill="#1d2b53"/><circle cx="67" cy="45" r="2.4" fill="#1d2b53"/>
  <path d="M86 49h14" stroke="#1d2b53" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 6" opacity=".5"/>
  <path d="M110 34c10-6 22-4 26 4s8 6 6 15-12 12-22 10-20-4-20-14 2-11 10-15z" fill="#1d8ef5" stroke="#0f4f8a" stroke-width="2.5"/><circle cx="104" cy="70" r="4" fill="#1d8ef5" stroke="#0f4f8a" stroke-width="2"/><circle cx="146" cy="32" r="3" fill="#1d8ef5" stroke="#0f4f8a" stroke-width="2"/>
  <ellipse cx="114" cy="40" rx="6" ry="3" fill="#fff" opacity=".6" transform="rotate(-25 114 40)"/>
  <rect x="152" y="34" width="44" height="30" rx="15" fill="#1d8ef5" stroke="#1d2b53" stroke-width="3"/><circle cx="196" cy="49" r="14" fill="#1d8ef5" stroke="#1d2b53" stroke-width="3"/>
  <circle cx="191" cy="45" r="2.4" fill="#1d2b53"/><circle cx="201" cy="45" r="2.4" fill="#1d2b53"/>
  <path d="M146 80h52" stroke="#e8590c" stroke-width="4" stroke-linecap="round" stroke-dasharray="7 7"/><path d="M192 73 200 80 192 87" fill="none" stroke="#e8590c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const CARD_SVG = { spring: SPRING_SVG, swivel: SWIVEL_SVG, lock: LOCK_SVG, gate: GATE_SVG, twin: TWIN_SVG, paint: PAINT_SVG };

function mechCard(m) {
  modal('mech', `<div class="cpbadge">${esc(t('mechNew'))}</div>
<h2 class="cpt">${esc(t(m + 'Title'))}</h2>
${CARD_SVG[m]}
<p class="cpb">${esc(t(m + 'Body'))}</p>
<p class="cptip">${esc(t(m + 'Tip'))}</p>
<button class="btn green sm" type="button" data-cgo>${esc(t('gotIt'))}</button>`, 'mech');
}

const mechName = (m) => t(m + 'Title');

function introCard(p) {
  const host = HOSTS[p.pack.host];
  const sub = p.lap ? t('packIntroLap', { c: PACK_REWARD_LAP.coins }) : t('packIntroSub', { host: host.name });
  const teach = !p.lap && p.pack.teach ? `<div class="cpnew">${esc(t('packNewMech', { mech: mechName(p.pack.teach) }))}</div>` : '';
  modal('intro', `<div class="cpband" style="--pc:${p.pack.color}"><small>${esc(t('packN', { n: p.idx + 1 }))}</small><b>${esc(packName(p))}</b></div>
<div class="cphost">${portrait(p.pack.host, 'cpimg')}<div><p class="cpb">${esc(loc(p.pack.blurb))}</p><p class="cpsub">${esc(sub)}</p></div></div>
${p.pack.story && !p.lap ? `<p class="cpstory">${esc(loc(p.pack.story.open))}</p>` : ''}
${teach}
<button class="btn green sm" type="button" data-cgo>${esc(t('packGo'))}</button>`, 'intro');
}

// the story's middle (after 10 of 20) and end: a small card over the win screen, so pressing Next still meets it
let storyT = 0;
function storyCard(p, key) {
  const host = HOSTS[p.pack.host];
  clearTimeout(storyT);
  storyT = setTimeout(() => {
    if (!document.querySelector('#modal .card.win')) return;
    modal('story', `<div class="cpband" style="--pc:${p.pack.color}"><small>${esc(packName(p))}</small><b>${esc(key === 'end' ? t('packEnd') : host.name)}</b></div>
${portrait(p.pack.host, 'cpface')}<p class="cpstory">${esc(loc(p.pack.story[key]))}</p>
${key === 'end' ? `<div class="cprew">${esc(t('packMoved', { host: host.name }))}</div>` : ''}
<button class="btn green sm" type="button" data-cgo>${esc(t('gotIt'))}</button>`, 'story');
  }, 1400); // after the paws have popped
}

// Older saves have one pending pack. A long run can finish several before visiting the map.
export function hubNotices() {
  const c = D();
  if (!c.pend) return;
  for (const p of Array.isArray(c.pend) ? c.pend : [c.pend]) {
    if (!p?.pack) continue;
    const host = HOSTS[p.pack.host];
    defer('pack' + p.idx, () => p.lap || !host ? t('packDone', { name: p.name }) : t('packToast', { name: p.name, host: host.name }));
  }
  delete c.pend;
  save.commit();
}

// the packs sheet (from the HUD chip): the twelve themes, progress and their hosts, opened at the current one
export function packsSheet() {
  const lv = save.data.level;
  const rows = PACKS.map((pk, i) => {
    const from = PACK_FROM + i * PACK_LEN;
    const a = D().done[i] ? PACK_LEN : Math.min(PACK_LEN, Math.max(0, lv - from));
    const host = HOSTS[pk.host];
    const home = !!D().hosts[pk.host];
    const open = lv >= from;
    const what = home ? `<small class="cpbio">${esc(loc(host.bio))}</small>` : `<small>${esc(open ? t('packHostLocked') : t('packLocked', { n: from }))}</small>`;
    return `<div class="cprow ${open ? '' : 'lock'} ${home ? 'home' : ''}" style="--pc:${pk.color}">${portrait(pk.host, 'cprimg' + (home ? '' : ' sil'))}<div class="cprt"><b>${esc(loc(pk.name))}${home ? ` · ${esc(host.name)}` : ''}</b>${what}<span class="cpbar"><i style="width:${(a / PACK_LEN) * 100}%"></i><em>${esc(t('packProgress', { a, b: PACK_LEN }))}</em></span></div></div>`;
  }).join('');
  const el = modal('sheet', `<h2 class="cpt">${esc(t('packsTitle'))}</h2><div class="cprows">${rows}</div><button class="btn green sm" type="button" data-cgo>${esc(t('gotIt'))}</button>`, 'sheet');
  const cur = el.querySelectorAll('.cprow')[(packOf(lv)?.idx || 0) % PACKS.length];
  const list = el.querySelector('.cprows');
  list.scrollTop = cur.offsetTop - list.offsetTop - cur.offsetHeight;
  el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
}

// ---- a win: the last level of a pack, first clear, pays the pack reward and moves its host in ----
export function onWin(n, first) {
  const p = packOf(n);
  if (!first || !p) return;
  if (p.pack.story && !p.lap && p.i === PACK_LEN / 2 - 1) storyCard(p, 'mid');
  if (n !== p.to) return;
  const c = D();
  if (c.done[p.idx]) return;
  c.done[p.idx] = 1;
  const d = save.data;
  const host = HOSTS[p.pack.host];
  if (!c.hosts[p.pack.host]) {
    c.hosts[p.pack.host] = Math.max(1, Math.floor(Date.now() / 86400000));
    registerHosts();
  }
  grant(d, p.idx < 4 ? PACK_REWARD : PACK_REWARD_LAP);
  if (p.pack.story && !p.lap) storyCard(p, 'end');
  if (!Array.isArray(c.pend)) c.pend = c.pend ? [c.pend] : [];
  c.pend.push({ idx: p.idx, lap: p.lap, name: packName(p), pack: { host: p.pack.host } });
  save.commit();
}
