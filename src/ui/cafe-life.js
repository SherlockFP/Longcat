// Café life (R19): residents are pets, not props. A tap plays one of three reactions in rotation (CSS on the sprite
// only), a long press or a second tap within 1.5 s opens a small profile card (name, mood, likes, days here, rename), and
// a resident whose favourite furniture is built sits on it (position only) with a one-line toast the first time.
// R20: each resident also lives on its own: every 8-15 s ONE resident (rarely a pair) switches to another activity from
// data/cafe-life.js (nap, eat, groom, look, play, sit), at a built piece of furniture or in place. A pose is a static
// CSS translate/rotate/scale on the .guest (data-pose), a move is a layout anchor (hub.js keeps it clear of everything).
// setTimeout only: it stops when the café closes or the tab hides, and a re-layout or tap re-arms it. A pet wakes it up.
// Pure view over the existing ui.pet tap (data-act="pet" -> main.js: mrrp, haptic, the day's first heart): this file only
// adds the variation. Saves under save.data.cafeLife { names, since, fav, rx, acc }, always read through life().
// R23: acc = { resident id: accessory id }: a small SVG overlay on the sprite (acc-art.js, anchored by data/cafe-life.js HD), picked on the card.
import './cafe-life.css';
import '../i18n-cafe-life.js';
import { t, lang } from '../i18n.js';
import { save } from '../kit/save.js';
import { audio } from '../kit/audio.js';
import { assetUrl } from '../game/breeds.js';
import { RESIDENTS, ALL_TASKS, loc } from '../game/cafe.js';
import { dayOf } from '../game/econ.js';
import { LIFE, DEFAULT } from '../../data/cafe-life.js';
import { moodOf, moodLine } from './talk.js';
import { ACCS, owns as accOwns, wornBy, equip as accEquip, count as accCount, state as accState } from '../game/acc.js';
import { accSvg, accOverlay } from './acc-art.js';
import { accName } from './acc-ui.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const SEL = '#cafe.on .guest.g7:not(.visitor)';
const REACTIONS = ['purr', 'roll', 'yawn', 'chase', 'wiggle'];
const SOUND = { purr: () => audio.ui('sparkle'), roll: () => audio.mrrp(1), chase: () => audio.mrrp(2) };
const today = () => dayOf(Date.now());

// the save slice, repaired in place: a missing or hand-edited save never crashes the café
function life() {
  const d = save.data;
  if (!isObj(d.cafeLife)) d.cafeLife = {};
  for (const k of ['names', 'since', 'fav', 'rx', 'acc']) if (!isObj(d.cafeLife[k])) d.cafeLife[k] = {};
  return d.cafeLife;
}
export const clean = (v) => [...String(v ?? '').replace(/[<>&"'`\\\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('');
const base = (id) => (RESIDENTS.find((r) => r.id === id) || {}).name || id;
export const nameOf = (id) => clean(life().names[id]) || base(id);
const infoOf = (id) => ({ ...DEFAULT, ...(LIFE[id] || {}) });
const reactions = (id) => { const r = infoOf(id).rx; return Array.isArray(r) && r.length ? r.filter((x) => REACTIONS.includes(x)) : DEFAULT.rx; };

// ---- favourite spot: where the resident's favourite piece stands in this room (stage px) or null ----
const furnEl = (room, id) => { const im = id && room.querySelector(`.d7:not(.tbd) img[src*="decor_${id}.webp"]`); return im ? im.parentElement : null; };
export function favSpot(room, id, S) {
  const el = furnEl(room, (cur[id] && cur[id].at) || infoOf(id).fav); // R20: the piece it is using now, else its favourite
  if (!el) return null;
  const pct = (v) => (parseFloat(v) || 0) / 100 * S;
  return { x: pct(el.style.left), y: pct(el.style.top) - 0.12 * pct(el.style.width), fw: pct(el.style.width), z: (parseInt(el.style.zIndex, 10) || 0) + 1 }; // z: in front of the piece it sits on
}

// ---- R20 autonomous activities: cur[id] = { pose, at (furniture id | null), mate } ----
const cur = {};
let layoutFn = null;
export const lifeLayout = (fn) => { layoutFn = fn; };
const guestEls = () => [...document.querySelectorAll('#cafe.on .guest.g7:not(.visitor):not([hidden])')].filter((g) => g.offsetParent);
const gOf = (id) => document.querySelector(`#cafe.on .guest.g7[data-id="${id}"]:not(.visitor)`);
const actsOf = (id) => infoOf(id).acts || DEFAULT.acts;
// sets one resident's activity; false when its furniture is not built. Re-lays the room only when the anchor moves.
function setAct(id, pose, at = null) {
  const g = gOf(id);
  const room = g && g.closest('.room');
  if (!room || (at && !furnEl(room, at))) return false;
  const moved = ((cur[id] && cur[id].at) || null) !== at;
  cur[id] = { pose, at };
  if (moved && layoutFn) layoutFn(); else paint(room);
  return true;
}
function paint(room) {
  room.querySelectorAll('.guest.g7:not(.visitor)').forEach((g) => {
    const c = cur[g.dataset.id];
    if (c && c.pose) g.dataset.pose = c.pose; else g.removeAttribute('data-pose');
    const m = c && c.mate && room.querySelector(`.guest.g7[data-id="${c.mate}"]`);
    if (m) g.style.setProperty('--lean', (parseFloat(m.style.left) >= parseFloat(g.style.left) ? 1 : -1)); // leans towards its mate
  });
}
// one change: a random resident takes another activity; now and then two residents sit together on a piece of furniture
function change(force) {
  const gs = guestEls();
  if (!gs.length) return;
  const room = gs[0].closest('.room');
  const pool = gs.length > 1 ? gs.filter((g) => g.dataset.id !== change.last) : gs;
  const id = (force || pool[Math.floor(Math.random() * pool.length)].dataset.id);
  change.last = id;
  const mate = cur[id] && cur[id].mate;
  if (mate && cur[mate]) cur[mate] = { pose: 'sit', at: cur[mate].at }; // the pair ends: the other stays where it is
  if (gs.length > 1 && !mate && Math.random() < 0.12) {
    const other = gs.find((g) => g.dataset.id !== id).dataset.id;
    const at = (actsOf(id).find(([, f]) => f && furnEl(room, f)) || [])[1] || null;
    cur[other] = { pose: 'pair', at, mate: id };
    cur[id] = { pose: 'pair', at, mate: other };
    if (layoutFn) layoutFn();
    return;
  }
  const prev = cur[id] || {};
  const ok = actsOf(id).filter(([p, f]) => (!f || furnEl(room, f)) && !(prev.pose === p && (prev.at || null) === f));
  const [pose, at] = ok.length ? ok[Math.floor(Math.random() * ok.length)] : ['sit', null];
  setAct(id, pose, at);
}
let tm = 0;
function arm() {
  if (tm || document.hidden) return;
  tm = setTimeout(() => {
    tm = 0;
    if (document.hidden || !guestEls().length) return; // closed or hidden: the next layout / visibilitychange re-arms
    if (!document.querySelector('#modal, #sheet, #arrival, #cafecard')) change();
    arm();
  }, 8000 + Math.random() * 7000);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(tm); tm = 0; } else arm(); });

// R23: the accessory overlay of one resident element (a guest button or the card picture): replaced only when it changed
function syncAcc(host, id) {
  const want = accOwns(save.data, life().acc[id]) ? life().acc[id] : '';
  const old = host.querySelector(':scope > .acc7');
  if ((old ? old.dataset.acc : '') === want) return;
  if (old) old.remove();
  const o = want && accOverlay(id, want);
  if (o) host.appendChild(o);
}
const syncAll = () => document.querySelectorAll('.guest.g7[data-id]:not(.visitor)').forEach((g) => syncAcc(g, g.dataset.id));

// after every room layout: names on the guests (screen readers), the move-in day, the first-time favourite toast
export function lifeTouch(room) {
  const L = life();
  const day = today();
  let told = false; // one toast per layout, however many favourites were just found
  paint(room);
  arm();
  room.querySelectorAll('.guest.g7:not(.visitor)').forEach((g) => {
    const id = g.dataset.id;
    g.setAttribute('aria-label', nameOf(id));
    syncAcc(g, id);
    if (!(L.since[id] > 0)) L.since[id] = day;
    const el = !told && !L.fav[id] && furnEl(room, infoOf(id).fav);
    if (el && !document.querySelector('#modal, #sheet, #arrival')) { // never over the arrival card
      L.fav[id] = 1;
      told = true;
      const task = ALL_TASKS.find((x) => x.id === infoOf(id).fav);
      toast(t('clFav', { name: nameOf(id), thing: loc(task && task.name).toLocaleLowerCase(lang()) }));
      save.commitSoon();
    }
  });
}
function toast(text) {
  document.querySelectorAll('.cltoast').forEach((e) => e.remove()); // a quick floor switch stacked two bubbles into one garbled one
  const el = document.createElement('div');
  el.className = 'toast cltoast'; // R24: up under the café bar, off the build area
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

// ---- reactions: the n-th tap of a resident plays its n-th reaction (kept across visits) ----
function react(g) {
  const id = g.dataset.id;
  const L = life();
  const rx = reactions(id);
  const n = Number.isInteger(L.rx[id]) && L.rx[id] >= 0 ? L.rx[id] : 0;
  const name = rx[n % rx.length];
  L.rx[id] = (n + 1) % 1000;
  save.commitSoon();
  if (cur[id]) { cur[id].pose = null; g.removeAttribute('data-pose'); } // a pet wakes it up
  REACTIONS.forEach((k) => g.classList.remove('rx-' + k));
  g.classList.add('rx-' + name); // ui.pet (next, in the bubble phase) restarts .petted, which starts this animation
  if (SOUND[name]) SOUND[name]();
}

// ---- R23: the accessory row of the profile card: owned ones, one tap wears it (it leaves whoever wore it), a second tap takes it off ----
function accRow(id, pic) {
  const row = document.createElement('div');
  row.className = 'ccacc';
  row.setAttribute('aria-label', t('accSlot', { name: nameOf(id) }));
  const mk = (a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.acc = a.id;
    b.setAttribute('aria-label', accName(a.id));
    b.title = accName(a.id);
    b.innerHTML = accSvg(a.id);
    return b;
  };
  const paint = () => row.querySelectorAll('button').forEach((b) => {
    const w = wornBy(save.data, b.dataset.acc);
    b.classList.toggle('on', w === id);
    b.classList.toggle('other', !!w && w !== id);
  });
  row.append(...ACCS.filter((a) => accOwns(save.data, a.id)).map(mk));
  row.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    accEquip(save.data, id, wornBy(save.data, b.dataset.acc) === id ? '' : b.dataset.acc);
    save.commitSoon();
    audio.ui('sparkle');
    paint();
    syncAcc(pic, id);
    syncAll();
  };
  paint();
  return row;
}

// ---- the profile card ----
let card = null;
const closeCard = () => { if (card) card.remove(); card = null; };
const isOpen = () => !!card && card.isConnected;

function openCard(g) {
  closeCard();
  const id = g.dataset.id;
  const info = infoOf(id);
  const L = life();
  const task = ALL_TASKS.find((x) => x.id === info.fav);
  const food = t(info.fav ? 'clFood_' + id : 'clFood_any');
  const likes = task ? t('clLikes', { a: loc(task.name), b: food }) : t('clLikes1', { a: food });
  const days = Math.max(0, today() - (L.since[id] > 0 ? L.since[id] : today()));
  const since = days === 0 ? t('clSince0') : days === 1 ? t('clSince1') : t('clSinceN', { n: days });
  card = document.createElement('div');
  card.id = 'cafecard';
  card.setAttribute('role', 'dialog');
  card.tabIndex = -1;
  card.dataset.id = id;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const img = el('img', 'ccimg');
  img.src = assetUrl(`r7/res7_${id}_idle.webp`);
  img.alt = '';
  img.draggable = false;
  const head = el('div', 'cchead');
  const h = el('b', 'ccname', nameOf(id));
  head.append(h, el('i', 'ccmood', t('clMood_' + moodOf(id))));
  const top = el('div', 'cctop');
  const pic = el('span', 'ccpic');
  pic.append(img);
  syncAcc(pic, id);
  top.append(pic, head);
  const rename = el('button', 'ccbtn', t('clRename'));
  const close = el('button', 'ccbtn ghost', t('clClose'));
  const row = el('div', 'ccrow');
  row.append(rename, close);
  const form = el('form', 'ccform');
  form.hidden = true;
  const input = el('input');
  input.maxLength = 12;
  input.placeholder = t('clNamePh');
  input.setAttribute('aria-label', t('clRename'));
  input.autocomplete = 'off';
  const ok = el('button', 'ccbtn', t('clSave'));
  ok.type = 'submit';
  form.append(input, ok);
  card.append(top, el('p', 'cclikes', likes), el('p', 'ccsince', since), el('p', 'ccline', '“' + moodLine(id) + '”'));
  if (accCount(save.data)) card.append(accRow(id, pic)); // R23: pick an accessory (none = take it off)
  const stories = el('button', 'ccbtn ccbook', t('memTitle'));
  stories.dataset.act = 'memories';
  stories.dataset.cat = id;
  const icon = el('img');
  icon.src = assetUrl('r7/fr_letter.webp');
  icon.alt = '';
  stories.prepend(icon);
  card.append(stories, form, row);
  const setName = (v) => {
    const c = clean(v);
    if (c && c !== base(id)) L.names[id] = c; else delete L.names[id];
    save.commitSoon();
    h.textContent = nameOf(id);
    document.querySelectorAll(`.guest.g7[data-id="${id}"]`).forEach((x) => x.setAttribute('aria-label', nameOf(id)));
    card.setAttribute('aria-label', t('clCard', { name: nameOf(id) }));
    form.hidden = true;
    row.hidden = false;
    card.focus();
  };
  card.setAttribute('aria-label', t('clCard', { name: nameOf(id) }));
  rename.onclick = () => { form.hidden = false; row.hidden = true; input.value = nameOf(id); input.focus(); input.select(); };
  form.onsubmit = (e) => { e.preventDefault(); setName(input.value); };
  close.onclick = closeCard;
  card.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeCard(); g.focus(); } };
  document.getElementById('ui').appendChild(card);
  card.focus();
}

// ---- taps: capture phase, so a reaction class is set before ui.pet shows .petted ----
let lastId = '';
let lastAt = -1e9;
let swallow = false;
let pressT = 0;
let px = 0;
let py = 0;
const guestOf = (e) => e.target.closest && e.target.closest(SEL);

document.addEventListener('click', (e) => {
  const g = guestOf(e);
  if (!g) return;
  if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); return; } // the long press already opened the card
  const id = g.dataset.id;
  const again = lastId === id && performance.now() - lastAt < 1500;
  lastId = id;
  lastAt = performance.now();
  if (again && !document.querySelector('#modal, #sheet, #arrival')) { lastAt = -1e9; openCard(g); return; }
  react(g);
}, true);
document.addEventListener('pointerdown', (e) => {
  if (isOpen() && !card.contains(e.target)) { closeCard(); lastAt = -1e9; } // outside tap closes (and the tap itself is a plain pet)
  const g = guestOf(e);
  clearTimeout(pressT);
  if (!g) return;
  px = e.clientX;
  py = e.clientY;
  pressT = setTimeout(() => { swallow = true; lastAt = -1e9; openCard(g); }, 550);
}, true);
const unpress = () => { clearTimeout(pressT); if (swallow) setTimeout(() => { swallow = false; }, 400); }; // no click came: forget it
document.addEventListener('pointerup', unpress, true);
document.addEventListener('pointercancel', unpress, true);
document.addEventListener('pointermove', (e) => { if (pressT && Math.hypot(e.clientX - px, e.clientY - py) > 10) clearTimeout(pressT); }, true);
document.addEventListener('contextmenu', (e) => { if (guestOf(e)) e.preventDefault(); }, true); // a long press must not open the browser menu

if (import.meta.env && import.meta.env.DEV) {
  window.__qaLife = {
    open: (id) => { const g = document.querySelector(`${SEL}[data-id="${id}"]`); if (!g) return false; openCard(g); return true; },
    rx: (id) => { const g = document.querySelector(`${SEL}[data-id="${id}"]`); return g ? [...g.classList].filter((c) => c.startsWith('rx-')) : []; },
    act: (id, pose, at = null) => setAct(id, pose, at),
    pair: (a, b, at = null) => { cur[a] = { pose: 'pair', at, mate: b }; cur[b] = { pose: 'pair', at, mate: a }; if (layoutFn) layoutFn(); return true; },
    step: () => { change(); },
    poses: () => Object.fromEntries(guestEls().map((g) => [g.dataset.id, g.dataset.pose || ''])),
    state: () => JSON.parse(JSON.stringify(life())),
    acc: () => ({ acc: JSON.parse(JSON.stringify(accState(save.data))), coins: save.data.coins }),
    equip: (id, acc) => { accEquip(save.data, id, acc); syncAll(); return true; },
  };
}
