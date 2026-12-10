// R21: the free clue card (a dismissible message of the notice director). The board glow is the Hint booster's own
// (game.hintId); this file only words the clue and owns the card.
import { t } from '../i18n.js';
import * as N from './notice.js';
import '../i18n-clue.js';

let m = null;

export function clueText(board, c) {
  const col = (id) => t('col_' + board.cats[id].color);
  if (!c.blocks.length) return t('clue0', { c: col(c.id) });
  if (c.blocks.length === 1) return t('clue1', { c: col(c.id), c2: col(c.blocks[0]) });
  return t('clueN', { c: col(c.id), n: c.blocks.length });
}

export function hideClue() {
  if (m) { N.end(m); m = null; }
}

export function showClue(text, onClose) {
  hideClue();
  const el = document.createElement('div');
  el.className = 'toast inplay cluecard';
  el.innerHTML = '<span></span><button class="clx" type="button"></button>';
  el.firstChild.textContent = text;
  const x = el.lastChild;
  x.setAttribute('aria-label', t('clueX'));
  x.textContent = '×';
  x.addEventListener('click', () => { hideClue(); onClose(); });
  m = N.post(N.PRI.hint, { show: () => document.body.appendChild(el), hide: () => el.remove(), ms: 0, ttl: Infinity });
}

export const clueShown = () => !!m && !m.done;
