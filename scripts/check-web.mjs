// Web release sanity: manifest, icons, privacy page, listing, ads OFF by default, relative base.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const bad = [];
const must = (ok, msg) => { if (!ok) bad.push(msg); };
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

const m = JSON.parse(read('public/manifest.webmanifest'));
must(m.name === 'Long Cat Out!', 'manifest name');
must(m.display === 'fullscreen' && m.orientation === 'portrait', 'manifest display/orientation');
must(m.start_url === './' && m.scope === './', 'manifest start_url/scope must be relative');
for (const [sz, purpose] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) {
  const i = m.icons.find((x) => x.sizes === sz && x.purpose === purpose);
  must(i && existsSync(join(ROOT, 'public', i.src)), `manifest icon ${sz} ${purpose}`);
}
must(existsSync(join(ROOT, 'public/privacy.html')), 'public/privacy.html');
must(existsSync(join(ROOT, 'store/listing.md')), 'store/listing.md');
must(existsSync(join(ROOT, 'RELEASE.md')), 'RELEASE.md');
must(/base:\s*'\.\/'/.test(read('vite.config.js')), "vite base must be './'");
const html = read('index.html');
must(html.includes('rel="manifest"') && !/(href|src)="\/(?!src\/)/.test(html), 'index.html: manifest link, no root-absolute paths');
const ads = read('src/kit/ads.js');
must(/provider: \['h5', 'crazygames'\]\.includes\(env\.VITE_ADS_PROVIDER\) \? env\.VITE_ADS_PROVIDER : 'off'/.test(ads), 'ads provider must default to off');
must(/if \(import\.meta\.env\.VITE_PORTAL\) return;/.test(read('src/kit/pwa.js')), 'R17: a portal build registers no service worker');
// R17: the owner's credit, in every language (one literal, never translated) and in the page meta
must(html.includes('<meta name="author" content="Sher"'), 'index.html: meta author Sher');
must(/class="madeby"[^>]*>Made by Sher</.test(read('src/ui/ui.js')), 'Settings: "Made by Sher" under the credits');
// R17 perf: a send's progress saves once after the burst; any commit() flushes it
{
  const st = {};
  globalThis.localStorage = { getItem: () => null, setItem: (k, v) => { st.v = v; st.n = (st.n || 0) + 1; } };
  const { save } = await import('../src/kit/save.js');
  st.n = 0;
  save.commitSoon(); save.commitSoon(); save.commitSoon();
  must(st.n === 0 && !!save.soon, 'commitSoon waits');
  save.commit();
  must(st.n === 1 && !save.soon, 'commit flushes a pending commitSoon once');
  save.commitSoon();
  await new Promise((r) => setTimeout(r, 1600));
  must(st.n === 2 && !save.soon, 'commitSoon writes once after the burst');
}

// R26: a new deploy's worker carries the old cache's unchanged files over on activate (a changed one is dropped)
{
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const sw = (await import('../vite.config.js')).default.plugins.find((p) => p.name === 'lco-offline-sw');
  const deploy = (files) => {
    const d = mkdtempSync(join(tmpdir(), 'lco-sw-'));
    mkdirSync(join(d, 'assets'));
    for (const [f, b] of Object.entries({ 'index.html': '<script src="./assets/main.js"></script>', 'assets/main.js': '1', ...files })) writeFileSync(join(d, f), b);
    sw.configResolved({ build: { outDir: d }, env: {} });
    sw.closeBundle();
    const src = readFileSync(join(d, 'sw.js'), 'utf8');
    rmSync(d, { recursive: true, force: true });
    return src;
  };
  const BASE = 'https://x.test/g/sw.js';
  const store = new Map();
  const abs = (u) => { const x = new URL(typeof u === 'string' ? u : u.url, BASE); x.search = ''; return x.href; };
  const caches = {
    open: async (k) => { if (!store.has(k)) store.set(k, new Map()); const m = store.get(k);
      return { match: async (u) => m.get(abs(u))?.clone(), put: async (u, r) => { m.set(abs(u), r); }, addAll: async (us) => { for (const u of us) m.set(abs(u), new Response('net')); } }; },
    keys: async () => [...store.keys()],
    delete: async (k) => store.delete(k),
  };
  const run = async (src) => {
    const on = {};
    const self = { addEventListener: (t, f) => { on[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} }, navigator: {} };
    new Function('self', 'caches', 'location', 'fetch', src)(self, caches, new URL(BASE), async () => new Response('net'));
    for (const t of ['install', 'activate']) { let p; on[t]({ waitUntil: (x) => { p = x; } }); await p; }
  };
  await run(deploy({ 'assets/a.webp': 'A', 'assets/b.webp': 'B' }));
  const [k1] = store.keys();
  const c1 = await caches.open(k1);
  await c1.put('https://x.test/g/assets/a.webp?v=1', new Response('art-a'));
  await c1.put('https://x.test/g/assets/b.webp', new Response('art-b'));
  await run(deploy({ 'assets/a.webp': 'A', 'assets/b.webp': 'B2' }));
  const ks = [...store.keys()];
  const c2 = await caches.open(ks[0]);
  must(ks.length === 1 && ks[0] !== k1, 'sw: the old cache is deleted after a deploy: ' + ks);
  must((await (await c2.match('assets/a.webp'))?.text()) === 'art-a', 'sw: an unchanged file is carried into the new cache');
  must(!(await c2.match('assets/b.webp')), 'sw: a changed file is not carried over');
}
// The carrier animation can run behind a campaign result. Verify payment fires once on that frame.
{
  const { Game } = await import('../src/game/game.js');
  const { boardOf } = await import('../src/core/curated.js');
  const { hint } = await import('../src/core/solver.js');
  const g = new Game({ getContext: () => ({}) }, { size: { W: 375, H: 667, dpr: 1, top: 0, bottom: 0 } });
  for (const instantWin of [false, true]) {
    g.load(boardOf(3), { instantWin });
    const events = [];
    g.on.finale = () => events.push('departure');
    g.on.win = stars => events.push(stars);
    for (let i = 0; i < 1800 && !events.length; i++) {
      if (!g.busy() && g.state.aliveCount) g.tapCat(hint(g.state));
      g.clock += 1 / 60;
      g.update(1 / 60);
    }
    must(events.join() === (instantWin ? 'departure,1' : 'departure'), 'campaign result is immediate, replay finale is skippable');
    g.skipFinale();
    g.flushWin();
    must(events.join() === 'departure,1' && !g.pending.some(p => p.win), 'one win even after skip and flush');
  }
}
// R26 P0 (qa/codex-r26-review.md item 3): the first Build invitation is never spent behind an adoption row (it leads
// the win card over it), and Build lands in the café room, not on the level map (full flow: a fresh-save playwright run)
{
  const mainSrc = read('src/main.js');
  const uiSrc = read('src/ui/ui.js');
  must(/winbuild\(\{ id \}\) \{[^]*?startHome\(\);[^]*?hub\.roomMode\(\);[^]*?ui\.cafe\(/.test(mainSrc), 'R26: the win card Build opens the café room (hub.roomMode after startHome)');
  must(/const go = !!info\.buildMain && !!info\.canBuild/.test(uiSrc) && !/const go = !info\.adopt/.test(uiSrc), 'R26: an adoption no longer hides the first Build invitation');
  // All campaign difficulties now share one card, so exercise the invitation and follow-up actions on that template.
  const renderWin = uiSrc.slice(uiSrc.indexOf('  win(info) {'), uiSrc.indexOf('  // continue offer:'));
  const render = new Function('root', 'save', 't', 'img', 'r7c', 'cardBtn', 'SHARE_ROUND', 'ratingRow', 'CLIP_BTN', 'AREAS', 'escHtml',
    `let cur, SHARE_SVG = ''; return { setCoins() {}, ${renderWin} };`);
  let html;
  const empty = () => '';
  const { save } = await import('../src/kit/save.js');
  const { t } = await import('../src/i18n.js');
  const card = render({ insertAdjacentHTML: (_, s) => { html = s; } }, { data: { coins: 57 } }, t, empty, empty, empty, empty, empty,
    () => '<button class="clipshare" data-act="daresheet"></button>', [{ tasks: [{ id: 'counter' }] }], s => s);
  for (const [lang, label] of [['en', 'Next level'], ['tr', 'Sonraki seviye']]) for (const stars of [1, 2, 3]) {
    save.data.settings.lang = lang;
    const info = { campaign: true, stars, score: { paws: 3 }, title: 'winTitle', coins: 27, cafeStars: stars, chain: true,
      cafeNext: { buildId: 'counter', buildName: 'Counter', buildCost: 1, stars }, adopt: 'adoption', canBuild: true };
    card.win({ ...info, buildMain: true });
    must(html.includes('cafebar slim go') && html.includes('class="btn" data-act="winbuild" data-id="counter"') && !html.includes('adoption'), 'the first invitation leads even beside an adoption');
    card.win(info);
    must(html.includes(`class="btn" data-act="next">${label}</button>`) && html.includes('class="build-small" data-act="winbuild" data-id="counter"'), 'Next leads and Build stays secondary');
    must(html.includes('class="rrow mini"') && html.includes('+27') && html.includes('+' + stars) && html.includes('class="clipshare"') && !html.includes('sharebtn'), 'compact payout and thumbnail sharing');
    card.win({ ...info, canBuild: false });
    must(!html.includes('winbuild') && !html.includes('cafebar'), 'an unaffordable build is hidden');
  }
}
// R26 town v2 (ui.js streetHtml + town.css): the Cat Street panorama's art, props and alignment
{
  const ui = read('src/ui/ui.js');
  const css = read('src/ui/town.css');
  const sh = ui.slice(ui.indexOf('function streetHtml('), ui.indexOf('// after the street mounts'));
  const used = new Set([...ui.matchAll(/town\('([a-z_]+)'/g)].map((m) => m[1]));
  for (const n of ['sky_day', 'sky_dusk', 'sky_night', 'road', 'walk_gray', 'walk_orange']) used.add(n);
  const PROPS = (ui.match(/const PROPS = \[([^\]]+)\]/) || ['', ''])[1].match(/[a-z]+/g) || [];
  for (const n of [...used, ...PROPS]) must(existsSync(join(ROOT, 'public/assets/town/town_' + n + '.webp')), `town art town_${n}.webp is missing`);
  must(!/loading="?lazy/.test(sh), 'street: no lazy images (they blinked on every re-render)');
  must(/data-act="\$\{noArea \? 'cafearea' : 'cafeview'\}" data-d="-1"/.test(sh), 'street: the cat house tile opens the house when every floor is built');
  must(/if \(h\.kind === 'mix'\) break;/.test(sh), 'street: the house loop stops at the remix units');
  const src = ui.match(/const propAt = [^\n]+/)[0];
  const propAt = new Function('PROPS', src + '\nreturn propAt;')(PROPS);
  const ps = Array.from({ length: 15 }, (_, i) => propAt(i));
  must(ps.every((p, i) => PROPS.includes(p) && p !== ps[i - 1]) && new Set(ps).size === PROPS.length && ps.join() === Array.from({ length: 15 }, (_, i) => propAt(i)).join(), 'street props: deterministic, every kind used, no two alike side by side');
  // the sky (outside the scroller) and the road (inside it) read --g/--w/--rh from the room, so their edges meet
  must(/\.vstreet \.room \{ --g: [^}]*--w: [^}]*--rh: /.test(css) && !/\.street \{[^}]*--g:/.test(css) && /\.tsky \{[^}]*bottom: var\(--rh\)/.test(css) && /\.srow::before \{[^}]*height: calc\(var\(--rh\)/.test(css), 'town.css: sky and road share --rh on the room');
  must(/html:not\(\.hubwide\) \.vstreet \.room\.goaled \{ --g: 76px; \}/.test(css), 'town.css: no goals-strip reserve on wide screens (the strip is in the side panels)');
}

// R27 (qa/codex-r26-rescore.md P1 5): art readiness is per colour. L1 (orange) loads first, then every other file settles
// but one red head: a blue + orange board plays, a red one waits, and the red board plays once that file settles
{
  const imgs = [];
  globalThis.Image = class { set src(u) { this.u = u; imgs.push(this); } };
  const A = await import('../src/game/assets.js');
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const settle = (f) => { for (const im of imgs.filter((x) => !x.done && f(x.u))) { im.done = true; im.onerror(); } };
  const board = (...cols) => ({ cats: cols.map((color) => ({ color })) });
  must(!A.artFor(board(0)), 'art: nothing is ready before loadAssets');
  const p = A.loadAssets(null, [0]);
  settle(() => true);
  await p; await flush();
  must(A.artFor(board(0)) && !A.artFor(board(0, 1)), 'art: the first colour plays, a colour still loading waits');
  settle((u) => !u.includes('cat_head_red_happy'));
  await flush();
  must(!A.artDone && A.artFor(board(0, 1)) && !A.artFor(board(7, 0)), 'art: a board whose colours landed plays while an unrelated red head hangs');
  settle(() => true);
  await flush(); await flush();
  must(A.artDone && A.artFor(board(7)), 'art: the red board plays once its last file settles');
  delete globalThis.Image;
}

if (bad.length) {
  console.error('check-web FAILED:\n  ' + bad.join('\n  '));
  process.exit(1);
}
console.log('check-web ok');
