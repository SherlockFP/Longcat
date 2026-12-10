// Accessories (R23) view: the Collection page (a page of the Residents tab, one set per page; no new tab or badge) and the
// pieces the chest reveal and the profile card share. Rules: src/game/acc.js, data: data/acc.js, art: acc-art.js.
import './acc.css';
import '../i18n-acc.js';
import { t } from '../i18n.js';
import { save } from '../kit/save.js';
import { loc } from '../game/cafe.js';
import { ACCS, SETS, DROP, owns, count, setHave, setDone, inSet, state, claim } from '../game/acc.js';
import { accSvg, silhouette } from './acc-art.js';

export const accNav = { on: false, page: 0 }; // the Collection page of the Residents tab (view state, not save data)

export const accName = (id) => loc((ACCS.find((a) => a.id === id) || {}).name);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// "{a} of {b} found" for the pill on the Residents tab
export const pillHtml = (d) => `<button class="accbtn" data-act="acccol" aria-label="${esc(t('accOpen'))}">${accSvg('party_hat')}<b>${count(d)}/${ACCS.length}</b></button>`;

const tile = (d, a) => (owns(d, a.id)
  ? `<div class="agt on r-${a.rar}">${accSvg(a.id)}<b>${esc(loc(a.name))}</b></div>`
  : `<div class="agt r-${a.rar}">${silhouette(a.id)}<b>???</b></div>`);

export function collectionHtml(d) {
  const pages = SETS.length;
  accNav.page = Math.max(0, Math.min(pages - 1, accNav.page));
  const s = SETS[accNav.page];
  const have = setHave(d, s.id);
  const all = inSet(s.id).length;
  const done = setDone(d, s.id);
  const taken = state(d).claimed[s.id];
  const foot = taken ? `<span class="acdone">${esc(t('accClaimed'))}</span>` : done ? `<button class="btn green acclaim" data-act="accclaim" data-s="${s.id}">${esc(t('accClaim', { n: s.coins }))}</button>` : `<small class="acgo">${esc(t('accSetGo', { n: s.coins }))}</small>`;
  const arrow = (dd) => `<button class="arr ${accNav.page + dd < 0 || accNav.page + dd >= pages ? 'dis' : ''}" data-act="accpage" data-p="${accNav.page + dd}" aria-label="${dd < 0 ? t('back') : t('next')}"><svg viewBox="0 0 24 24"><path d="${dd < 0 ? 'M15 5 8 12l7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  const dots = Array.from({ length: pages }, (_, i) => `<i class="${i === accNav.page ? 'on' : ''}"></i>`).join('');
  const B = DROP.bask;
  return `<div class="acol">
  <div class="acsum">${esc(t('accCount', { a: count(d), b: ACCS.length }))}</div>
  <div class="acset"><h3>${esc(loc(s.name))} <small>${esc(t('accSet', { a: have, b: all }))}</small></h3>
  <div class="agrid">${inSet(s.id).map((a) => tile(d, a)).join('')}</div>
  <div class="acfoot">${foot}</div></div>
  <div class="acsrc"><b>${esc(t('accSrcH'))}</b><span>${esc(t('accSrcBoss'))}</span><span>${esc(t('accSrcBask', { c: B.common.p, r: B.rare.p, e: B.epic.p }))}</span><span>${esc(t('accSrcWood', { w: DROP.wood.common.p }))}</span><span>${esc(t('accSrcDup'))}</span></div>
</div>
<div class="rpager">${arrow(-1)}<span class="pdots">${dots}</span>${arrow(1)}</div>`;
}
// a tap on "Claim": pays the set reward -> coins (0 = nothing)
export function claimSet(setId) {
  const n = claim(save.data, setId);
  if (n) save.commit();
  return n;
}
