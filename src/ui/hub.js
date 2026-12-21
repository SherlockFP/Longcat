// Hub lane (R10): the home level map, the resident layout in the café rooms, the wide-screen side panels and the
// keyboard shortcuts. ui.js calls hubAfter(screen, info) once a screen is mounted; main.js calls home() when the player
// comes back to the hub (the map is the first thing they see). Pure view: every tap goes through the ui.js click
// delegation (a data-act button), so the game logic stays in main.js.
import './hub.css';
import { t, lang } from '../i18n.js';
import { assetUrl } from '../game/breeds.js';
import { mapBg, mapTheme, deskFor } from './look-world.js';
import { save } from '../kit/save.js';
import { levelKind, TEACH } from '../core/generate.js';
import { RESIDENTS, isBuilt } from '../game/cafe.js';
import { taskDone } from '../game/econ.js';
import { cardsOwned, WEEKS } from '../game/r10.js';
import { CHAPTER_LEN, CHAPTERS, MAP } from '../../data/hub.js';
import { goalsHtml, featGoalHtml, featGoal } from './live.js';
import { favSpot, lifeTouch, lifeLayout } from './cafe-life.js'; // R19 café life: favourite spots, names
import { retMap, retRoom, retPanel } from './r11-ret.js'; // R11 retention lane: the album card, the hang card
import { decorateChapter, decorateMap, dockPill, chapterName as bossChapter } from './boss.js'; // boss lane: castle nodes, chest markers, the next-chest pill
import { nextChest, MINI } from '../game/boss.js';
import { packOf } from '../core/content-mech.js'; // R27: the pack's colour ribbon on the chapter signs

const root = document.getElementById('ui');
const r7 = (name, cls = '') => `<img class="${cls}" src="${assetUrl('r7/' + name + '.webp')}" alt="" draggable="false">`;
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const loc = (o) => (o && typeof o === 'object' ? o[lang()] || o.en || '' : o || '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const state = () => { const d = save.data; if (!d.hub || typeof d.hub !== 'object') d.hub = { seen: 0 }; return d.hub; };

let mapOn = true; // the hub opens on the level map; the House tab (or any room action) shows the café rooms
let last = { screen: '', info: null };
let mapScroll = null; // { lv, top }: where the player scrolled the map, kept across hub redraws

export const chapterOf = (n) => Math.floor((n - 1) / CHAPTER_LEN) + 1;
export const chapterName = (c) => (c <= CHAPTERS.length ? loc(CHAPTERS[c - 1]) : bossChapter(c, CHAPTERS.length)); // boss lane: generated names past the named stops

// ---- entry points ----
export function home() { mapOn = true; mapScroll = null; }
export function roomMode() { mapOn = false; } // R11 ret: a completed album page sends the player to a room
export const mapShown = () => mapOn && !!document.querySelector('#cafe.on .hubmap');

export function hubAfter(screen, info) {
  last = { screen, info };
  deskFor(chapterOf(save.data.level));
  if (screen === 'cafe') {
    tabs(info);
    if (mapOn) showMap(info); else { hideMap(); layoutResidents(); }
    retRoom(info, mapOn);
  }
  panels();
}

// actions that only make sense in the rooms leave the map first (the build card, the goals strip, the House tab)
const ROOM_ACTS = new Set(['cafeview', 'cafearea', 'build', 'streetbuild', 'reno', 'party', 'jartap', 'reqtap']);
root.addEventListener('click', (e) => {
  const h = e.target.closest('[data-hub]');
  if (h && h.dataset.hub === 'map') {
    if (!mapOn) { mapOn = true; mapScroll = null; if (last.screen === 'cafe') { tabs(last.info); showMap(last.info); } }
    return;
  }
  const a = e.target.closest('[data-act]');
  if (a && mapOn && ROOM_ACTS.has(a.dataset.act) && document.querySelector('#cafe.on')) {
    mapOn = false;
    hideMap();
  }
}, true);

// ---- tab bar: Map first, the old Home tab becomes House ----
const MAP_SVG = '<svg class="hmicon" viewBox="0 0 32 32"><path d="M3 7.5 11 4l10 3.5L29 4v20.5L21 28l-10-3.5L3 28z" fill="#fff0d3" stroke="#8e5530" stroke-width="2.2" stroke-linejoin="round"/><path d="M11 4v20.5M21 7.5V28" stroke="#d9b98a" stroke-width="1.6"/><path d="M6.5 22c3-1 3.5-5 7-6s5.5 2.5 8.5 0" fill="none" stroke="#bd582f" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.5 3.2"/><path d="M23.5 6.5a3.6 3.6 0 0 1 3.6 3.6c0 2.8-3.6 6.2-3.6 6.2s-3.6-3.4-3.6-6.2a3.6 3.6 0 0 1 3.6-3.6z" fill="#e5484d" stroke="#8e5530" stroke-width="1.4"/><circle cx="23.5" cy="10.1" r="1.3" fill="#fff6e5"/></svg>';
function tabs(info) {
  const bar = document.querySelector('#cafe .tabbar');
  if (!bar) return;
  const house = bar.querySelector('.tab[data-act="cafeview"]');
  if (house) {
    house.classList.toggle('on', !mapOn);
    const sp = house.querySelector('span');
    if (sp) sp.textContent = t('houseTab');
    house.setAttribute('aria-label', t('houseTab'));
    // something waits in the rooms (a build, a request, a full jar): a dot on House while the map is up
    const k = info && info.live && info.live.spot && info.live.spot.k;
    let dot = house.querySelector('.dot.hm');
    if (mapOn && ['build', 'req', 'jar'].includes(k)) { if (!dot) house.insertAdjacentHTML('beforeend', '<i class="dot hm"></i>'); } else if (dot) dot.remove();
  }
  let mt = bar.querySelector('.hmtab');
  if (!mt) { bar.insertAdjacentHTML('afterbegin', `<button class="tab hmtab" data-hub="map" aria-label="${t('mapTab')}">${MAP_SVG}<span>${t('mapTab')}</span></button>`); mt = bar.querySelector('.hmtab'); }
  mt.classList.toggle('on', mapOn);
  document.getElementById('cafe').classList.toggle('hm-on', mapOn);
}

// ---- the level map ----
// R27: every chapter is one painted plate (public/assets/r27/map_NN.webp, built by art-src/r27/build_map.py from MAP in
// data/hub.js): the ground, the cobbled road, houses, trees, lamps and their shadows are a single image, so scrolling only
// moves a few textures. The whole road from level 1 to the end of the next chapter scrolls; only the chapters near the
// view are in the DOM (nodes, paw prints, sign, chests, a little life in the air).
const PAD_BOT = 84; // design px under chapter 1: the goals strip covers the room's bottom
const PAD_TOP = 128; // over the last chapter: the clouds
const NEAR = 900; // px: a chapter this close to the view is mounted (at first only what shows: the rest 700 ms later)
const MAP_TOP_CLEAR = 72; // the next castle's centre (a chest marker's, + 22) at least this far under the view's top (the coin bar)
const plateNo = (c) => (c - 1) % MAP.road.length;
function geometry(cur, W) {
  const k = W / MAP.w;
  const chapters = chapterOf(cur) + 1;
  const H = Math.round((PAD_TOP + chapters * MAP.h + PAD_BOT) * k);
  const foot = (c) => H - (PAD_BOT + (c - 1) * MAP.h) * k; // the lower edge of a chapter
  const node = (lv) => {
    const c = chapterOf(lv), i = lv - 1 - (c - 1) * CHAPTER_LEN;
    return { x: (MAP.cx + MAP.road[plateNo(c)][i]) * k, y: foot(c) - (MAP.base + i * MAP.gap) * k };
  };
  // between two levels: the same Catmull-Rom curve the plates are painted with
  const pos = (lv) => {
    const a = Math.floor(lv), t = lv - a;
    if (!t) return node(a);
    const [p0, p1, p2, p3] = [a - 1, a, a + 1, a + 2].map((n) => node(Math.max(1, n)));
    const f = (q) => p1[q] + 0.5 * t * (p2[q] - p0[q] + t * (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q] + t * (3 * (p1[q] - p2[q]) + p3[q] - p0[q])));
    return { x: f('x'), y: f('y') };
  };
  return { k, W, H, chapters, foot, pos, mid: MAP.cx * k };
}
const inner = (G, x) => (x > G.mid + 1 ? 'l' : 'r'); // the side with more room: the road's bends lean away from it

const starRow = (n) => `<i class="hmstars">${[1, 2, 3].map(k => `<img class="${k <= n ? 'on' : ''}" alt="" src="${assetUrl(`r27/paw_${k <= n ? 'on' : 'off'}.webp`)}">`).join('')}</i>`;
const r27 = (name, cls) => `<img class="${cls}" src="${assetUrl('r27/' + name + '.webp')}" alt="" draggable="false">`;

// the decoded plates stay with their <img>, so a hub redraw or a scroll back never flashes the bare ground
const plates = new Map();
function plate(c) {
  const n = plateNo(c) + 1;
  let im = plates.get(c);
  if (!im) {
    im = new Image();
    im.className = 'hmplate';
    im.alt = '';
    im.draggable = false;
    im.decoding = 'async';
    im.onload = () => im.classList.add('in');
    im.src = assetUrl(`r27/map_${String(n).padStart(2, '0')}.webp`);
  }
  plates.delete(c);
  plates.set(c, im); // most recently used last
  if (plates.size > 5) plates.delete(plates.keys().next().value);
  return im;
}

const PAW = 'M0 1.2c1.9 0 3.6 1.7 3.6 3.3C3.6 6 2.2 6.3 0 6.3S-3.6 6-3.6 4.5C-3.6 2.900-1.900 1.200 0 1.200zM-4.300-1.600a1.500 1.900 0 1 0 .01 0zM4.300-1.600a1.500 1.900 0 1 0 .01 0zM-1.600-4a1.400 1.900 0 1 0 .01 0zM1.600-4a1.400 1.900 0 1 0 .01 0z';
function trail(G, c, a, b) { // paw prints on the road the player has walked
  let d = '';
  for (let lv = a; lv < b; lv++) {
    for (const [j, t] of [0.34, 0.5, 0.66].entries()) {
      const p = G.pos(lv + t), q = G.pos(lv + t + 0.02);
      const an = Math.atan2(q.y - p.y, q.x - p.x), o = (j % 2 ? 7 : -7) * G.k;
      d += `<path d="${PAW}" transform="translate(${(p.x - Math.sin(an) * o).toFixed(1)} ${(p.y + Math.cos(an) * o).toFixed(1)}) rotate(${(an * 180 / Math.PI + 90).toFixed(0)}) scale(${(G.k * 1.05).toFixed(2)})"/>`;
    }
  }
  const top = Math.floor(G.foot(c + 1) - 60 * G.k), h = Math.ceil((MAP.h + 60) * G.k); // only its own chapter's box, not a layer as tall as the road
  return d ? `<svg class="hmtrail" style="top:${top}px" width="${G.W}" height="${h}" viewBox="0 ${top} ${G.W} ${h}" aria-hidden="true">${d}</svg>` : '';
}

function life(G, c) { // small things in the air, spread over the chapter (transform / opacity only, hub.css)
  const n = 5;
  return `<div class="hmlife ${MAP.life[plateNo(c)]}" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const r = (j) => (Math.sin(c * 12.9 + i * 78.2 + j * 37.7) * 43758.5) % 1; // -1..1, the same on every redraw
    return `<i style="left:${((50 + r(1) * 44)).toFixed(0)}%;top:${(G.foot(c) - (i + 0.5 + r(2) * 0.4) * MAP.h * G.k / n).toFixed(0)}px;--d:${(-8 + r(3) * 8).toFixed(1)}s;--t:${(11 + r(4) * 3).toFixed(1)}s"></i>`;
  }).join('')}</div>`;
}

function chapterEl(G, c, cur) {
  const best = save.data.bestStars || {};
  const el = document.createElement('div');
  el.className = 'hmch';
  const lo = (c - 1) * CHAPTER_LEN + 1, hi = c * CHAPTER_LEN;
  const items = [];
  for (let lv = lo; lv <= hi; lv++) {
    const p = G.pos(lv);
    const kind = lv === MINI ? 'boss' : levelKind(lv); // R13: the L10 mini boss gets a castle too
    const tag = kind === 'boss' ? `<i class="hmtag super">${t('mapSuper')}</i>` : kind === 'hard' ? `<i class="hmtag hard">${t('mapHard')}</i>` : '';
    const nw = TEACH[lv] && lv >= cur ? `<i class="hmnew ${inner(G, p.x)}">${t('mapNew')}</i>` : '';
    const st = `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px`;
    if (lv < cur) items.push(`<button class="hmn done ${kind}" data-act="replay" data-lv="${lv}" aria-label="${t('replayPaws', { n: lv })}" style="${st}">${r27('node_done', 'hmc')}<b>${lv}</b>${starRow(best[lv] || 0)}${tag}</button>`);
    else if (lv === cur) items.push(`<button class="hmn cur ${kind}" data-act="play" data-lv="${lv}" style="${st}" aria-label="${t('mapLevel', { n: lv })}">${r27('node_cur', 'hmc')}<b>${lv}</b>${tag}${nw}</button>`); // R11 pres: a level marker (still tappable); the bottom PLAY is the one Play
    else items.push(`<div class="hmn lock ${kind}" data-lv="${lv}" style="${st}">${r27('node_lock', 'hmc')}<b>${lv}</b>${tag}${nw}</div>`);
  }
  // the chapter's sign hangs between the two lamps where the road enters it
  const pk = packOf(lo); // packs start on chapter edges: each sign from L61 wears its pack's colour and name
  const ribbon = pk ? `<i class="hspk" style="--pc:${pk.pack.color}">${esc(loc(pk.pack.name))}${pk.lap ? ' ' + (['', 'II', 'III', 'IV'][pk.lap] || pk.lap + 1) : ''}</i>` : '';
  const sign = `<div class="hmsign ${lo > cur ? 'ahead' : ''}" style="left:${G.mid.toFixed(1)}px;top:${G.foot(c).toFixed(1)}px">${r27('sign', 'hss')}<span><small>${t('mapChapter', { n: c })}</small><b>${esc(chapterName(c))}</b></span>${ribbon}</div>`;
  const top = G.foot(c) - (MAP.h + MAP.ext) * G.k;
  // the lower chapter's trees stand in front of the next one: a lower chapter paints on top
  el.innerHTML = `<div class="lookch t-${mapTheme(c)}${c === 1 ? '' : ' fade'}" style="top:${top.toFixed(1)}px;height:${((MAP.h + MAP.ext) * G.k).toFixed(1)}px;z-index:${-c};--g:${MAP.ground[plateNo(c)]}"></div>
${trail(G, c, lo, Math.min(hi, cur))}${life(G, c)}${sign}${items.join('')}`;
  el.firstChild.append(plate(c));
  decorateChapter(el, G, cur, lo, hi);
  if (c === chapterOf(cur)) {
    const pc = G.pos(cur);
    // the player's cat stands beside its level, on the side with more room, and looks at it
    el.insertAdjacentHTML('beforeend', `<i class="hmcat s-${inner(G, pc.x)}" style="left:${pc.x.toFixed(1)}px;top:${pc.y.toFixed(1)}px"><img src="${assetUrl('town/town_walk_orange.webp')}" alt="" draggable="false"></i>`);
  }
  return el;
}

// where the view rests: the current node a bit under the middle; the next chest (a castle on a boss level) within 5 levels
// is pulled on screen too, as long as the current node stays; then the nearest spot where no sign, node or chest bubble
// sits under the side buttons or half behind the coin bar
function restTop(m, sc, G, lv) {
  const y = G.pos(lv).y, h = sc.clientHeight, k = G.k;
  let top = y - h * 0.56;
  const nx = nextChest(lv);
  const pull = nx.left <= 5 && nx.n > lv && (lv - 1) % CHAPTER_LEN; // on a chapter's first level its sign comes first
  const R = sc.getBoundingClientRect();
  const rel = (e) => { const r = e.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top }; };
  const side = [...document.querySelectorAll('#cafe .rrail > *, #cafe .bkrail > *, #cafe .sptag')].filter((e) => e.getClientRects().length).map(rel);
  const strip = [...document.querySelectorAll('#cafe .goals')].filter((e) => e.getClientRects().length).map((e) => rel(e).t);
  const vis = Math.min(h, ...strip) - 4;
  if (pull) top = Math.max(Math.min(top, G.pos(nx.n).y - MAP_TOP_CLEAR - (nx.t === 'boss' ? 0 : 22)), y + (m.querySelector('.bmopen') ? 72 : 46) * k - vis); // a chest to open keeps its button above the goals strip
  const need = pull && !m.querySelector('.bmopen') ? Math.max(top, G.pos(nx.n).y - MAP_TOP_CLEAR) : Infinity; // scrolled further down than this the next castle is gone
  const box = [];
  const add = (x, y0, w, a, b, cost) => box.push({ l: x - w / 2, r: x + w / 2, t: y0 - a, b: y0 + b, cost });
  add(G.pos(lv).x, y, 100 * k, (nx.t === 'boss' && nx.n === lv ? 124 : 50) * k, 44 * k, 60); // with the boss on its roof
  if ((lv - 1) % CHAPTER_LEN) add(G.pos(lv).x, y, 190, 0, 70 * k, 12); // the bubble under it (beside it over a sign: dockPill)
  else add(G.pos(lv).x + (G.pos(lv).x > G.mid ? 82 : -82), y, 64, 14, 14, 12);
  for (let n = Math.max(1, lv - 3); n <= lv + 4; n++) if (n !== lv) add(G.pos(n).x, G.pos(n).y, 60 * k, 36 * k, 30 * k, 3);
  if (nx.t === 'boss' && pull) add(G.pos(nx.n).x, G.pos(nx.n).y, 120 * k, 122 * k, 40 * k, 8); // the castle with its boss
  for (const c of [chapterOf(lv), chapterOf(lv) + 1]) add(G.mid, G.foot(c), 190 * k, 73 * k, 0, 10);
  const cost = (tp) => box.reduce((s, b) => {
    const t0 = b.t - tp, b0 = b.b - tp;
    if (b0 < 20 || t0 > vis) return s + (b.cost >= 12 ? b.cost * 4 : 0);
    const cut = t0 < 54 || b0 > vis || side.some((o) => b.l < o.r + 3 && o.l < b.r + 3 && t0 < o.b + 3 && o.t < b0 + 3);
    return s + (cut ? b.cost : 0);
  }, tp > need ? 500 : 0);
  let best = top, bc = cost(top);
  for (let d = 4; d <= 150; d += 4) for (const tp of [top - d, top + d]) { const v = cost(tp) + d * 0.02; if (v < bc) { bc = v; best = tp; } }
  return Math.max(0, Math.min(G.H - h, Math.round(best)));
}

function showMap(info) {
  const room = document.querySelector('#cafe .room');
  if (!room) return;
  const cur = (info && info.level) || save.data.level;
  let m = room.querySelector('.hubmap');
  if (!m) { room.insertAdjacentHTML('beforeend', '<div class="hubmap"></div>'); m = room.querySelector('.hubmap'); }
  const W = room.clientWidth || 360;
  const G = geometry(cur, W);
  m.innerHTML = `<div class="hmscroll"><div class="hmpath" style="height:${G.H}px;--k:${G.k.toFixed(4)}">
<div class="hmcap">${r27('clouds', '')}<span class="hmend">${t('mapSoon')}</span></div>
<div class="hmstart" style="left:${G.mid.toFixed(1)}px;top:${(G.foot(1) + 6).toFixed(1)}px">${t('mapStart')}</div></div></div><div class="hmhaze"></div>`;
  const sc = m.querySelector('.hmscroll');
  const path = m.querySelector('.hmpath');
  const on = new Map(); // chapter -> its element
  let near = 60;
  const mount = () => {
    const a = sc.scrollTop, b = a + sc.clientHeight;
    for (let c = 1; c <= G.chapters; c++) {
      const off = Math.max(a - G.foot(c), G.foot(c) - (MAP.h + MAP.ext) * G.k - b); // px out of view
      if (off < near && !on.has(c)) { const el = chapterEl(G, c, cur); on.set(c, el); path.append(el); } else if (off > NEAR * 2 && on.has(c)) { on.get(c).remove(); on.delete(c); }
    }
  };
  retMap(true, info);
  decorateMap(m, G, cur);
  m.dataset.w = W;
  let rest = 0;
  const settle = () => {
    if (!sc.isConnected) return;
    rest = restTop(m, sc, G, cur);
    const top = mapScroll && mapScroll.lv === cur ? mapScroll.top : rest;
    sc.scrollTop = top;
    mount();
    dockPill(m, top); // R11x: a pill the goals strip would cover goes beside the node
  };
  settle();
  setTimeout(() => { near = NEAR; if (sc.isConnected) mount(); }, 700);
  let raf = 0, calm = 0;
  sc.addEventListener('scroll', () => {
    mapScroll = { lv: cur, top: sc.scrollTop };
    if (!calm) m.classList.add('moving'); // the small life in the air holds still while the map scrolls: no per-frame style work
    clearTimeout(calm);
    calm = setTimeout(() => { calm = 0; m.classList.remove('moving'); }, 160);
    raf ||= requestAnimationFrame(() => { raf = 0; if (sc.isConnected) mount(); });
  }, { passive: true });
  const st = state();
  const from = st.seen > 0 && st.seen < cur && cur - st.seen <= 3 ? st.seen : 0;
  if (st.seen !== cur) { st.seen = cur; save.commit(); }
  // R16 (sol-r15 fix 6): on the map Play is the one thing that pulses (hub.css) and at most one red badge shows: the first
  // in the page (the right rail's claim / daily / jar, then House, Shop, Events); the rest wait for the rooms
  document.querySelectorAll('#cafe .dot:not([hidden]), #cafe .tab .otag').forEach((el, i) => el.classList.toggle('r16q', i > 0));
  // the level ceremony: the cat walks the road from the level just cleared to the new one, and the new node pops open
  const cat = m.querySelector('.hmcat');
  const node = m.querySelector('.hmn.cur');
  if (from && !reduced() && cat && node) {
    const b = G.pos(cur);
    const steps = Array.from({ length: (cur - from) * 8 + 1 }, (_, i) => G.pos(from + i / 8));
    node.classList.add('wait');
    cat.classList.add('walk');
    cat.classList.toggle('back', steps[0].x > b.x);
    sc.scrollTop = Math.max(0, steps[0].y - sc.clientHeight * 0.6);
    mount();
    const w = cat.animate({ translate: steps.map((p) => `${(p.x - b.x).toFixed(1)}px ${(p.y - b.y).toFixed(1)}px`) }, { duration: 850 * (cur - from), delay: 450, fill: 'backwards' });
    setTimeout(() => { if (cat.isConnected) sc.scrollTo({ top: rest, behavior: 'smooth' }); }, 450 + 380 * (cur - from)); // the view follows once the cat is on its way
    w.onfinish = () => { node.classList.remove('wait'); node.classList.add('pop'); cat.classList.remove('walk', 'back'); };
  } else queueMicrotask(settle); // the Records button (iq.js) joins the rail after this: rest again before the first paint
}

function hideMap() {
  const m = document.querySelector('#cafe .hubmap');
  if (m) m.remove();
  retMap(false);
  const c = document.getElementById('cafe');
  if (c) c.classList.remove('hm-on');
  const bar = document.querySelector('#cafe .tabbar');
  if (bar) {
    const mt = bar.querySelector('.hmtab');
    if (mt) mt.classList.remove('on');
    const h = bar.querySelector('.tab[data-act="cafeview"]');
    if (h) { h.classList.add('on'); const dot = h.querySelector('.dot.hm'); if (dot) dot.remove(); }
  }
}

// ---- residents: a deterministic non-overlapping layout on the visible floor ----
// Every resident, every visitor on its nook bed (bed + cat move as one) and the visitor at the door is a box anchored
// at its feet. Each one keeps its designed spot when that is free; otherwise the nearest free spot on the visible floor
// wins (a scan sorted by distance). Nothing may touch the top bar, the rails, the goals strip, the room name, the jar
// or the next build's tag. When the floor is too small everyone shrinks a step and the scan runs again.
const FLOOR = 0.58; // feet stand at least this far down the room art (the floor, not the wall)
const hit = (a, b, m = 0) => a.l < b.r + m && b.l < a.r + m && a.t < b.b + m && b.t < a.b + m;
export function layoutResidents() {
  const room = document.querySelector('#cafe .room');
  const stage = room && room.querySelector('.stage');
  if (!stage || room.classList.contains('house')) return [];
  const R = room.getBoundingClientRect();
  const SR = stage.getBoundingClientRect();
  const S = SR.width;
  if (!R.width || !S) return [];
  room.querySelectorAll('.rqbub[hidden], .guest.g7[hidden], .nook7[hidden]').forEach((el) => { el.hidden = false; }); // a re-layout starts from everyone
  const rel = (r) => ({ l: r.left - SR.left, t: r.top - SR.top, r: r.right - SR.left, b: r.bottom - SR.top });
  const box = rel(R);
  const PAD = 4;
  const obs = [];
  const add = (el, below = 0) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; const q = rel(r); obs.push({ l: q.l - PAD, t: q.t - PAD, r: q.r + PAD, b: q.b + PAD + below }); };
  room.querySelectorAll('.cafe-top, .fname, .goals, .tbd-tag, .sptag, .cups').forEach((el) => add(el));
  // the tip jar may still be loading (no height yet): a square jar standing on its anchor, its tag on top
  room.querySelectorAll('.jar7').forEach((el) => { const q = rel(el.getBoundingClientRect()); const w = q.r - q.l; const hw = Math.max(w, 76) / 2 + PAD; const cx = (q.l + q.r) / 2; if (w) obs.push({ l: cx - hw, r: cx + hw, t: q.b - w - 24 - PAD, b: q.b + PAD }); });
  room.querySelectorAll('.frail > *, .rrail > *').forEach((el) => add(el, el.querySelector('span') ? 14 : 0)); // a rail label hangs under its button
  let bot = box.b - PAD;
  const g = room.querySelector('.goals');
  if (g && g.getClientRects().length) bot = Math.min(bot, rel(g.getBoundingClientRect()).t - PAD); // R11: hidden on desktop (left panel)
  const pct = (v) => (parseFloat(v) || 0) / 100 * S;
  const units = [];
  const bubbleOf = (id) => room.querySelector(`.rqbub[data-who="${id}"]`);
  // residents first, then the visitors in their nooks, then the visitor at the door (dropped first if the room is full)
  room.querySelectorAll('.guest.g7:not(.visitor)').forEach((el) => {
    const bub = bubbleOf(el.dataset.id);
    const fav = favSpot(room, el.dataset.id, S); // R19: a resident whose favourite piece is built sits on it
    units.push({ el, kind: 'g', zMin: fav ? fav.z : 0, x0: fav ? fav.x : pct(el.style.left), y0: fav ? fav.y : pct(el.style.top), w0: fav && fav.fw ? Math.min(pct(el.style.width), fav.fw * 0.85) : pct(el.style.width), hf: 1, bub, extra: bub ? bub.offsetHeight + 10 : 0 });
  });
  room.querySelectorAll('.nook7').forEach((bed) => {
    const cat = bed.nextElementSibling;
    if (!cat || !cat.classList.contains('visitor')) return;
    units.push({ el: bed, cat, kind: 'n', x0: pct(bed.style.left), y0: pct(bed.style.top), w0: pct(bed.style.width), hf: 0.98, extra: 0 });
  });
  room.querySelectorAll('.guest.visitor:not(.idle7)').forEach((el) => units.push({ el, kind: 'v', x0: pct(el.style.left), y0: pct(el.style.top), w0: pct(el.style.width), hf: 1, extra: 0 }));
  if (!units.length) return [];
  const width = box.r - box.l;
  const cap = Math.min(width * 0.3, (bot - box.t) * 0.42);
  const place = (s, floor) => {
    const placed = [];
    const out = [];
    for (const u of units) {
      const w = Math.min(u.w0 * s, cap);
      const h = u.hf * w + u.extra;
      const feetMin = Math.max(floor * S, box.t + PAD + h);
      const ok = (x, y) => {
        const b = { l: x - w / 2, r: x + w / 2, t: y - h, b: y };
        return b.l >= box.l + PAD && b.r <= box.r - PAD && b.t >= box.t + PAD && b.b <= bot && !obs.some((o) => hit(o, b)) && !placed.some((o) => hit(o, b, 3));
      };
      let best = null;
      if (u.y0 >= feetMin && u.y0 <= bot && ok(u.x0, u.y0)) best = { x: u.x0, y: u.y0 };
      else {
        let bc = Infinity;
        for (let y = bot; y >= feetMin; y -= 5) {
          for (let x = box.l + PAD + w / 2; x <= box.r - PAD - w / 2; x += 5) {
            const c = (x - u.x0) ** 2 + 2 * (y - u.y0) ** 2;
            if (c < bc && ok(x, y)) { bc = c; best = { x, y }; }
          }
        }
      }
      if (!best) return null;
      placed.push({ l: best.x - w / 2, r: best.x + w / 2, t: best.y - h, b: best.y });
      out.push({ u, x: best.x, y: best.y, w });
    }
    return out;
  };
  let res = null;
  for (const floor of [FLOOR, 0.45]) {
    for (let s = 1; s >= 0.4 && !res; s *= 0.88) res = place(s, floor);
    if (res) break;
  }
  if (!res) { // still no room (a tiny window): the door visitor steps out, then the nook visitors
    while (units.length > 1 && !res) {
      const u = units.pop();
      (u.cat ? [u.el, u.cat] : [u.el]).forEach((e) => { e.hidden = true; });
      for (let s = 1; s >= 0.4 && !res; s *= 0.88) res = place(s, 0.45);
    }
    if (!res) return [];
  }
  const P = (v) => `${((v / S) * 100).toFixed(3)}%`;
  for (const { u, x, y, w } of res) {
    const z = Math.round((y / S) * 100) + 1;
    if (u.kind === 'n') {
      Object.assign(u.el.style, { left: P(x), top: P(y), width: P(w), zIndex: z - 1 });
      Object.assign(u.cat.style, { left: P(x), top: P(y - w * 0.18), width: P(w * 0.8), zIndex: z });
    } else {
      Object.assign(u.el.style, { left: P(x), top: P(y), width: P(w), zIndex: Math.max(z, u.zMin || 0) });
      const gb = u.el.querySelector('.gbub');
      if (gb) gb.className = `gbub ${x > box.l + width * 0.62 ? 'l' : x < box.l + width * 0.3 ? 'r' : ''}`;
    }
  }
  // the request bubbles: over their own cat, clear of the bars, the rails, each other and (when it fits) the other cats.
  // A Claim bubble is placed first, then a newcomer's ask, then a thank-you line.
  const cats = res.map(({ u, x, y, w }) => ({ u, b: { l: x - w / 2, r: x + w / 2, t: y - u.hf * w, b: y } }));
  const rank = (el) => (el.classList.contains('ask') ? 1 : el.classList.contains('next') ? 2 : 0);
  const bubs = [];
  for (const { u, x, y, w } of res.filter((r) => r.u.bub).sort((a, b) => rank(a.u.bub) - rank(b.u.bub))) {
    const bw = u.bub.offsetWidth;
    const bh = u.bub.offsetHeight;
    const y0 = y - w - 4;
    const fit = (bx, by, strict) => {
      const b = { l: bx - bw / 2, r: bx + bw / 2, t: by - bh, b: by + 8 };
      return b.l >= box.l + PAD && b.r <= box.r - PAD && b.t >= box.t + PAD && !obs.some((o) => hit(o, b)) && !bubs.some((o) => hit(o, b, 2)) && (!strict || !cats.some((c) => c.u !== u && hit(c.b, b)));
    };
    let pick = null;
    for (const strict of [true, false]) {
      let bc = Infinity;
      for (let by = y0; by >= box.t + PAD + bh; by -= 4) {
        for (let bx = box.l + PAD + bw / 2; bx <= box.r - PAD - bw / 2; bx += 4) {
          const c = (bx - x) ** 2 + 3 * (by - y0) ** 2;
          if (c < bc && fit(bx, by, strict)) { bc = c; pick = { bx, by }; }
        }
      }
      if (pick) break;
    }
    // no room (a small phone): a newcomer's ask or a thank-you waits in the café sheet; a Claim always shows
    if (!pick && rank(u.bub)) { u.bub.hidden = true; continue; }
    if (!pick) pick = { bx: Math.max(box.l + PAD + bw / 2, Math.min(box.r - PAD - bw / 2, x)), by: y0 };
    bubs.push({ l: pick.bx - bw / 2, r: pick.bx + bw / 2, t: pick.by - bh, b: pick.by + 8 });
    Object.assign(u.bub.style, { left: P(pick.bx), top: P(pick.by) });
  }
  lifeTouch(room); // R19: resident names, move-in day, the favourite-spot toast
  return res;
}
lifeLayout(layoutResidents); // R20: a resident that moves to another piece of furniture re-lays the room
// the web font arrives after the first layout: the bubbles and rail labels grow, so the room is laid out again
try { document.fonts.addEventListener('loadingdone', () => { if (!mapOn && document.querySelector('#cafe.on')) layoutResidents(); }); } catch { /* no font API */ }

// ---- wide screens: a bigger column with side panels ----
// index.html centres a 9:16 phone column on any screen wider than 2:3. On a desktop with room to spare the column
// grows (a bigger board) and two panels stand beside it: today (tasks, daily, events, goals, keys) on the left, the
// road, the residents and the album on the right. R11: the column keeps the one primary Play; the goals live in the
// left panel only (the featured one first), the road panel is chapter context.
let wideOn = false;
function wideFit() {
  const W = innerWidth, H = innerHeight;
  const base = Math.min(W, H * 9 / 16);
  const col = Math.floor(Math.min(H * 0.68, W - 2 * 300));
  const on = W >= 900 && W / H >= 2 / 3 && col > base;
  const de = document.documentElement;
  if (on) {
    de.classList.add('hubwide');
    de.style.setProperty('--vw', col + 'px');
    de.style.setProperty('--hs-w', Math.min(340, Math.floor((W - col) / 2 - 56)) + 'px');
  } else if (wideOn) {
    de.classList.remove('hubwide');
    de.style.removeProperty('--vw');
    de.style.removeProperty('--hs-w');
  }
  const changed = on !== wideOn;
  wideOn = on;
  if (on || changed) panels();
}

function asides() {
  let l = document.getElementById('hubL');
  if (!l) {
    document.body.insertAdjacentHTML('beforeend', '<aside class="hubside l" id="hubL"></aside><aside class="hubside r" id="hubR"></aside>');
    l = document.getElementById('hubL');
    // a panel tap replays as a hidden button inside #ui, so ui.js handles it exactly like the same tap in the column
    document.querySelectorAll('.hubside').forEach((a) => a.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || !live()) return;
      const x = document.createElement('button');
      Object.assign(x.dataset, b.dataset);
      x.hidden = true;
      root.appendChild(x);
      x.click();
      x.remove();
    }));
  }
  return [l, document.getElementById('hubR')];
}
// the panels work while the hub is up with nothing over it; during a level they are a read-only summary
const live = () => !!document.querySelector('#cafe.on') && !document.getElementById('sheet') && !document.getElementById('modal') && !document.getElementById('arrival');

function panels() {
  if (!wideOn) return;
  const [L, Rr] = asides();
  const d = save.data;
  const info = last.info || {};
  const Lv = info.live;
  const cur = d.level;
  const play = last.screen === 'play';
  const tasks = d.quests.list || [];
  const tdone = tasks.filter((x) => taskDone(x)).length;
  const dailyDone = Lv ? Lv.daily.done : false;
  const row = (act, icon, title, sub, dot = false, extra = '') => `<button class="hsrow" data-act="${act}" ${extra}>${r7(icon, 'hsi')}<span><b>${title}</b><small>${sub}</small></span>${dot ? '<i class="dot"></i>' : ''}</button>`;
  const key = (k, label) => `<li>${k.map((x) => `<kbd>${x}</kbd>`).join('')}<span>${label}</span></li>`;
  const dots = (Lv && Lv.dots) || {};
  L.innerHTML = `<div class="hscard">
<h3>${play ? last.info?.show || t('hsPlaying', { n: last.info?.level || cur }) : t('hsToday')}</h3>
${row('quests', 'icon_calendar', t('hsTasks'), t('hsTasksSub', { a: tdone, b: tasks.length || 3 }), dots.quests)}
${row('dailysheet', 'hud_medal', t('hsDaily'), dailyDone ? t('hsDailyDone', { n: Lv.daily.streak }) : t('hsDailyGo'), dots.daily)}
${row('show', 'icon_trophy', t('hsEvents'), t('hsEventsSub'), dots.show)}
${Lv && Lv.goals && Lv.goals.length ? `<h4>${t('hsGoals')}</h4><div class="hsgoals">${featGoalHtml(Lv.goals)}${goalsHtml(Lv.goals.filter((g) => g !== featGoal(Lv.goals)).slice(0, 2))}</div>` : ''}
<h4>${t('hsKeys')}</h4><ul class="hskeys">${key(['Space', 'Enter'], t('keyPlay'))}${key(['Z'], t('keyUndo'))}${key(['H'], t('keyHint'))}${key(['Esc'], t('keyBack'))}</ul>
</div>`;
  const c = chapterOf(cur);
  const inCh = (cur - 1) % CHAPTER_LEN;
  const owned = RESIDENTS.filter((r) => isBuilt(r.task.id));
  const cards = cardsOwned(d);
  Rr.innerHTML = `<div class="hscard">
<h3>${t('hsMap')}</h3>
<div class="hsroad" style="--hm-bg:${mapBg(c)}"><div class="hssign">${r7('map_sign')}<span><small>${t('mapChapter', { n: c })}</small><b>${esc(chapterName(c))}</b></span></div>
<div class="hsdots">${Array.from({ length: CHAPTER_LEN }, (_, i) => `<i class="${i < inCh ? 'on' : i === inCh ? 'cur' : ''}"></i>`).join('')}</div>
<small>${t('hsChapterProg', { a: inCh, b: CHAPTER_LEN })}</small>
<small class="hsnext">${t('mapLevel', { n: cur })}</small></div>
<h4>${t('hsResidents')}</h4>
<button class="hsrow hsres" data-act="residents"><span class="hsheads">${owned.slice(0, 6).map((r) => r7('res7_' + r.id + '_idle')).join('') || r7('icon_paw', 'hsi')}</span><span><small>${t('hsResSub', { a: owned.length, b: RESIDENTS.length })}</small></span></button>
<h4>${t('hsAlbum')}</h4>
<button class="hsrow" data-act="album">${r7('album_book', 'hsi')}<span><b>${t('hsAlbumSub', { a: cards, b: WEEKS.length })}</b><i class="hsbar"><i style="width:${Math.round((cards / Math.max(1, WEEKS.length)) * 100)}%"></i></i></span></button>
</div>`;
  retPanel(L, Lv);
  const off = !live();
  L.classList.toggle('off', off);
  Rr.classList.toggle('off', off);
}

// the panels follow the column: a sheet opening or a screen change re-checks whether they can be tapped
new MutationObserver(() => {
  document.querySelector('#cafe .hubmap')?.classList.toggle('still', !live()); // the map's small life rests under a sheet
  if (!wideOn) return;
  const off = !live();
  document.querySelectorAll('.hubside').forEach((a) => a.classList.toggle('off', off));
  if (document.querySelector('#hud.on') && last.screen !== 'play') { last = { screen: 'play', info: last.info }; panels(); }
}).observe(root, { childList: true });

// ---- keyboard ----
// Space/Enter: Play (or the card's main button: Next, Retry), Z: Undo, H: Hint, Esc: close / back
const shown = (el) => !!el && !el.disabled && !el.hidden && el.getClientRects().length > 0;
const first = (sels) => { for (const s of sels) { const el = [...document.querySelectorAll(s)].find(shown); if (el) return el; } return null; };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const k = e.key;
  let el = null;
  const sheet = document.getElementById('sheet');
  const modal = document.getElementById('modal') || document.getElementById('arrival');
  if (k === ' ' || k === 'Enter') {
    if (e.repeat) { e.preventDefault(); return; }
    if (tag === 'BUTTON' && document.activeElement.matches(':focus-visible')) return;
    if (modal) el = first(['#modal [data-act=next]', '#modal [data-act=retry]', '#modal [data-act=dareplay]', '#modal [data-act=arriveplay]', '#arrival [data-act=arrivalclose]']);
    else if (!sheet) el = first(['#cafe.on .cafe-play', '#menu.on .btn.play']);
  } else if (k === 'z' || k === 'Z') {
    if (!modal && !sheet) el = first(['#hud.on #b-undo']);
  } else if (k === 'h' || k === 'H') {
    if (!modal && !sheet) el = first(['#hud.on #b-hint']);
  } else if (k === 'Escape') {
    if (sheet) el = first(['#sheet [data-act=closesheet]']);
    else if (modal) el = first(['#modal [data-act=close]', '#modal [data-act=arriveclose]', '#modal [data-act=dareskip]', '#arrival [data-act=arrivalclose]', '#modal [data-act=home]', '#modal [data-act=cafe]']);
    else if (document.querySelector('#cafe.on') && !mapOn) el = first(['#cafe .hmtab']);
    else el = first(['#memories [data-act=residents]', '[data-act=pcclose]', '[data-act=cafeback]', '#hud.on [data-act=home]']);
  } else return;
  if (!el) return;
  e.preventDefault();
  el.click();
});

// ---- resize: the column, the map width and the resident layout follow the window ----
let rq = 0;
addEventListener('resize', () => {
  wideFit(); // before the game's own resize handler reads the column width
  cancelAnimationFrame(rq);
  rq = requestAnimationFrame(() => {
    if (last.screen !== 'cafe' || !document.querySelector('#cafe.on')) return;
    const m = document.querySelector('#cafe .hubmap');
    const room = document.querySelector('#cafe .room');
    if (m && room && +m.dataset.w !== room.clientWidth) showMap(last.info);
    layoutResidents();
  });
});
wideFit();
