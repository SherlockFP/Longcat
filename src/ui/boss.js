// Boss lane UI (rules: src/game/boss.js, data: data/boss.js, strings: src/i18n-boss.js).
//  - a boss level (L10 and every 20th): intro card dismissed by a card tap, the first cat out or 3.4 s,
//    the boss nameplate with an HP bar over the LEVEL plaque (HP = cats still to deliver, it drops as each cat lands in
//    a carrier, with hurt reactions at 75 / 50 / 25%), a red-and-gold frame round the board and a synth sting;
//  - the board cleared: the defeat ceremony (the boss gives up, confetti, the gold chest drops), then the win card;
//  - chests (wooden milestone, gold boss) wait in d.boss.q: a pulsing chest on boss results and on the map opens
//    them (drop, three wobbles that each tap speeds up, a lid burst with rays in the rarity colour, items one by one,
//    a coin shower into the coin counter, a full reveal card for a rare / epic look). Reduced motion: a plain fade.
//  - the map: castle nodes with the boss portrait, chest markers on every 5th level, the next-chest pill.
// Hooks: main.js init(game, ctx) once after the orders lane, levelStart(n, special, board) per load, onFail(n) on a lost
// campaign bench; hub.js decorateMap(map, geometry, cur) after each map render.
import { t, lang } from '../i18n.js';
import { assetUrl, COLOR_PAL } from '../game/breeds.js';
import { save } from '../kit/save.js';
import { audio, synth } from '../kit/audio.js';
import { haptics } from '../kit/haptics.js';
import { track } from '../kit/analytics.js';
import * as B from '../game/boss.js';
import * as SH from '../game/shop.js';
import { drawHead } from '../game/render.js';
import { drawHat, drawCarrierSkin, drawSkinCat } from '../game/shop-look.js';
import { LOOKS } from '../../data/shop.js';
import { CHAPTER_LEN } from '../../data/hub.js';
import { IMG, artDone, allArt } from '../game/assets.js';
import { bonusOf } from '../game/orders.js';
import * as N from './notice.js'; // R20 director: a boss line is priority 'boss'
import * as bask from './basket.js'; // R13 timed baskets + start gifts: open with this chest opening
import { accSvg, hasArt } from './acc-art.js';
import { accName } from './acc-ui.js';
import './boss.css';

let G = null; // the Game
let ctx = null; // { cur: () => main's S, sync: () => HUD coins/boosters, toast }
let cur = null; // the boss on the board: { n, b, board, total, shown, hurt }
let bar = null;
let frame = null;
let intro = null;
let introT = 0;
let cer = null; // running defeat ceremony: { el, go, timer }
let chestOn = false; // a chest opening overlay is up
let flushing = false;
const seen = new Set(); // boss levels whose intro already showed this session

const url = (n) => assetUrl('r7/' + n + '.webp');
const img = (n, cls = '') => `<img class="${cls}" src="${url(n)}" alt="" draggable="false">`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const loc = (o) => (o && typeof o === 'object' ? o[lang()] || o.en || '' : o || '');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const calm = () => (G ? !!G.calm : false) || reduced();
const later = (fn, ms) => setTimeout(fn, calm() ? Math.min(ms, 60) : ms);

// the tinted bosses wear a small accessory over the shared portrait
const ACC = {
  bow: '<svg class="bsacc bow" viewBox="0 0 40 24"><path d="M20 12 4 3v18zM20 12l16-9v18z" fill="#e4508f" stroke="#7a1f48" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="12" r="4.5" fill="#ffd0e4" stroke="#7a1f48" stroke-width="2"/></svg>',
  star: '<svg class="bsacc star" viewBox="0 0 24 24"><path d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="#ffd43b" stroke="#8e5530" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  moon: '<svg class="bsacc moon" viewBox="0 0 24 24"><path d="M15 2a10 10 0 1 0 7 15A8 8 0 0 1 15 2z" fill="#ffe27a" stroke="#6b5a1a" stroke-width="1.6"/></svg>',
  crown: '<svg class="bsacc crown" viewBox="0 0 40 26"><path d="M3 22 5 6l9 8 6-11 6 11 9-8 2 16z" fill="#ffcf3b" stroke="#8e5530" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="15" r="2.6" fill="#e5484d"/></svg>',
};
const FALLBACK = url('cat_head_orange_happy');
export const portrait = (b, cls = '') => `<span class="bsp ${cls}"><img src="${url('boss_' + b.art)}" style="filter:${b.tint || 'none'}" alt="" draggable="false" onerror="this.onerror=null;this.src='${FALLBACK}'">${ACC[b.acc] || ''}</span>`;
const bossName = (b) => loc(b.name);

// ---------------- sounds: the boss stings are synth (the same tone() voice as the fallbacks in kit/audio.js); the chest
// opening uses the cozy UI pack (audio.ui: a click per wobble, the lid burst, the rare / epic reveal, the coins landing)
const hz = (s) => 220 * Math.pow(2, s / 12);
const SFX = {
  intro: () => synth([
    { type: 'sawtooth', f0: hz(-7), dur: 0.2, vol: 0.2, lp: 900 },
    { type: 'sawtooth', f0: hz(-7), t: 0.24, dur: 0.2, vol: 0.2, lp: 900 },
    { type: 'sawtooth', f0: hz(-4), t: 0.48, dur: 0.2, vol: 0.22, lp: 1000 },
    { type: 'sawtooth', f0: hz(0), f1: hz(-1), t: 0.74, dur: 0.8, vol: 0.24, vib: 5, lp: 1300 },
    { type: 'triangle', f0: 70, f1: 50, t: 0.74, dur: 0.6, vol: 0.3 },
  ]),
  hit: () => synth([{ type: 'square', f0: 330, f1: 150, dur: 0.08, vol: 0.06, lp: 1500 }]),
  grunt: () => synth([{ type: 'sawtooth', f0: 230, f1: 130, dur: 0.28, vol: 0.14, vib: 13, lp: 800 }]),
  fanfare: () => synth([0, 4, 7, 12].map((s, i) => ({ type: 'triangle', f0: hz(s + 12), t: i * 0.11, dur: 0.22, vol: 0.26 }))
    .concat([7, 12, 16].map((s) => ({ type: 'triangle', f0: hz(s + 12), t: 0.5, dur: 0.9, vol: 0.18 })))),
  wobble: () => audio.ui('click'),
  burst: () => audio.ui('chest'),
  reveal: () => audio.ui('rare'),
};

// ---------------- boot ----------------
export function init(game, c) {
  G = game;
  ctx = c;
  bask.init(c);
  const on = game.on;
  const wrap = (k, fn) => { const prev = on[k]; on[k] = (...a) => { const r = prev ? prev(...a) : undefined; fn(...a); return r; }; };
  wrap('land', (e) => { if (e && e.kind === 'carrier') hit(); else if (e && e.kind === 'bench') gloat(); });
  wrap('chain', (e) => { if (e && e.n >= 2) react('chain'); });
  wrap('bonk', () => { if (cur && onPlay() && ++cur.bonks % 3 === 0) react('bonk'); });
  wrap('free', () => dismissIntro());
  wrap('layout', () => place());
  const win0 = on.win;
  on.win = (stars) => cleared(stars, win0);
  const flush0 = game.flushWin.bind(game);
  game.flushWin = () => { flushing = true; try { flush0(); } finally { flushing = false; } finishCer(); };
  const load0 = game.load.bind(game);
  game.load = (...a) => { finishCer(); return load0(...a); };

  const ui = document.getElementById('ui');
  frame = document.createElement('div');
  frame.id = 'bossframe';
  frame.hidden = true;
  bar = document.createElement('div');
  bar.id = 'bossbar';
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  document.body.insertBefore(frame, ui);
  document.body.insertBefore(bar, ui);
  setInterval(tick, 200);
  window.addEventListener('resize', () => setTimeout(place, 60));
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-bx]');
    if (!el) return;
    e.stopPropagation();
    if (el.dataset.bx === 'open') openQueue();
  }, true);
  if (import.meta.env.DEV) {
    window.__boss = {
      cur: () => cur && { n: cur.n, total: cur.total, shown: cur.shown, name: bossName(cur.b) },
      st: () => JSON.parse(JSON.stringify(B.state(save.data))),
      open: () => openQueue(),
      rule: () => cur && { k: cur.rule.k, name: loc(cur.rule.name), line: loc(cur.rule.line) },
      chestOn: () => chestOn,
      give: (t = 'wood', n = 5, i = 0) => { B.state(save.data).q.push({ t, n, i }); save.commit(); },
      cer: () => !!cer,
    };
  }
}

// ---------------- level start ----------------
export function levelStart(n, special, board, advancing = false) {
  dismissIntro(true);
  const b = !special && board && board.meta && board.meta.kind === 'boss' ? B.bossOf(n) : null;
  document.body.classList.toggle('bosslv', !!b);
  if (!b) { cur = null; bar.hidden = true; frame.hidden = true; return; }
  const total = (board.carriers || []).reduce((a, c) => a + (c.cap || 3), 0) || board.cats.length;
  cur = { n, b, board, total, shown: 0, hurt: 0, bonks: 0, reactAt: 0, gloated: false, rule: B.ruleOf(b, board) };
  frame.style.setProperty('--bh', b.hue);
  bar.style.setProperty('--bh', b.hue);
  bar.innerHTML = `${portrait(b, 'bsface')}<div class="bsinfo"><b class="bsname"><i>${t('bossTag')}</i><span>${esc(bossName(b))}</span></b><div class="bshp"><i class="bsfill"></i><i class="bsghost"></i><em></em></div></div><div class="bsnote"><i class="bsrule">${esc(loc(cur.rule.name))}</i><i class="bsquip" hidden></i></div>`;
  draw();
  place();
  if (!seen.has(n)) { seen.add(n); if (!advancing) showIntro(); }
  track('boss_start', { n, boss: b.id });
}

export function onFail(n) {
  if (cur && cur.n === n) { bar.classList.add('gloat'); setTimeout(() => bar.classList.remove('gloat'), 1600); }
}

function onPlay() {
  if (!cur || !G || G.demo || G.board !== cur.board) return false;
  const S = ctx.cur();
  return S.mode === 'play' && !!document.getElementById('hud');
}

// the nameplate sits over the LEVEL plaque (between the Home button and the counters); the frame hugs the rug
function place() {
  if (!G || !bar || !cur || !G.cell) return;
  const host = document.body.getBoundingClientRect();
  const pill = document.querySelector('#hud .lvl-pill');
  const home = document.querySelector('#hud .hud-top2 > .round');
  const right = document.querySelector('#hud .hud-r');
  if (pill) {
    const p = pill.getBoundingClientRect();
    const lo = home ? home.getBoundingClientRect().right - host.left + 6 : 8;
    const hi = right ? right.getBoundingClientRect().left - host.left - 6 : host.width - 8;
    const w = clamp(hi - lo, 150, 250);
    const cx = clamp(p.left - host.left + p.width / 2, lo + w / 2, hi - w / 2);
    const x = Math.round(cx - w / 2);
    bar.style.left = x + 'px';
    bar.style.width = Math.round(w) + 'px';
    bar.style.top = Math.round(p.top - host.top + p.height / 2) + 'px';
    // a long name drops the BOSS tag and shrinks a step (twice on a 375px phone with the lives pill) before it gets cut
    const nm = bar.querySelector('.bsname span');
    bar.classList.remove('tight', 'tiny');
    bar.classList.toggle('tight', w < 205 || nm.scrollWidth > nm.clientWidth);
    bar.classList.toggle('tiny', nm.scrollWidth > nm.clientWidth);
    // Both messages share the strip between the bouncing fill counter and the colour queue.
    const left = G.slotX(0) + G.cs * 0.56 + 3;
    const rightEdge = Math.min(G.slotX(2) + G.cs * 0.42, G.W - 32);
    bar.style.setProperty('--note-left', Math.ceil(left - x) + 'px');
    bar.style.setProperty('--note-width', Math.floor(rightEdge - left) + 'px');
  }
  const pad = (G.rugR || 0) + 5;
  frame.style.left = Math.round(G.ox - pad) + 'px';
  frame.style.top = Math.round(G.oy - pad) + 'px';
  frame.style.width = Math.round(G.cell * G.board.w + pad * 2) + 'px';
  frame.style.height = Math.round(G.cell * G.board.h + pad * 2) + 'px';
}

function tick() {
  if (!bar) return;
  const vis = onPlay();
  if (bar.hidden === vis) { bar.hidden = !vis; frame.hidden = !vis; if (vis) place(); }
  if (!vis) { if (intro && !(cur && G && G.board === cur.board)) dismissIntro(true); return; }
  if (intro && performance.now() > introT) dismissIntro();
  // the rules state is the truth on a quiet board (an undo heals the boss)
  const st = G.state;
  if (st && !G.busy()) {
    let del = 0;
    for (let i = 0; i < st.departed && i < cur.board.carriers.length; i++) del += cur.board.carriers[i].cap || 3;
    for (const c of st.carriers) del += c.fill || 0;
    del = Math.min(cur.total, del);
    if (del !== cur.shown) { cur.shown = del; draw(); }
  }
}

function draw() {
  if (!cur) return;
  const left = Math.max(0, cur.total - cur.shown);
  const pct = (left / cur.total) * 100;
  const fill = bar.querySelector('.bsfill');
  if (fill) fill.style.width = pct + '%';
  const gh = bar.querySelector('.bsghost');
  if (gh) setTimeout(() => { gh.style.width = pct + '%'; }, calm() ? 0 : 380); // the white "damage" sliver catches up
  const em = bar.querySelector('.bshp em');
  if (em) em.textContent = t('bossHp', { a: left, b: cur.total });
  bar.classList.toggle('low', pct <= 25);
  bar.classList.toggle('down', left === 0);
  bar.setAttribute('aria-label', `${bossName(cur.b)}: ${t('bossHp', { a: left, b: cur.total })}`);
}

// a cat landed in a carrier: the boss takes a hit
function hit() {
  if (!onPlay()) return;
  cur.shown = Math.min(cur.total, cur.shown + 1);
  draw();
  SFX.hit();
  if (!calm()) {
    const f = bar.querySelector('.bsface');
    f.classList.remove('ouch');
    void f.offsetWidth;
    f.classList.add('ouch');
    const p = document.createElement('i');
    p.className = 'bsminus';
    p.textContent = '-1';
    bar.appendChild(p);
    setTimeout(() => p.remove(), 800);
  }
  // 75 / 50 / 25% of the HP left: a hurt line
  const left = (cur.total - cur.shown) / cur.total;
  const k = left <= 0.25 ? 3 : left <= 0.5 ? 2 : left <= 0.75 ? 1 : 0;
  if (k > cur.hurt && cur.shown < cur.total) {
    cur.hurt = k;
    say(loc(B.hurtLine(k - 1)) + (k === 3 ? ' ' + t('bossLeft', { n: cur.total - cur.shown }) : ''), 900);
    SFX.grunt();
    haptics.light();
  }
}

// the boss's own line in its nameplate bubble, through the notice director (a boss message: above hints / orders / talk,
// below a crit action message)
function say(text, ttl = 0) {
  const q = () => bar.querySelector('.bsquip');
  N.post(N.PRI.boss, {
    ms: 1700, ttl,
    show: () => { const e = q(); e.textContent = text; e.hidden = false; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); },
    hide: () => { const e = q(); if (e) e.hidden = true; },
  });
}
// the portrait's pose per painted art (tinted bosses share it): a big one for chains / the gloat, a small one for a bonk
const POSE = {
  duke: { big: [{ transform: 'none' }, { transform: 'translateY(-4px) rotate(-16deg) scale(1.12)', offset: 0.4 }, { transform: 'none' }], small: [{ transform: 'none' }, { transform: 'rotate(9deg) scale(1.06)', offset: 0.5 }, { transform: 'none' }] },
  pirate: { big: [{ transform: 'none' }, { transform: 'translateX(-6px) rotate(-11deg)', offset: 0.3 }, { transform: 'translateX(6px) rotate(11deg)', offset: 0.7 }, { transform: 'none' }], small: [{ transform: 'none' }, { transform: 'translateX(4px) rotate(6deg)', offset: 0.5 }, { transform: 'none' }] },
  chef: { big: [{ transform: 'none' }, { transform: 'translateY(-8px) scaleY(1.12)', offset: 0.35 }, { transform: 'translateY(0) scaleY(.88)', offset: 0.7 }, { transform: 'none' }], small: [{ transform: 'none' }, { transform: 'scale(1.1, .9)', offset: 0.5 }, { transform: 'none' }] },
  wizard: { big: [{ transform: 'none' }, { transform: 'rotate(-22deg) scale(1.1)', offset: 0.3 }, { transform: 'rotate(15deg) scale(1.05)', offset: 0.65 }, { transform: 'none' }], small: [{ transform: 'none' }, { transform: 'rotate(-10deg)', offset: 0.5 }, { transform: 'none' }] },
};
// kind: 'chain' (a chain of 2+), 'bonk' (every 3rd blocked tap), 'gloat' (the bench is down to its last seat, once a level)
function react(kind) {
  const now = performance.now();
  if (!cur || !onPlay() || (kind !== 'gloat' && now - cur.reactAt < 3500)) return;
  cur.reactAt = now;
  const art = B.REACT[cur.b.art] ? cur.b.art : 'chef';
  if (!calm()) bar.querySelector('.bsface').animate((POSE[art] || POSE.chef)[kind === 'bonk' ? 'small' : 'big'], { duration: kind === 'bonk' ? 380 : 520, easing: 'ease-out' });
  say(loc(B.REACT[art][kind]), kind === 'gloat' ? 1200 : 0);
}
function gloat() {
  if (!cur || cur.gloated || !onPlay() || G.state.benchUsed < G.state.benchSize - 1) return;
  cur.gloated = true;
  react('gloat');
}

// ---------------- intro card ----------------
function showIntro() {
  const b = cur.b;
  // The card covers playable cells. Its tap must not send a cat the player cannot see.
  intro = document.createElement('button');
  intro.type = 'button';
  intro.addEventListener('click', () => dismissIntro());
  intro.id = 'bossintro';
  intro.className = calm() ? 'calm' : '';
  intro.style.setProperty('--bh', b.hue);
  const vip = bonusOf(cur.n, 'boss');
  intro.innerHTML = `<span class="biglow"></span><i class="bitag">${t('bossTag')}</i>${portrait(b, 'biface')}
<b class="biname">${esc(bossName(b))}</b><span class="biwant">${esc(t('bossWants', { name: bossName(b), n: cur.total }))}</span>
<span class="birule"><b>${esc(loc(cur.rule.name))}</b>${esc(loc(cur.rule.line))}</span>
<span class="bitaunt">${esc(loc(b.taunt))}</span>${vip ? `<i class="bivip">${img('ord_vip')}${esc(t('bossVip', { c: vip }))}</i>` : ''}<small class="bigo">${t('bossGo')}</small>`;
  document.body.appendChild(intro);
  introT = performance.now() + 3400;
  SFX.intro();
  haptics.heavy();
}
function dismissIntro(now = false) {
  if (!intro) return;
  const el = intro;
  intro = null;
  if (now || calm()) { el.remove(); return; }
  el.classList.add('out');
  setTimeout(() => el.remove(), 320);
}

// ---------------- the board is cleared ----------------
function cleared(stars, go) {
  const S = ctx.cur();
  const camp = !!G && !G.demo && S.mode === 'play' && !S.daily && !S.show;
  const first = camp && S.n === save.data.level; // checked before main's onWin moves the level on
  const got = first ? B.onClear(save.data, S.n) : [];
  if (first) bask.onWin(S.n);
  if (got.length) { save.commit(); track('chest_earned', { n: S.n, t: got.map((e) => e.t).join('+') }); }
  const bossNow = !!cur && G.board === cur.board && camp;
  dismissIntro(true);
  if (bossNow) { cur.shown = cur.total; draw(); }
  const fin = () => {
    go(stars);
    if (!bossNow || flushing) return;
    const card = document.querySelector('#modal .card.win');
    if (card) { card.classList.add('bxhas'); chestButton(card); }
  };
  if (flushing || !bossNow) return fin();
  defeat(got.some((e) => e.t === 'boss'), fin);
}

// the defeat ceremony: the boss gives up, confetti, the gold chest drops (auto-advances; a tap skips)
function defeat(chest, go) {
  const b = cur.b;
  const el = document.createElement('div');
  el.id = 'bossdefeat';
  el.className = calm() ? 'calm' : '';
  el.style.setProperty('--bh', b.hue);
  el.innerHTML = `<div class="bdrays"></div><i class="bdtag">${t('bossBeaten')}</i><div class="bdwrap">${portrait(b, 'bdface')}<i class="bdflag"><svg viewBox="0 0 40 48"><path d="M5 2v46" stroke="#8e5530" stroke-width="3.5" stroke-linecap="round"/><path d="M7 4c8-3 13 3 20 1s9-2 11 0v18c-3-2-6-2-11 0s-12-4-20-1z" fill="#fff" stroke="#c9b9a0" stroke-width="1.6"/></svg></i></div>
<b class="bdname">${esc(t('bossGiveUp', { name: bossName(b) }))}</b><span class="bdline">${esc(loc(b.defeat))}</span>${chest ? img('chest_gold', 'bdchest') : ''}`;
  document.body.appendChild(el);
  if (!calm()) { confetti(el, 46); defeatFx(el, b); }
  SFX.fanfare(); // keep the claim chime for collecting the chest
  haptics.success();
  const done = () => { if (!cer) return; const c = cer; cer = null; clearTimeout(c.timer); c.el.classList.add('out'); c.el.style.pointerEvents = 'none'; setTimeout(() => c.el.remove(), 260); c.go(); };
  cer = { el, go, timer: setTimeout(done, calm() ? 1600 : 3300) };
  el.addEventListener('pointerdown', () => { if (cer && performance.now() - t0 > 250) done(); }); // a tap skips the whole ceremony, the 1.2 s sequence too
  const t0 = performance.now();
  track('boss_defeat', { n: cur.n, boss: b.id });
}
// R23: each boss's own ~1.2 s defeat gag on the card portrait (small transforms on small elements, one shot, finite; a
// calm / reduced-motion run gets the plain fade only). A boss with a badge (bow, star, moon, crown) loses it; the others
// get a prop dropped on their head that bonks off: Duke's crown, the pirate's cannonball, the chef's spoon, the wizard's star.
const PROP = {
  duke: ACC.crown,
  pirate: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#3a3f4a" stroke="#14171d" stroke-width="2.5"/><circle cx="11" cy="11" r="4" fill="#8b93a3" opacity=".7"/></svg>',
  chef: '<svg viewBox="0 0 24 48"><ellipse cx="12" cy="10" rx="9" ry="10" fill="#d9a35c" stroke="#7a4a1f" stroke-width="2.2"/><path d="M10 19h4l1.5 27h-7z" fill="#c98f45" stroke="#7a4a1f" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  wizard: ACC.star,
};
function defeatFx(el, b) {
  const dir = b.i % 2 ? -1 : 1; // which way the prop tumbles off
  const spin = 260 + (b.i % 5) * 45;
  const wrap = el.querySelector('.bdwrap');
  const face = el.querySelector('.bdface');
  const acc = face.querySelector('.bsacc');
  const opt = { duration: 1200, easing: 'ease-in', fill: 'forwards' };
  if (acc) { // the badge slips off and tumbles away (its CSS pose is kept in each keyframe)
    const base = 'translateX(-50%) rotate(-8deg)';
    acc.animate([{ transform: base, opacity: 1 }, { transform: `translateX(-50%) translateY(-14px) rotate(-24deg)`, opacity: 1, offset: 0.2 },
      { transform: `translateX(calc(-50% + ${dir * 70}px)) translateY(170px) rotate(${dir * spin}deg)`, opacity: 0 }], opt);
    return;
  }
  const prop = document.createElement('i');
  const art = b.mini ? 'chef' : b.art;
  prop.className = 'bdprop' + (art === 'chef' ? ' chef' : '');
  prop.innerHTML = PROP[art] || PROP.duke;
  wrap.appendChild(prop);
  prop.animate([{ transform: 'translate(0,-150px) rotate(-20deg)', opacity: 1 }, { transform: 'translate(0,0) rotate(0)', opacity: 1, offset: 0.3 },
    { transform: `translate(${dir * 20}px,-28px) rotate(${dir * 30}deg)`, opacity: 1, offset: 0.46 },
    { transform: `translate(${dir * 100}px,160px) rotate(${dir * spin}deg)`, opacity: 0 }], opt);
  face.querySelector('img').animate([{ transform: 'none' }, { transform: 'scaleY(.9)', offset: 0.5 }, { transform: 'none' }], { duration: 300, delay: 330, easing: 'ease-out' }); // the bonk squash
}
function finishCer() {
  if (!cer) return;
  const c = cer;
  cer = null;
  clearTimeout(c.timer);
  c.el.remove();
  c.go();
}

function confetti(host, n) {
  const cols = ['#ffd43b', '#e5484d', '#4f86b8', '#5aa35a', '#c77dff', '#ff9a2e', '#fff6e5'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'bxconf';
    p.style.background = cols[i % cols.length];
    p.style.left = 50 + (Math.random() - 0.5) * 20 + '%';
    host.appendChild(p);
    const dx = (Math.random() - 0.5) * 380;
    const up = 160 + Math.random() * 220;
    p.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${dx * 0.6}px,${-up}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px,${520 - up}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 900, delay: Math.random() * 250, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }).onfinish = () => p.remove();
  }
}

// ---------------- win card: a chest waiting to be opened ----------------
function chestButton(card) {
  const q = B.state(save.data).q;
  const old = card.querySelector('.bxchest');
  if (old) old.remove();
  if (!q.length) return;
  const gold = q[0].t === 'boss';
  card.insertAdjacentHTML('beforeend', `<button class="bxchest ${gold ? 'gold' : ''}${calm() ? ' calm' : ''}" data-bx="open" aria-label="${t('chTapOpen')}">${img(gold ? 'chest_gold' : 'chest_wood', 'bxci')}${q.length > 1 ? `<i class="bxn">${q.length}</i>` : ''}<b>${t('chTapOpen')}</b></button>`);
}

// ---------------- chest opening ----------------
const KIND = { wood: 'chWood', boss: 'chBoss', bask: 'bkName', gift: 'bkGift', welcome: 'bkWelcome', daily: 'chest' };
const TIER = { common: 'tierCommon', rare: 'tierRare', epic: 'tierEpic' };
function openQueue() {
  if (chestOn) return;
  const coins0 = save.data.coins;
  const r = B.openNext(save.data);
  if (!r) return;
  save.commit();
  track('chest_open', { t: r.e.t, tier: r.loot.tier, coins: r.loot.coins, cos: r.loot.cos || '' });
  showChest(r, coins0, () => {
    if (ctx.sync) ctx.sync();
    const card = document.querySelector('#modal .card.win');
    if (card) chestButton(card);
    if (ctx.hubRedraw && document.querySelector('#cafe .hubmap')) ctx.hubRedraw();
    // Another chest may follow only while still on the map.
    if (B.pending(save.data)) setTimeout(() => {
      if (document.querySelector('#cafe.on .hubmap') && !document.querySelector('#sheet, #modal')) openQueue();
    }, 250);
  });
}

export const chestBusy = () => chestOn;
export function showChest({ e, loot }, coins0, done) {
  chestOn = true;
  const tier = loot.tier;
  const gold = e.t === 'boss' || tier !== 'common'; // a rare / epic basket or gift: the gold chest and its tier tag
  const art = e.t === 'bask' ? 'basket' : gold ? 'chest_gold' : 'chest_wood'; // R14: a basket opens as its sleepy cat
  const el = document.createElement('div');
  el.id = 'chestfx';
  el.className = `t-${tier} k-${e.t}${calm() ? ' calm' : ''}`;
  const items = [];
  if (loot.coins) items.push({ k: 'coins', n: loot.coins });
  for (const [k, n] of Object.entries(loot.items)) items.push({ k, n });
  if (loot.cos) items.push({ k: 'cos', id: loot.cos });
  if (loot.acc && hasArt(loot.acc)) items.push({ k: 'acc', id: loot.acc, dup: loot.accDup }); // R23: a café accessory (a duplicate's coins are in the coins above)
  const cosIt = loot.cos ? SH.item(loot.cos) : null;
  el.innerHTML = `<div class="cxrays"></div><div class="cxflash"></div>
<div class="cxhead"><b>${t(KIND[e.t])}</b>${gold ? `<i class="cxtier">${t(TIER[tier])}</i>` : ''}</div>
<div class="cxstage">${img(art, 'cxshut')}${img(art + '_open', 'cxopen')}</div>
<div class="cxloot">${items.map((it, i) => `<div class="cxit k-${it.k}" style="--i:${i}">${itemArt(it)}<b>${it.k === 'coins' ? '+0' : it.k === 'cos' ? esc(loc(cosIt.name)) : it.k === 'acc' ? esc(it.dup ? t('accDupTag') : accName(it.id)) : '+' + it.n}</b></div>`).join('')}</div>
<small class="cxhint">${t(e.t === 'bask' ? 'bkTapWake' : 'chTapOpen')}</small>
<button class="btn cxgo" hidden>${t('chCollect')}</button>
<div class="cxpill">${img('hud_coin')}<b>${coins0}</b></div>`;
  document.body.appendChild(el);
  for (const cv of el.querySelectorAll('canvas[data-cos]')) paintCos(cv, cv.dataset.cos);
  // the coin counter sits where the HUD's is
  const hc = document.getElementById('coins');
  const pill = el.querySelector('.cxpill');
  const host = document.body.getBoundingClientRect();
  if (hc && hc.getClientRects().length) {
    const r = (hc.closest('.pill') || hc).getBoundingClientRect();
    pill.style.left = Math.round(r.left - host.left) + 'px';
    pill.style.top = Math.round(r.top - host.top) + 'px';
    pill.style.minWidth = Math.round(r.width) + 'px';
  } else { pill.style.right = '12px'; pill.style.top = '12px'; }
  const pb = pill.querySelector('b');
  const shut = el.querySelector('.cxshut');
  const hint = el.querySelector('.cxhint');
  const go = el.querySelector('.cxgo');
  let phase = 'drop';
  let speed = 1;
  let wob = 0;
  let timers = [];
  const at = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const skippable = B.state(save.data).open > 1; // the very first chest always plays in full
  const close = () => {
    if (phase === 'closed') return;
    phase = 'closed';
    timers.forEach(clearTimeout);
    el.classList.add('out');
    setTimeout(() => { el.remove(); chestOn = false; done(); }, calm() ? 0 : 220);
  };
  const finalState = () => { // every item out, every counter at its end value
    timers.forEach(clearTimeout);
    timers = [];
    phase = 'end';
    el.classList.add('opened', 'shown');
    el.querySelectorAll('.cxit').forEach((x) => x.classList.add('in'));
    const c = el.querySelector('.cxit.k-coins b');
    if (c) c.textContent = '+' + loot.coins;
    pb.textContent = coins0 + loot.coins;
    hint.hidden = true;
    go.hidden = false;
    if (cosIt && !el.querySelector('#cxreveal')) reveal(el, cosIt, tier);
  };
  go.addEventListener('click', (ev) => { ev.stopPropagation(); close(); });
  if (calm()) { SFX.burst(); finalState(); return; }

  const burst = () => {
    phase = 'burst';
    el.classList.add('opened');
    hint.hidden = true;
    SFX.burst();
    haptics.success();
    sparkle(el.querySelector('.cxstage'), tier === 'common' ? 14 : 26);
    at(() => { el.classList.add('shown'); items.forEach((it, i) => at(() => pop(it, i), 260 + i * 420)); }, 380);
    at(() => {
      if (cosIt) at(() => { reveal(el, cosIt, tier); }, 300);
      phase = 'end';
      go.hidden = false;
    }, 380 + items.length * 420 + 700);
  };
  const pop = (it, i) => {
    const node = el.querySelectorAll('.cxit')[i];
    node.classList.add('in');
    audio.pop();
    if (it.k !== 'coins') return;
    const b = node.querySelector('b');
    const t0 = performance.now();
    const step = () => {
      const q = Math.min(1, (performance.now() - t0) / 650);
      b.textContent = '+' + Math.round(loot.coins * q);
      if (q < 1 && phase !== 'closed') requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    at(() => shower(node.querySelector('img'), pill, pb, coins0, loot.coins), 500);
  };
  const wobble = () => {
    if (phase !== 'wobble') return;
    wob++;
    const d = Math.round(560 / speed);
    shut.style.setProperty('--wd', d + 'ms');
    shut.classList.remove('wob');
    void shut.offsetWidth;
    shut.classList.add('wob');
    SFX.wobble(wob);
    haptics.light();
    if (wob >= 3) at(burst, d);
    else at(wobble, d + Math.round(120 / speed));
  };
  at(() => { phase = 'wobble'; wobble(); }, 620);
  el.addEventListener('pointerdown', () => {
    if (phase === 'wobble' || phase === 'drop') { speed = Math.min(4, speed * 1.7); hint.textContent = t('chTapFaster'); }
    if (skippable && (phase === 'burst' || (phase === 'wobble' && wob >= 1))) { SFX.burst(); finalState(); }
  });
}

function itemArt(it) {
  if (it.k === 'coins') return img('hud_coin');
  if (it.k === 'acc') return `<span class="cxacc${it.dup ? ' dup' : ''}">${accSvg(it.id)}</span>`;
  if (it.k === 'cos') {
    const x = SH.item(it.id);
    return x.kind === 'room' ? img(LOOKS[x.look].room, 'cxroom') : `<canvas class="cxcv" data-cos="${it.id}" width="96" height="96"></canvas>`;
  }
  return img('btn_' + it.k);
}
function paintCos(cv, id) {
  if (!artDone) allArt.then(() => { if (cv.isConnected) paintCos(cv, id); }); // art still on the way: paint again when it lands
  const x = SH.item(id);
  const c = cv.getContext('2d');
  const w = cv.width;
  const h = cv.height;
  c.clearRect(0, 0, w, h);
  if (x.kind === 'hat') { drawHead(c, 0, w / 2, h * 0.6, 0, w * 0.6, 1, { v: 0 }); drawHat(c, w / 2, h * 0.6, 0, w * 0.6, 1, id); return; }
  if (x.kind === 'skin') { drawSkinCat(c, w * 0.68, h * 0.55, w * 0.42, id); return; }
  const art = IMG[`r7/carrier_${COLOR_PAL[1].name}`];
  if (!art) return;
  const cw = w * 0.8;
  const ch = cw * (art.height / art.width);
  c.save();
  c.translate(w / 2, h * 0.94);
  c.drawImage(art, -cw / 2, -ch, cw, ch);
  drawCarrierSkin(c, cw, ch, id);
  c.restore();
}

// the full-screen card for a rare / epic look: sparkles, the tag, the item, Wear it
function reveal(host, x, tier) {
  const r = document.createElement('div');
  r.id = 'cxreveal';
  r.className = `t-${tier}`;
  r.innerHTML = `<div class="cxrays"></div><i class="cxtier">${t(TIER[tier])}</i><small>${t(x.kind === 'room' ? 'chNewRoom' : 'chNewLook')}</small>
<div class="cxbig">${x.kind === 'room' ? img(LOOKS[x.look].room, 'cxroom') : `<canvas data-cos="${x.id}" width="200" height="200"></canvas>`}</div>
<b>${esc(loc(x.name))}</b><div class="cxrow"><button class="btn green sm cxwear">${t(x.kind === 'room' ? 'chUse' : 'chWear')}</button><button class="btn sm cxok">${t('chCollect')}</button></div>`;
  host.appendChild(r);
  const cv = r.querySelector('canvas[data-cos]');
  if (cv) paintCos(cv, x.id);
  if (!calm()) sparkle(r.querySelector('.cxbig'), 30);
  SFX.reveal();
  haptics.success();
  r.querySelector('.cxwear').addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (SH.equip(save.data, x.id)) { save.commit(); track('chest_wear', { id: x.id }); }
    ev.currentTarget.textContent = t('chWorn');
    ev.currentTarget.disabled = true;
  });
  r.querySelector('.cxok').addEventListener('click', (ev) => { ev.stopPropagation(); r.remove(); });
}

function sparkle(host, n) {
  if (!host || calm()) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'bxspark';
    host.appendChild(s);
    const a = Math.random() * Math.PI * 2;
    const d = 60 + Math.random() * 130;
    s.animate([
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(${0.6 + Math.random()})`, opacity: 0 },
    ], { duration: 700 + Math.random() * 600, delay: Math.random() * 200, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).onfinish = () => s.remove();
  }
}

// coins fly from the item to the counter, which ticks up as they land
function shower(src, pill, pb, from, add) {
  if (!src || !pill) { pb.textContent = from + add; return; }
  const a = src.getBoundingClientRect();
  const b = pill.getBoundingClientRect();
  const host = document.body.getBoundingClientRect();
  const n = clamp(Math.round(add / 12), 5, 14);
  for (let i = 0; i < n; i++) {
    const c = document.createElement('img');
    c.src = url('hud_coin');
    c.className = 'bxcoin';
    c.style.left = a.left - host.left + 'px';
    c.style.top = a.top - host.top + 'px';
    document.body.appendChild(c);
    const dx = b.left - a.left + 6;
    const dy = b.top - a.top + 4;
    c.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * 0.3 + (i - n / 2) * 14}px,${dy * 0.2 - 50 - (i % 3) * 14}px) scale(1.15) rotate(${i % 2 ? 120 : -120}deg)`, offset: 0.4 },
      { transform: `translate(${dx}px,${dy}px) scale(.55) rotate(${i % 2 ? 300 : -300}deg)` },
    ], { duration: 640, delay: i * 55, easing: 'cubic-bezier(.4,0,.7,1)', fill: 'both' }).onfinish = () => {
      c.remove();
      pb.textContent = Math.round(from + (add * (i + 1)) / n);
      pill.classList.remove('bump');
      void pill.offsetWidth;
      pill.classList.add('bump');
      if (i % 3 === 0) audio.ui('coin');
    };
  }
}

// ---------------- the map (hub.js calls this after each render) ----------------
export function decorateChapter(el, geo, curLv, lo, hi) {
  for (const node of el.querySelectorAll('.hmn.boss')) {
    const lv = +node.dataset.lv;
    const b = B.bossOf(lv);
    if (!b) continue;
    node.insertAdjacentHTML('afterbegin', `<img class="bmcastle" src="${assetUrl('r27/castle.webp')}" alt="" draggable="false">`);
    node.insertAdjacentHTML('beforeend', portrait(b, 'bmface'));
    node.classList.toggle('beaten', lv < curLv);
    node.setAttribute('aria-label', `${t('mapLevel', { n: lv })} · ${t('bossTag')} ${bossName(b)}`);
  }
  const html = [];
  for (let lv = Math.ceil(lo / 5) * 5; lv <= hi; lv += 5) {
    const gold = B.isBoss(lv);
    if (lv === curLv && !gold) continue; // the cat stands there, and the bubble under the node shows this chest
    const p = geo.pos(lv);
    const open = lv < curLv;
    const side = (p.x > geo.mid + 1 ? -1 : 1) * (gold ? -1 : 1); // the roomy side; beside a castle the other one (the cat's place is the roomy side)
    html.push(`<i class="bmchest${gold ? ' gold' : ''}${open ? ' open' : ''}" style="left:${(p.x + side * (gold ? 74 : 52) * geo.k).toFixed(1)}px;top:${(p.y + (gold ? 14 : 2) * geo.k).toFixed(1)}px">${img(gold ? (open ? 'chest_gold_open' : 'chest_gold') : open ? 'chest_wood_open' : 'chest_wood')}</i>`);
  }
  el.insertAdjacentHTML('beforeend', html.join(''));
}
export function decorateMap(m, geo, curLv) {
  const path = m.querySelector('.hmpath');
  if (!path) return;
  const bst = B.state(save.data);
  // the pill under the current node: the next chest, or one to open
  const pc = geo.pos(curLv);
  const nx = B.nextChest(curLv);
  const boss = nx.t === 'boss';
  const label = nx.left <= 1 ? t(boss ? 'chBossOne' : 'chNextOne') : t(boss ? 'chBossIn' : 'chNextIn', { n: nx.left });
  const wait = bst.q.length;
  const right = wait
    ? `<button class="bmopen" data-bx="open">${img(bst.q[0].t === 'boss' ? 'chest_gold' : 'chest_wood')}<b>${t('chTapOpen')}</b></button>`
    : `<span class="bmnext${boss ? ' boss' : ''}">${img(boss ? 'chest_gold' : 'chest_wood')}<b>${label}</b><i class="bmleft">${nx.left}</i></span>`;
  const W = path.clientWidth || 360;
  const at = `left:${clamp(pc.x, 112, W - 112).toFixed(1)}px;top:${(pc.y + 41 * geo.k).toFixed(1)}px`;
  path.insertAdjacentHTML('beforeend', `<div class="bmpill" data-at="${at}" data-first="${curLv % CHAPTER_LEN === 1 ? 1 : ''}" data-x="${pc.x.toFixed(1)}" data-y="${pc.y.toFixed(1)}" style="${at}">${right}</div>`);
  bask.rail(m);
}

// hub.js, once the view is placed (scrollTop = top): when the goals strip would cover the pill (the view keeps the current
// node low to pull the next castle / chest in, e.g. L37 on a 375x667 phone), the pill docks beside the node instead,
// compact: the chest and the levels left
export function dockPill(m, top) {
  const pill = m.querySelector('.bmpill');
  const sc = m.querySelector('.hmscroll');
  const path = m.querySelector('.hmpath');
  if (!pill || !sc || !path) return;
  pill.classList.remove('side');
  pill.style.cssText = pill.dataset.at; // its own place under the node, whatever an earlier call did
  const strip = [...document.querySelectorAll('#cafe .goals')].find((e) => e.getBoundingClientRect().height > 0);
  const vis = Math.min(sc.clientHeight, strip ? strip.getBoundingClientRect().top - sc.getBoundingClientRect().top : sc.clientHeight);
  const x = +pill.dataset.x;
  const y = +pill.dataset.y;
  if (pill.dataset.first && pill.querySelector('.bmopen')) { pill.style.top = (y - 50 * (parseFloat(getComputedStyle(path).getPropertyValue('--k')) || 1) - pill.offsetHeight).toFixed(1) + 'px'; return; } // over the node: the chapter's sign hangs under it
  const side = !pill.querySelector('.bmopen') && (!!pill.dataset.first || pill.offsetTop + pill.offsetHeight + 4 > top + vis); // or when the chapter's sign hangs right under the node
  if (!side) return;
  pill.classList.add('side');
  const W = path.clientWidth || 360;
  const w = pill.offsetWidth;
  const R = 50; // the current node's half width + air
  const cx = x > W / 2 + 6 && x + R + w <= W - 6 ? x + R + w / 2 : x - R - w / 2; // the outer side: the cat has the inner one
  pill.style.left = clamp(cx, w / 2 + 6, W - w / 2 - 6).toFixed(1) + 'px';
  pill.style.top = (y - pill.offsetHeight / 2).toFixed(1) + 'px';
}

// map chapter names past the named stops (hub.js chapterName)
export const chapterName = (c, named) => loc(B.chapterName(c, named));
