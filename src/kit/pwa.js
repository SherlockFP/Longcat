// PWA glue: service worker (production only) + the "install app" prompt the browser offers on supported browsers.
let deferred = null;
let onChange = () => {};
// R24: a new build waits until the player is home (map / café, nothing open); progress lives in localStorage, so a reload loses nothing
let pending = false, idle = () => true, reload = () => location.reload();

export const pwa = {
  canInstall: () => !!deferred,
  onChange: (fn) => { onChange = fn; },
  setIdle: (fn) => { idle = fn; },
  updateReady() { pending = true; pwa.apply(); },
  apply() { if (pending && idle()) { pending = false; reload(); } },
  qaReload: (fn) => { reload = fn; return pending; }, // QA: swap the reload for a counter
  async install() {
    const e = deferred;
    if (!e) return false;
    deferred = null;
    onChange();
    try {
      await e.prompt();
      return (await e.userChoice).outcome === 'accepted';
    } catch {
      return false;
    }
  },
};

export function initPwa() {
  // R17: a portal build (CrazyGames) registers no service worker, offers no install and leaves fullscreen to the portal
  if (import.meta.env.VITE_PORTAL) return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    onChange();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    onChange();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // a new deploy's worker takes over: reload once at Home so the phone runs it now, not mid-puzzle
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) pwa.updateReady(); });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((r) => r.update()).catch(() => {});
    });
    // R26 perf: the worker precaches only the app shell; hand it what this page loaded before it took over (again when the
    // page is hidden: art still in flight at the first hand-off), so the game opens offline
    const warm = () => navigator.serviceWorker.ready
      .then((r) => r.active && r.active.postMessage({ warm: performance.getEntriesByType('resource').map((x) => x.name) })).catch(() => {});
    window.addEventListener('load', warm);
    document.addEventListener('visibilitychange', () => { if (document.hidden) warm(); });
  }
  // phones: fullscreen on the first tap (browsers allow it only from a gesture; iPhone Safari has no API, it no-ops)
  if (matchMedia('(pointer: coarse)').matches) {
    const go = () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    };
    window.addEventListener('pointerup', go, { once: true });
  }
}
