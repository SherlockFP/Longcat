// Settings row for the opt-in PixiJS (WebGPU/WebGL) board renderer (src/game/perf.js). Canvas2D stays the default.
import { t } from '../i18n.js';
import './perf.css';
import { gpuSetting, setGpu } from '../game/perf.js';

export function gpuRow() {
  const on = gpuSetting();
  if (!on && !/[?&]gpu\b/.test(location.search)) return ''; // R19: a beta switch, not a player option (open with ?gpu to flip it)
  return `<div class="setrow pfgpu"><span>${t('perfGpu')}</span><button class="toggle ${on ? 'on' : ''}" data-act="perfgpu"><i></i><b>${on ? t('on') : t('off')}</b></button></div>`;
}

export function toggleGpu() { setGpu(!gpuSetting()); }
