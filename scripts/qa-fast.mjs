// Fast QA (R11x): at most 5 minutes. No playing through: every screen is reached by "teleporting" (a save injected
// into localStorage lco_save, then the window.__qa hooks), one frame each, console errors and page scroll asserted.
// vite dev on PORT (default 5193) + chrome-headless-shell over raw CDP: on Windows on the GPU (QA_NOGPU=1: software raster, CPU-heavy), on Linux the
// Playwright build with software raster (a 15 min cap; QA_LIMIT_S overrides). Frames land in qa/fast/.
// Usage: npm run qa:fast
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WIN = process.platform === 'win32';
// Linux: the newest Playwright chrome-headless-shell (PLAYWRIGHT_BROWSERS_PATH, default /opt/pw-browsers); CHROME_PATH overrides
const pwShell = () => { const d = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers'; const v = readdirSync(d).filter((n) => /^chromium_headless_shell-\d+$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop(); /* -1200 beats -999 */ return join(d, v, 'chrome-headless-shell-linux64/chrome-headless-shell'); };
const CHROME = process.env.CHROME_PATH || (WIN ? 'C:/Users/Admin/AppData/Local/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe' : pwShell());
const OUT = join(ROOT, 'qa', 'fast');
const PORT = +(process.env.PORT || 5193);
const production = process.argv.includes('--production');
if (production) process.env.QA_ONLY = 'production';
if (process.argv.includes('--r25')) process.env.QA_ONLY = 'r25-';
const LIMIT = (+process.env.QA_LIMIT_S || (WIN ? 300 : 900)) * 1000; // Linux headless has no GPU: software raster is ~3x slower
const T0 = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'lco-qaf-'));
const procs = [];
const errs = [];
const fails = [];
const kill = () => { for (const p of procs.splice(0)) { try { if (WIN) spawn('taskkill', ['/PID', String(p), '/T', '/F'], { stdio: 'ignore' }); else process.kill(p, 'SIGTERM'); } catch { /* gone */ } } };
const bye = (code) => { kill(); setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked */ } process.exit(code); }, 800); };
setTimeout(() => { console.log(`HARD TIMEOUT after ${LIMIT / 1000}s`); bye(2); }, LIMIT).unref();

try {
  process.env.QA_ISOLATED = '1'; // never hot-reload an attempt during a QA run
  if (!process.env.VITE_PUBLIC_URL && !process.env.QA_LOCAL_URL) process.env.VITE_PUBLIC_URL = 'https://example.github.io/long-cat-out/';
  const vite = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), ...(existsSync(join(ROOT, 'vite.local.config.js')) ? ['--config', 'vite.local.config.js'] : []), ...(production ? ['preview'] : []), '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', env: process.env });
  procs.push(vite.pid);
  const origin = `http://localhost:${PORT}`;
  for (let i = 0; ; i++) { try { if ((await fetch(origin + '/')).ok) break; } catch { /* not yet */ } if (i > 150) throw new Error('vite did not start'); await sleep(200); }
  const cport = await new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  const ch = spawn(CHROME, [`--remote-debugging-port=${cport}`, `--user-data-dir=${profile}`, '--headless', '--mute-audio', ...(process.env.QA_NOGPU ? ['--disable-gpu'] : WIN ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--no-sandbox', '--disable-background-networking']), '--window-size=375,667', '--disable-extensions', '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  procs.push(ch.pid);
  let targets;
  for (let i = 0; ; i++) { try { targets = await (await fetch(`http://127.0.0.1:${cport}/json/list`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch { /* not yet */ } if (i > 100) throw new Error('chrome did not start'); await sleep(200); }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0;
  const cb = new Map();
  let frame = '(boot)';
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && cb.has(d.id)) { const c = cb.get(d.id); cb.delete(d.id); if (d.error) c.rej(new Error(d.error.message)); else c.res(d.result); }
    else if (d.method === 'Runtime.exceptionThrown') errs.push(frame + ': ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(frame + ': ' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push(frame + ': ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; cb.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  for (const d of ['Page', 'Runtime', 'Log']) await send(d + '.enable');
  const size = (width, height, dpr = 2, mobile = true) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
  await size(375, 667);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });

  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]);
    return r.result.value;
  };
  const qa = (expr) => ev('window.__qa.' + expr);
  const waitFor = async (expr, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch { /* busy */ } await sleep(80); } throw new Error('timeout ' + expr); };
  const inView = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; })()`);
  // r7 hard rule: no screen scrolls (the page, panels, sheet bodies, cards, the hub; an element still animating is skipped)
  const NOSCROLL = `(() => { const bad = []; const se = document.scrollingElement; if (se.scrollHeight > innerHeight + 1) bad.push('page ' + se.scrollHeight + '>' + innerHeight);
    for (const el of document.querySelectorAll('.panel, .pbody, #cafe, #resi, .card, .rgrid, .room')) { if (el.getAnimations().some((x) => x.playState === 'running')) continue;
      const nm = (el.id || el.className).slice(0, 28); if (el.scrollHeight > el.clientHeight + 2) bad.push(nm + ' ' + el.scrollHeight + '>' + el.clientHeight);
      const r = el.getBoundingClientRect(); if (r.height && (r.bottom > innerHeight + 1 || r.top < -1)) bad.push(nm + ' off-screen ' + Math.round(r.top) + '..' + Math.round(r.bottom)); }
    return bad; })()`;
  const shot = async (name) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, name + '.png'), Buffer.from(r.data, 'base64'));
    const bad = await ev(NOSCROLL).catch(() => []);
    if (bad.length) fails.push(`${name}: scroll ${bad.join(', ')}`);
    console.log(`  ${((Date.now() - T0) / 1000).toFixed(0).padStart(3)}s ${name}${bad.length ? '  SCROLL ' + bad.join(', ') : ''}`);
  };
  // nothing drawn over the middle of el (another layer covering it, e.g. the goals strip over a map marker)
  const uncovered = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (e === h || e.contains(h)); })()`);
  const must = (ok, msg) => { if (!ok) { fails.push(frame + ': ' + msg); console.log('  FAIL ' + msg); } };
  // a step: its own frame name for the error log; a thrown step is a failure, the run goes on
  // Older rounds' slow steps only run with QA_ALL=1 (the default run must stay under the 5 min limit); QA_ONLY still reaches them.
  const LEGACY = ['r13-l10', 'f09-', 'f19-l9', 'f19-marks', 'f21-', 'f22-', 'f23-', 'looks-', 'r14-theme', 'f24-', 'f18-desk', 'r13-l3', 'r13-l5', 'r13-l7', 'f19-album', 'f20-', 'r16-talk-boss', 'r16-talk-cafe', 'r18-daily'];
  const step = async (name, fn) => { if (!process.env.QA_ALL && !process.env.QA_ONLY && LEGACY.some((x) => name.startsWith(x))) return; if (process.env.QA_ONLY && !process.env.QA_ONLY.split(',').some((x) => name.startsWith(x))) return; frame = name; try { await fn(); } catch (e) { fails.push(`${name}: ${e.message}`); console.log(`  FAIL ${name}: ${e.message}`); } };
  const boot = async (query = '') => { await send('Page.navigate', { url: origin + '/' + query }); await sleep(300); await waitFor('!!window.__qa && !!document.querySelector("#menu.on, #cafe.on, #hud.on")', 20000); await sleep(450); };
  const cfg = (lg) => `settings: { lang: '${lg}', sound: false, music: false, haptics: false }`;
  const put = (lv, { lg = 'en', extra = '', shape = true } = {}) => ev(`window.__qa?.drop?.(); localStorage.clear(); localStorage.setItem("lco_save", JSON.stringify({ v: 9, level: ${lv}, coins: 400, meta: { sessions: 4 }, cafe: { stars: 0, built: {} }, ${cfg(lg)}${extra ? ', ' + extra : ''} }))${shape ? '; localStorage.setItem("lco_shape", JSON.stringify({ shape: 1, fold: 1 }))' : ''}`);
  const winCard = async () => { await waitFor('window.__qa.state().screen === "win"', 30000); await waitFor('!!document.querySelector("#modal .card.win")', 10000); await sleep(900); };
  const closeCards = async () => { for (const sel of ['#smodal [data-sgo]', '#cmodal [data-cgo]']) await ev(`document.querySelector(${JSON.stringify(sel)})?.click()`); await sleep(250); };
  const home = async () => { await qa('home()'); await sleep(700); };

  await send('Page.navigate', { url: origin + '/' });
  await sleep(300);

  // Shipped build only, clean browser, real touches. Finish L1, disable the
  // network and HTTP cache, then reopen into L2 using just the service worker.
  if (production) await step('production', async () => {
    const ready = '!!document.querySelector("#hud.on") && !document.getElementById("loading")';
    await waitFor(ready, 15000);
    must(await ev('!window.__qa && JSON.parse(localStorage.lco_save).level === 1'), 'fresh production session');
    await waitFor('!!navigator.serviceWorker.controller', 30000);
    await sleep(500);
    await shot('production-first');
    for (const [x,y] of [[89,318],[138,318],[187,318],[236,318],[286,318],[89,462],[89,510],[286,510]]) {
      await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y}] });
      await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
      await sleep(220);
    }
    await waitFor('!!document.querySelector("#modal .rating")', 20000);
    await sleep(1100);
    must(await ev('JSON.parse(localStorage.lco_save).level === 2 && document.querySelectorAll(".rating .star.on").length === 3'), 'three paws on a clean clear');
    await shot('production-win');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled:true });
    await send('Network.emulateNetworkConditions', {offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await send('Page.reload');
    await sleep(600);
    await waitFor(ready,15000);
    await ev('document.fonts.ready.then(() => true)');
    must(await ev('!navigator.onLine && document.querySelector(".lvl-pill").textContent.includes("2") && document.fonts.check("700 18px Fredoka")'), 'offline board and font');
    await shot('production-offline');
  });

  // ---- the map ----
  await step('f01-map-l1', async () => {
    await put(1); await boot(); await home();
    must(await ev('!!document.querySelector("#menu.on")') && /Level 1/.test(await ev('document.querySelector("#menu").textContent')), 'L1: the plain home (the café and its map open at L4) with Play level 1');
    await shot('f01-map-l1');
  });
  await step('f02-map-l37', async () => {
    await put(37, { extra: 'boss: { last: 36, q: [] }' }); await boot(); await home();
    must(await ev('!!document.querySelector(".hmn.boss[data-lv=\'40\'] .bmcastle")'), 'L40 castle node');
    must(await inView('.hmn.boss[data-lv="40"]'), 'the L40 boss castle is in view from L37');
    must(await ev(`(() => { const p = document.querySelector('.bmpill').getBoundingClientRect(); const node = document.querySelector('#cafe .hmn.cur').getBoundingClientRect(); const ov = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return ![...document.querySelectorAll('#cafe .goals')].some((g) => g.getBoundingClientRect().height && ov(p, g.getBoundingClientRect())) && !ov(p, node); })()`), 'the chest pill clear of the goals strip and the current node'); // the pill takes no pointer events: rectangles, not elementFromPoint
    must(await uncovered('#cafe .hmn.cur b'), 'the current node is not under another layer');
    must(await ev('!document.querySelector("[data-tab=season], .bmflame")'), 'no Season badge, no flame meter on the map');
    await shot('f02-map-l37');
  });
  await step('f03-map-chapter-edge', async () => {
    await put(12); await boot(); await home();
    const layers = await ev(`[...document.querySelectorAll('#cafe .hubmap .lookch')].map((e) => e.className)`);
    must(layers.some((c) => c.includes('t-garden')) && layers.some((c) => c.includes('t-autumn') && c.includes('fade')), 'L12: the garden fades into the autumn park ' + JSON.stringify(layers));
    const top = await ev(`(() => { const sc = document.querySelector('#cafe .hmscroll'); const f = [...document.querySelectorAll('#cafe .lookch.fade')].pop(); if (!sc || !f) return -1; sc.scrollTop = f.offsetTop + f.offsetHeight - 150 - sc.clientHeight / 2; return Math.round(sc.scrollTop); })()`);
    must(top >= 0, 'a chapter boundary to scroll to');
    await sleep(400);
    await shot('f03-map-chapter-edge');
  });

  // ---- the house: two residents, no two poses on top of each other ----
  await step('f04-house-2res', async () => {
    await put(15, { extra: 'cafe: { stars: 2, built: { counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1 } }' }); await boot();
    await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(900);
    const r = await ev(`(() => { const R = (e) => e.getBoundingClientRect(); const room = document.querySelector('#cafe .room'); if (!room) return { n: -1, bad: ['no room'] };
      const vis = (e) => !e.hidden && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.05 && R(e).width > 0;
      const res = [...room.querySelectorAll('.guest.g7')].filter(vis); const bad = [];
      const ov = (a, b) => a.left < b.right - 4 && b.left < a.right - 4 && a.top < b.bottom - 4 && b.top < a.bottom - 4;
      res.forEach((a, i) => { const ra = R(a); res.forEach((b, j) => { if (j > i && ov(ra, R(b))) bad.push('overlap ' + i + '/' + j); });
        const poses = [...a.querySelectorAll('.gimg')].filter((p) => vis(p)); if (poses.length > 1 && poses.filter((p) => +getComputedStyle(p).opacity > 0.5).length > 1) bad.push('two poses on cat ' + i); });
      return { n: res.length, bad }; })()`);
    must(r.n >= 2, `two residents in the room (${r.n})`);
    must(!r.bad.length, 'residents: ' + r.bad.join(' '));
    await shot('f04-house-2res');
  });

  // ---- play boards ----
  await step('f05-l4-teach', async () => {
    await put(4); await boot(); await qa('level(4)'); await sleep(900);
    must((await qa('tut()')).length > 4, 'L4 teaching card text');
    must(await inView('#tut'), 'L4 teaching card on screen');
    await shot('f05-l4-teach');
  });
  await step('f06-l16-heart', async () => {
    await put(16, { shape: false }); await boot(); await qa('level(16)');
    await waitFor('window.__qaShape.card() === "shape"', 8000); await sleep(500);
    await closeCards(); await sleep(400);
    const i = await ev('window.__qaShape.info()');
    must(i.shape === 'heart', 'L16 is the heart: ' + i.shape);
    must(i.cell >= 30, `L16 cells ${i.cell}px >= 30`);
    await shot('f06-l16-heart');
  });
  await step('f07-l22-quilt', async () => {
    await put(22); await boot(); await qa('level(22)'); await sleep(900); await closeCards();
    let i = await ev('window.__qaShape.info()');
    must(i.folds.length && !i.folds[0].open, 'L22 starts with a closed flap');
    await shot('f07-l22-quilt-before');
    // fast-forward: the game clock at 6x, the solver's line until the flap's count is reached
    await qa('slow(6)');
    for (let k = 0; k < 30 && !(await ev('window.__qaShape.info()')).folds[0].open; k++) { await waitFor('!window.__qa.state().busy', 8000); await qa('solveStep()'); await sleep(60); }
    i = await ev('window.__qaShape.info()');
    must(i.folds[0].open, 'the flap opened');
    await waitFor('!window.__qaShape.unfolding() && !window.__qa.state().busy', 8000); await qa('slow(1)'); await sleep(400);
    must((await ev('window.__qaShape.info()')).cell >= 30, 'L22 cells >= 30 after the unfold');
    await shot('f08-l22-quilt-after');
  });

  // ---- R13 opening: the late hint (L1), the heart (L3), the forced x3 (L5), the quilt (L7), the L10 mini boss ----
  await step('r13-l1-hint', async () => {
    await put(1); await boot(); await qa('level(1)'); await sleep(1000);
    must((await qa('hintId()')) == null, 'L1: no arrow before the player hesitates');
    await sleep(2700);
    must((await qa('hintId()')) != null, 'L1: the arrow after a 3 s hesitation');
    await shot('r13-l1-hint');
    // R14: a slow phone keeps the board held (baked) while the hint shows; only its arrow moves
    await ev('window.__perf.forceSlow = true'); await sleep(600);
    const h0 = await ev('window.__perf.hold || 0'); await sleep(500);
    must((await ev('window.__perf.hold || 0')) > h0 && (await qa('hintId()')) != null, 'L1: the board stays held while the hint shows');
    await shot('r14-l1-hint-held');
    await ev('window.__perf.forceSlow = false');
  });
  await step('r13-l3-heart', async () => {
    await put(3, { shape: false }); await boot(); await qa('level(3)'); await sleep(1200);
    must(!(await ev('!!document.getElementById("smodal")')), 'L3: no shape modal, one line instead');
    const tut = await qa('tut()');
    must(/heart/i.test(tut), 'L3 one-line card: ' + tut);
    const i = await ev('window.__qaShape.info()');
    must(i.shape === 'heart' && i.cell >= 30, 'L3 heart board, cells ' + i.cell);
    await shot('r13-l3-heart');
  });
  await step('r13-l5-x3', async () => {
    await put(5); await boot(); await qa('level(5)'); await sleep(900);
    must(/blue/i.test(await qa('tut()')), 'L5 one-line card');
    for (const id of [0, 1, 3, 4, 6]) { await qa(`tap(${id})`); await sleep(150); await waitFor('!window.__qa.state().busy', 8000); }
    must(JSON.stringify((await qa('state()')).bench) === '[3,5]', 'L5: the three blues parked ' + JSON.stringify((await qa('state()')).bench));
    await qa('tap(7)');
    await waitFor('(window.__qa.chainFx() || {}).n >= 3', 8000); await sleep(450);
    await shot('r13-l5-x3');
  });
  await step('r13-l7-quilt', async () => {
    await put(7, { shape: false }); await boot(); await qa('level(7)'); await sleep(1200);
    must(!(await ev('!!document.getElementById("smodal")')), 'L7: no quilt modal, one line instead');
    must(/quilt/i.test(await qa('tut()')), 'L7 one-line card');
    const i = await ev('window.__qaShape.info()');
    must(i.folds.length === 1 && !i.folds[0].open && i.folds[0].need === 3, 'L7 starts with a closed quilt: ' + JSON.stringify(i.folds));
    await shot('r13-l7-quilt');
  });
  await step('r13-l10-mini', async () => {
    await put(10, { extra: 'boss: { last: 9, q: [] }' }); await boot(); await qa('level(10)');
    await waitFor('!!document.getElementById("bossintro")', 8000); await sleep(800);
    must(await inView('#bossintro') && await inView('#bossbar'), 'mini boss intro + nameplate on screen');
    const st = await qa('state()');
    must(st.cell >= 30 && st.board.join('x') === '7x7', 'L10 mini boss board ' + st.board + ' cells ' + st.cell);
    await shot('r13-l10-intro');
    await waitFor('!document.getElementById("bossintro")', 6000); await sleep(300);
    await shot('r13-l10-board');
    await qa('slow(5)'); await qa('winNow()');
    await waitFor('!!document.getElementById("bossdefeat")', 20000); await qa('slow(1)'); await sleep(1300);
    await shot('r13-l10-defeat');
    await winCard();
    must(await ev('!!document.querySelector("#modal .bxchest.gold")'), 'the L10 win card holds the gold chest');
    await ev('document.querySelector("#modal .bxchest").click()');
    await waitFor('!!document.getElementById("chestfx")', 4000);
    for (let k = 0; k < 6; k++) { await ev('document.getElementById("chestfx")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(120); }
    await waitFor('!!document.getElementById("cxreveal")', 12000); await sleep(800);
    must(/RARE!/.test(await ev('document.getElementById("cxreveal").textContent')), 'the mini boss chest is rare');
    await shot('r13-l10-chest');
  });

  // ---- the boss: intro + HP, defeat, the gold chest, the reveal ----
  await step('f09-boss', async () => {
    await put(20, { extra: 'boss: { last: 19, q: [] }' }); await boot(); await qa('level(20)');
    await waitFor('!!document.getElementById("bossintro")', 8000); await sleep(800);
    must(await inView('#bossintro') && await inView('#bossbar'), 'boss intro + nameplate on screen');
    const st = await qa('state()');
    must(st.cell >= 30, `L20 boss cells ${st.cell}px >= 30 (${st.board})`);
    await shot('f09-l20-boss-intro');
    await qa('slow(5)');
    const order = await qa('order()');
    for (const cid of order.slice(0, Math.ceil(order.length * 0.5))) { await qa(`tap(${cid})`); await sleep(70); }
    await waitFor('!window.__qa.state().busy', 10000); await qa('slow(1)'); await sleep(700);
    const hp = await ev('window.__boss.cur()');
    must(hp && hp.shown > 0 && hp.shown < hp.total, 'the HP drops as cats land ' + JSON.stringify(hp));
    await shot('f10-l20-boss-hp');
    await qa('slow(5)'); await qa('winNow()');
    await waitFor('!!document.getElementById("bossdefeat")', 20000); await qa('slow(1)'); await sleep(1300);
    await shot('f11-boss-defeat');
    await winCard();
    must(await ev('!!document.querySelector("#modal .bxchest.gold")'), 'the win card holds the gold chest');
    await ev('document.querySelector("#modal .bxchest").click()');
    await waitFor('!!document.getElementById("chestfx")', 4000); await sleep(700);
    await shot('f12-boss-chest-opening');
    for (let k = 0; k < 6; k++) { await ev('document.getElementById("chestfx")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(120); } // taps speed it up / skip
    await waitFor('!!document.getElementById("cxreveal")', 12000); await sleep(800);
    must(/RARE!/.test(await ev('document.getElementById("cxreveal").textContent')), 'the first boss chest is rare');
    await shot('f13-boss-chest-reveal');
  });
  await step('f14-l5-chest', async () => {
    await put(5); await boot(); await qa('level(5)'); await sleep(500); await qa('slow(5)'); await qa('winNow()');
    await winCard(); await qa('slow(1)');
    // Milestone chests wait on the hub map, even if the player immediately continues.
    must(await ev('!document.querySelector("#modal .bxchest, #chestfx")'), 'no milestone interruption on L5');
    await ev('document.querySelector("#modal [data-act=next]").click()');
    await sleep(1000);
    must(await ev('window.__qa.state().level === 6 && !document.querySelector("#modal, #chestfx, .toast")'), 'the next board stays clear');
    await home();
    must(await inView('#cafe .bmopen'), 'the L5 milestone chest waits on the map');
    await ev('document.querySelector("#cafe .bmopen").click()');
    await waitFor('!!document.getElementById("chestfx")', 4000);
    for (let k = 0; k < 6; k++) { await ev('document.getElementById("chestfx")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(120); }
    await waitFor('!document.querySelector("#chestfx .cxgo").hidden', 12000); await sleep(500);
    await shot('f14-l5-chest');
  });

  // ---- shop tabs ----
  await step('f15-shop', async () => {
    await put(30, { extra: 'coins: 900' }); await boot(); await home();
    await qa('screen("shop")'); await sleep(600);
    for (const tab of ['offers', 'coins', 'boosters', 'style']) {
      await ev(`document.querySelector('[data-act=stab4][data-tab=${tab}]').click()`); await sleep(400);
      const over = await ev(`[...document.querySelectorAll('#sheet .shop4 .stab, #sheet .shop4 .s4h, #sheet .shop4 .s4nm, #sheet .shop4 .s4buy')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length`);
      must(!over, `shop ${tab}: text overflows`);
      await shot('f15-shop-' + tab);
    }
  });

  // ---- the win card with its share row (EN, and the TR frame) ----
  for (const lg of ['en']) { // R17: TR share labels are covered by r16-fix-win-tr
    await step('f16-win-' + lg, async () => {
      await put(60, { lg }); await boot(); await qa('level(13)'); await sleep(600); await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(400);
      must(await inView('#modal [data-act=share], #modal [data-act=sharecard], #modal [data-act=daresheet]'), 'the share row fits'); // R24: a chain replay's share button opens the sheet
      must(await inView('#modal [data-act=next]'), 'Next fits');
      await shot('f16-win-share-' + lg);
    });
  }

  // ---- a dare link on a fresh save ----
  await step('f17-dare-landing', async () => {
    const code = await qa(`dareCode({ n: 16, b: 5, k: 'l', m: 'chain', g: 2, nm: 'Ana', rev: 5 })`);
    must(code.startsWith('5l16-'), 'a new L16 dare says 5: ' + code);
    await ev('localStorage.clear()');
    await boot('?c=' + code);
    await waitFor('!!document.querySelector("#modal .card.dare")', 8000); await sleep(500);
    must(/Ana dares you!/.test(await ev('document.querySelector("#modal .card.dare").textContent')), 'landing names Ana');
    must(await inView('#modal [data-act=dareplay]'), 'Play on the landing');
    await shot('f17-dare-landing');
  });

  // ---- R12 (sol-r12-3 fix 5): pin an album page with no postcard yet: every slot names its board, the map follows it ----
  for (const lg of ['en']) { // R17: one language keeps the suite under 5 minutes (TR copy fit is covered by the r16/r17 TR steps)
    await step('f19-album-pin-' + lg, async () => {
      await put(30, { lg }); await boot(); await home();
      const pp = (Math.floor((((await qa('week()')) % 24) + 24) % 24 / 4) + 2) % 6; // two pages past this week's
      await qa(`act('album', { p: ${pp} })`); await sleep(500);
      must(await ev('!!document.querySelector("#sheet .albprint [data-act=albpin]")'), 'an unfinished page offers Set as goal');
      await qa(`act('albpin', { p: '${pp}' })`); await sleep(600);
      must(!(await ev('!!document.querySelector("#sheet .albprint [data-act=albpin]")')) && (await ev('document.querySelector("#sheet .albprint small").textContent')).length > 10, 'pinned: the button turns into the goal line');
      must(await ev('document.querySelectorAll("#sheet .album .pc.empty.step .pcgo").length') === 4, 'all four released postcards name their board');
      must(await inView('#sheet .albprint'), 'the print row fits');
      await shot('f19-album-pin-' + lg);
      await qa(`act('closesheet')`); await sleep(400);
      const pg = await ev(`JSON.parse(localStorage.getItem('lco_save')).album.pin`);
      must(pg === pp, 'the pin is saved ' + pg);
      must(await ev('(() => { const b = document.querySelector("#cafe .room .rtalb .rtcard"); return !!b && b.dataset.act === "showplay" && +b.dataset.w < window.__qa.week(); })()'), 'the map strip is a past week board of the pinned page');
      await shot('f19-map-pinned-' + lg);
    });
  }

  // ---- R12 (sol-r12-3 fix 6): the code printed on a clip, typed into Friend Results, imports the reply like the QR ----
  for (const lg of ['tr']) { // R17: one language (TR, the longer copy)
    await step('f20-friend-code-' + lg, async () => {
      await put(30, { lg, extra: "fr: { sent: ['ab12cd'], list: [] }" }); await boot(); await home();
      await qa(`act('events', { tab: 'friends' })`); await sleep(500);
      must(await inView('#sheet #frcode') && await inView('#sheet [data-act=frcode]'), 'the code box fits');
      await shot('f20-friend-code-' + lg);
      await ev(`document.getElementById('frcode').value = 'not a code'; document.querySelector('[data-act=frcode]').click()`); await sleep(400);
      must(!(await ev('!!document.querySelector("#modal .card.dare")')) && await ev('!!document.querySelector("#sheet #frcode")'), 'a bad code stays on the tab');
      await ev(`document.getElementById('frcode').value = ' Example.github.io/long-cat-out/?c=3L13-5-C2-ZZ9K01-R3-AB12CD '; document.querySelector('[data-act=frcode]').click()`);
      await waitFor('!!document.querySelector("#modal .card.dare")', 8000); await sleep(500);
      must(await inView('#modal [data-act=dareplay]'), 'the landing plays the counter-dare');
      await shot('f20-friend-code-landing-' + lg);
      await ev('document.querySelector("#modal [data-act=dareskip]")?.click()'); await sleep(600);
      await qa(`act('events', { tab: 'friends' })`); await sleep(500);
      must(await ev('document.querySelectorAll("#sheet .frrow").length') === 1, 'the reply is in Friend Results');
      await shot('f20-friend-code-list-' + lg);
    });
    // the Events sheet: Daily, this week's one event, Friends
    await step('f24-events-' + lg, async () => {
      await put(30, { lg }); await boot(); await home();
      await qa(`act('events')`); await sleep(500);
      must(await ev('document.querySelectorAll("#sheet .stabs .stab").length') === 3, 'three tabs: Daily, the event, Friends');
      await shot('f24-events-' + lg);
      await qa(`act('evtab', { tab: 'daily' })`); await sleep(400);
      must(await inView('#sheet .sdays'), 'the Daily tab shows the streak days');
      await shot('f24-events-daily-' + lg);
    });
  }

  // ---- desktop 1920x1080: the map in the column, side panels, the painted backdrop ----
  await step('f18-desk-1920', async () => {
    await size(1920, 1080, 1, false);
    await put(12); await boot(); await home();
    await waitFor(`performance.getEntriesByType('resource').some((e) => /look-desk/.test(e.name))`, 8000); await sleep(500);
    must(/look-desk-/.test(await ev('getComputedStyle(document.documentElement, "::before").backgroundImage')), 'the sides show the cat street');
    must(await inView('#hubL') && await inView('#hubR'), 'both side panels in the window');
    await shot('f18-desk-1920-map');
    await size(375, 667);
  });

  // ---- R12 L9 (sol-r12-3 fixes 1 + 2) at 360x640: the order on the teaching card (no bubble), then the seat rule; the
  // pair's tag and route clear of cats and exit arrows; parked first, the pair still wins (EN). L10: the old L9 ----
  for (const lg of ['en']) { // R17: one language (the L9 pair is played again in r16-fix-l9-bench)
    await step('f19-l9-pair-' + lg, async () => {
      await size(360, 640);
      await put(9, { lg }); await boot(); await qa('level(9)'); await sleep(600); await closeCards();
      const rule = lg === 'en' ? 'A parked mom + kitten takes 2 seats.' : 'Park eden anne + yavru 2 minder kaplar.';
      const card = () => ev('(() => { const t = document.getElementById("tut"); return t && !t.hidden ? { txt: t.textContent, clip: t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1, gap: Math.round(t.getBoundingClientRect().top - 10 - window.__qa.layout().cellsB) } : null; })()');
      let c = await card();
      must(!(await ev('!!document.querySelector(".ordintro")')), 'no order bubble on L9');
      must(c && !/12/.test(c.txt) && !c.clip && c.gap >= 0, 'R16: one message per lesson, the order never takes the card: ' + JSON.stringify(c));
      await shot('f19-l9-order-' + lg);
      await waitFor(`document.getElementById("tut")?.textContent === ${JSON.stringify(rule)}`, 5000);
      c = await card();
      must(!c.clip && c.gap >= 0, 'the seat rule sits whole on the card: ' + JSON.stringify(c));
      const fn = await qa('fun()');
      must(fn.pairCost === (lg === 'en' ? '2 seats' : '2 minder') && fn.pairWait === (lg === 'en' ? 'Green in 3 carriers' : 'Yeşil 3 taşıyıcı sonra gelir'), 'the pair tag: ' + JSON.stringify(fn));
      const clash = await qa('pairClash()');
      must(Array.isArray(clash) && !clash.length, 'the pair tag clear of cats and exit arrows: ' + JSON.stringify(clash));
      await shot('f19-l9-rule-' + lg);
      if (lg === 'en') {
        await qa('slow(6)');
        // R14 (rev 8): the last blue waits on the little green, which parks beside the pair until the end
        for (const id of [9, 5, 6, 11, 4]) { await waitFor('!window.__qa.state().busy', 8000); await qa(`tap(${id})`); await sleep(60); }
        await waitFor('!window.__qa.state().busy', 8000); await sleep(300);
        must(/took 2 seats/.test(await qa('tut()')), 'the pair park is named on the card');
        must((await qa('state()')).screen === 'play', 'five seats hold the pair and the little green');
        await shot('f19-l9-pair-parked');
        for (const id of [1, 2, 3, 7, 0, 8]) { await waitFor('!window.__qa.state().busy', 8000); await qa(`tap(${id})`); await sleep(60); }
        await winCard(); await qa('slow(1)');
        // R13: L10 is the mini boss now (the old L9 stays on a token 6 link): the r13-l10-* steps cover it
      }
      await size(375, 667);
    });
  }
  // ---- R12 appeal (sol-r12-3 fix 4): calmer markings on the crowded showcase board and a crowded late board, 375x812 ----
  await step('f19-marks', async () => {
    await size(375, 812, 3);
    await put(220); await boot();
    await qa('level(60)'); await sleep(600);
    must((await qa('appealBoard()')) === 12, 'the showcase board holds 12 cats');
    await sleep(900);
    await shot('f19-marks-showcase');
    await qa('level(218)'); await sleep(1200); // a crowded late board (220 is a boss: its intro covers the board)
    for (let k = 0; k < 3; k++) { await ev('document.querySelector("[data-cgo]")?.click()'); await sleep(500); }
    await shot('f19-marks-late');
    await size(375, 667);
  });

  // ---- R13: timed baskets, the start gifts, accessibility ----
  // icon-only buttons with no name, and tap targets under 44px (hit-tested: 21px out from the centre each way still lands
  // on the button, so a grown hit area counts), in the given root; buttons in a scrolled-away part are skipped
  const A11Y = (root) => `[...document.querySelectorAll(${JSON.stringify(root)})].flatMap((r) => [...r.querySelectorAll('button, [role=button], a[href]')]).filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => { const r = b.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; for (let p = b.parentElement; p; p = p.parentElement) { if (getComputedStyle(p).overflowY === 'visible') continue; const q = p.getBoundingClientRect(); if (r.top - 6 < q.top || r.bottom + 6 > q.bottom) return ''; } // at / past the edge of its scrolling list
    const at = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && h.closest('button, [role=button], a[href]') === b; }; if (!at(cx, cy)) return '';
    const nm = (b.getAttribute('aria-label') || b.textContent || '').trim(); const bad = []; if (!nm) bad.push('no-name');
    if (![[cx - 21, cy], [cx + 21, cy], [cx, cy - 21], [cx, cy + 21]].every(([x, y]) => at(x, y))) bad.push(Math.round(r.width) + 'x' + Math.round(r.height));
    return bad.length ? (b.className || b.tagName).toString().slice(0, 30) + ' ' + (b.dataset.act || '') + ' ' + bad.join(',') : ''; }).filter(Boolean)`;
  await step('f21-baskets', async () => {
    const tn = Date.now();
    await put(30, { extra: `bask: { s: [{ r: 'common', end: 1 }, { r: 'rare', end: ${tn + 40 * 60000} }, { r: 'epic', end: 0 }], k: 0, g: 5, w: 1 }` }); await boot(); await home();
    must((await ev('document.querySelectorAll("#cafe .bkrail button.bkslot").length')) === 3, 'three baskets on the map rail');
    must(await inView('#cafe .bkslot.s-wake') && await uncovered('#cafe .bkslot.s-ready b'), 'the rail is in view and on top');
    must(/\d+m/.test(await ev('document.querySelector("#cafe .bkslot.s-wake b").textContent')), 'a waking basket shows its time left as text');
    await shot('f21-baskets-map');
    await ev('document.querySelector("#cafe .bkslot.s-wake").click()'); await sleep(400);
    must(+(await ev('document.querySelector("#sheet .bkprice")?.textContent')) === 60, 'the 40-minute wake costs 60 coins');
    await shot('f21-baskets-sheet');
    await ev('document.querySelector("#sheet [data-bk=coins]").click()');
    await waitFor('!!document.getElementById("chestfx")', 4000);
    for (let k = 0; k < 6; k++) { await ev('document.getElementById("chestfx")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(120); }
    await waitFor('!document.querySelector("#chestfx .cxgo").hidden', 12000); await sleep(400);
    await shot('f21-baskets-open');
    await ev('document.querySelector("#chestfx .cxgo").click()'); await sleep(900);
    must((await ev('document.querySelectorAll("#cafe .bkrail button.bkslot").length')) === 2 && (await ev('window.__bask.st().k')) === 1, 'the bought basket opened and left the rail');
  });
  await step('f22-gift-l1', async () => {
    await put(1, { shape: true }); await ev('localStorage.setItem("lco_save", localStorage.getItem("lco_save").replace(\'"coins":400\', \'"coins":50\'))'); await boot();
    await qa('level(1)'); await sleep(500); await qa('slow(5)'); await qa('winNow()');
    await winCard(); await qa('slow(1)');
    // The first gift pays immediately and its announcement waits for the hub.
    must(await ev('window.__bask.st().g === 1 && JSON.parse(localStorage.lco_save).coins >= 120 && !document.querySelector("#chestfx")'), 'first gift paid without an overlay');
    await home();
    must(await ev('/gift/i.test(document.querySelector(".hubnotice")?.textContent)'), 'the first gift is announced on the hub');
    await shot('f22-gift-l1');
    await put(6, { extra: `bask: { s: [], k: 0, g: 5, w: 1 }` }); await boot(); // L6 drops a rare basket (basket.js roll)
    await qa('level(6)'); await sleep(500); await qa('slow(5)'); await qa('winNow()');
    await winCard(); await qa('slow(1)');
    // Basket drops now appear on the hub rail instead of competing with the Next button.
    must(await ev('!document.querySelector("#modal .bknote, #modal .bxchest, #chestfx")'), 'no basket or chest interrupting the win');
    await home();
    must(await inView('#cafe .bkrail .t-rare') && await ev('/Rare basket/.test(document.querySelector(".hubnotice")?.textContent)'), 'rare basket and notice on the map');
    await shot('f22-win-drop');
  });
  await step('f23-a11y', async () => {
    await put(30, { lg: 'tr', extra: `bask: { s: [{ r: 'rare', end: 0 }], k: 0, g: 5, w: 1 }, settings: { lang: 'tr', sound: false, music: false, haptics: false, big: true }` }); await boot(); await home();
    must(await ev('document.documentElement.classList.contains("bigtext")'), 'Bigger text is on after a reload');
    const map = await ev(A11Y('#cafe'));
    must(!map.length, 'map: every button named and >= 44px: ' + JSON.stringify(map));
    await shot('f23-a11y-map-big');
    await qa('screen("shop")'); await sleep(600);
    const shop = await ev(A11Y('#sheet'));
    must(!shop.length, 'shop: every button named and >= 44px: ' + JSON.stringify(shop));
    await shot('f23-a11y-shop-big');
    await ev('document.querySelector("#sheet [data-act=closesheet]").click()'); await sleep(300);
    await qa('screen("settings")'); await sleep(400);
    await shot('f23-a11y-settings-big');
  });
  await step('looks-board', async () => {
    await put(25, { extra: "shop: { eq: { room: 'room_sunny', skin: 'skin_galaxy' }, own: { skin_galaxy: 1 } }" }); await boot();
    await qa('level(25)'); await closeCards(); await sleep(700);
    must((await qa('state()')).level === 25 && await inView('#pf-near'), 'level 25 renders the chapter board');
    must(await ev('window.__qa.state().level === 25 && JSON.parse(localStorage.getItem("lco_save")).shop.eq.skin === "skin_galaxy"'), 'galaxy fur stays on');
    await shot('looks-board');
  });
  await step('looks-shop', async () => {
    await put(25); await boot();
    await qa('screen("shop")'); await qa('act("stab4", {tab:"style"})');
    await qa('act("shopcat", {k:"skin"})'); await qa('act("shopsel", {id:"skin_galaxy"})'); await sleep(450);
    must(await inView('.k-skin .s4item.sel[data-id="skin_galaxy"]'), 'Galaxy fur is selected and visible');
    must(await inView('.s4cat[data-k="room"]'), 'all four categories fit on screen');
    await shot('looks-shop');
  });
  // R14: Fast paws is offered only while a basket waits
  await step('r14-paws', async () => {
    for (const [s, want] of [['[]', false], [`[{ r: 'common', end: 1 }]`, false], [`[{ r: 'rare', end: 0 }]`, true]]) {
      await put(30, { extra: `bask: { s: ${s}, k: 0, g: 5, w: 1 }` }); await boot();
      await qa('screen("shop")'); await sleep(500);
      must((await ev('!!document.querySelector("#sheet .s4paws")')) === want, `Fast paws ${want ? 'shown' : 'hidden'} with baskets ${s}`);
    }
  });
  // R14: one board per chapter theme (room_sunny follows the chapter) and the two premium rooms, each with a fur skin
  // R17: three boards (the other chapter themes are unchanged since R14 and kept the suite under 5 minutes)
  for (const [th, lv, skin, room] of [['garden', 7, 'skin_golden'], ['lantern', 35, 'skin_golden'], ['galaxy', 25, 'skin_galaxy', 'room_galaxy']]) {
    await step('r14-theme-' + th, async () => {
      await put(lv, { extra: `shop: { eq: { room: '${room || 'room_sunny'}', skin: '${skin}' }, own: { ${skin ? skin + ': 1, ' : ''}${room ? room + ': 1' : ''} } }, boss: { last: ${lv - 1}, q: [] }` }); await boot();
      await qa(`level(${lv})`); await sleep(400); await closeCards();
      await ev('document.getElementById("bossintro")?.click()'); await waitFor('!document.querySelector(".ordintro:not(.tuck)")', 5000); await sleep(500);
      must((await qa('state()')).level === lv && await inView('#pf-near'), `L${lv} renders the ${th} board`);
      await shot('r14-theme-' + th);
    });
  }
  // ---- R13 (schedule 3): the three new pieces, each on its lesson board: the one-time card, the board, then the solver's
  // line until the piece's moment (the padlock opens, the gate drops, the twins run) ----
  for (const [name, lv, k, moment] of [
    ['f21-lock', 101, 'lock', `(() => { const id = window.__qa.mechCat('lock'); return id != null && !window.__qa.mechState().locked.includes(id); })()`],
    ['f22-gate', 121, 'gate', `window.__qa.mechState().gates === 0`],
    ['f23-twin', 141, 'twin', `window.__qa.mechState().twins === 0`],
  ]) {
    await step(name, async () => {
      await put(lv); await boot(); await qa(`level(${lv})`); await sleep(900);
      const cards = [];
      for (let i = 0; i < 3; i++) { // the pack intro may come first, then the piece's card
        const c = await ev(`document.querySelector('#cmodal .card')?.dataset.k || ''`);
        if (!c) break;
        const t = await ev(`document.querySelector('#cmodal .card .cpt')?.textContent || ''`);
        cards.push(c + ':' + t);
        if (c === 'mech') await shot(name + '-card');
        await ev(`document.querySelector('#cmodal [data-cgo]')?.click()`); await sleep(450);
      }
      must(cards.some((c) => c.startsWith('mech:')), `L${lv}: the one-time card for the ${k} ` + JSON.stringify(cards));
      must((await qa('tut()')).length > 10, `L${lv}: the lesson line`);
      must((k === 'gate' ? (await qa('objs()')).includes('gate') : (await qa(`mechCat('${k}')`)) != null), `L${lv} carries a ${k}`);
      const inf = await ev("window.__qaShape.info()");
      must(inf.cell >= 30, `L${lv} cells ${inf.cell}px (${inf.w}x${inf.h})`);
      // R14: the order bubble keeps off the queue capsule (a colour gate's carrier may wait there)
      const clash = await ev(`(async () => { for (let i = 0; i < 25; i++) { const b = document.querySelector('.ordintro'); const q = window.__qa.layout().queue; if (b && q) { const r = b.getBoundingClientRect(), c = document.getElementById('game').getBoundingClientRect(); return r.right > c.left + q.x0 && r.left < c.left + q.x1 && r.bottom > c.top + q.y0 && r.top < c.top + q.y1 ? 'over' : 'clear'; } await new Promise((f) => setTimeout(f, 80)); } return 'none'; })()`);
      must(clash !== 'over', `L${lv}: the order bubble covers the queue capsule`);
      await sleep(300);
      await shot(name + '-board');
      await qa('slow(6)');
      let gateSeen = null;
      for (let i = 0; i < 30 && !(await ev(moment)); i++) {
        await waitFor('!window.__qa.state().busy', 8000); await qa('solveStep()');
        if (k === 'gate') for (let j = 0; j < 120 && gateSeen == null; j++) { // R14: the gate drops on screen as its carrier drives off
          const m = await ev('(() => { const s = window.__qa.mechState(), q = window.__qa.state(); return { shown: s.gatesShown, open: s.gates === 0, leaving: q.leaving, busy: q.busy }; })()');
          if (!m.shown) { gateSeen = m.leaving; break; }
          if (!m.open && !m.busy) break;
          await sleep(25);
        }
        await sleep(60);
      }
      must(await ev(moment), `L${lv}: the ${k} moment happened on the solver's line`);
      if (k === 'gate') must(gateSeen > 0, `L${lv}: the gate opened on screen with ${gateSeen} carrier(s) driving off`);
      if (k === 'lock') { const b = (await qa('state()')).bench; must(b[0] <= 3, `L${lv}: the padlock opened with ${b[0]} of ${b[1]} seats taken (3 at most)`); }
      await waitFor('!window.__qa.state().busy', 8000); await qa('slow(1)'); await sleep(500);
      await shot(name + '-after');
    });
  }

  // ---- R16 fix lane (sol-r15-1): one track on the early win card, L9 taught on the bench, one message per lesson, a
  // calm map (QA_ONLY=r16-fix) ----
  // Only the invitation has a primary Build button. Later builds sit beside the reward totals.
  const nextInfo = () => ev(`(() => { const b = document.querySelector('#modal .card.win .nextrow > .btn'); if (!b) return null; const r = b.getBoundingClientRect();
    const side = [...document.querySelectorAll('#modal .card.win .r7row > *')].filter((e) => e !== b).map((e) => e.getBoundingClientRect().height);
    return { h: Math.round(r.height), w: Math.round(r.width), cw: document.querySelector('#modal .card.win').clientWidth, side: Math.round(Math.max(0, ...side)), compact: !!document.querySelector('#modal .card.win.compact') }; })()`);
  for (const lg of ['en', 'tr']) {
    await step('r16-fix-win-' + lg, async () => {
      // L6, no café star yet: this first clear makes the Wooden counter (1 star) affordable
      await put(6, { lg }); await boot(); await qa('level(6)'); await sleep(600); await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(400);
      must(await ev('!!document.querySelector("#modal .mainrew .cafebar.go") && !!document.querySelector("#modal [data-act=winbuild][data-id]")'), 'the first affordable build leads the card and Build names it');
      must(await ev('JSON.parse(localStorage.getItem("lco_save")).meta.buildNudge === 1'), 'the build nudge is spent once shown');
      // The invitation keeps just its café line, with no retention or streak promotions.
      must(await ev('!document.querySelector("#modal .purr, #modal .rttm")'), 'no streak or tomorrow line');
      const nx = await nextInfo();
      must(nx && nx.h >= 54 && nx.h <= 64 && nx.h > nx.side && (!nx.compact || nx.w >= nx.cw * 0.8 || nx.w >= 120), 'Build / Next is the one big action (R24: Build shares the row, never a ball): ' + JSON.stringify(nx));
      // Campaign sharing uses only the thumbnail, leaving the full translated Next label room.
      must(await inView('#modal .clipshare') && await ev('!document.querySelector("#modal .sharebtn, #modal .nudge")'), 'share icon only');
      must(await inView('#modal [data-act=next]') && await inView('#modal .card.win .r7row'), 'Next and the invitation fit');
      await shot('r16-fix-win-' + lg);
      // the next clear: the build waits as the quiet café line, never the lead again
      await qa('level(7)'); await sleep(600); await closeCards(); await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(400);
      // The second affordable win keeps Build as a smaller shortcut and promotes Next.
      const label = lg === 'en' ? 'Next level' : 'Sonraki seviye';
      must(await ev(`(() => { const next = document.querySelector('#modal .btn[data-act=next]'), build = document.querySelector('#modal .build-small[data-act=winbuild]');
        return !document.querySelector('#modal .cafebar') && next?.textContent === '${label}' && next.scrollWidth <= next.clientWidth + 1 && next.offsetHeight >= 54 && build?.offsetHeight < next.offsetHeight;
      })()`), 'localized Next is primary and Build stays reachable');
      await shot('r16-fix-win2-' + lg);
    });
  }
  await step('r16-fix-l9-bench', async () => {
    await size(360, 640);
    await put(9); await boot(); await qa('level(9)'); await sleep(900); await closeCards();
    must((await qa('meta()')).cur === 'pair', 'L9 is still the curated pair board');
    must(!(await ev('!!document.querySelector(".ordintro")')), 'no order bubble on the L9 lesson');
    let fn = await qa('fun()');
    must(fn.seats && !fn.seats.parked && fn.seats.seats[1] - fn.seats.seats[0] === 1, 'two adjacent cushions lit before the pair parks: ' + JSON.stringify(fn.seats));
    must(Array.isArray(await qa('pairClash()')) && !(await qa('pairClash()')).length, 'the pair tag clear of cats');
    await shot('r16-fix-l9-lit');
    await qa('slow(6)');
    for (const id of [9, 5, 6, 11, 4]) { await waitFor('!window.__qa.state().busy', 8000); await qa(`tap(${id})`); await sleep(60); }
    await waitFor('!window.__qa.state().busy', 8000); await qa('slow(1)'); await sleep(400);
    fn = await qa('fun()');
    must(fn.seats && fn.seats.parked, 'the parked pair keeps one bracket over its two seats: ' + JSON.stringify(fn.seats));
    must(fn.seats.seats.includes(fn.seats.kitSeat), 'R17: the kitten (drawn smaller) sits on one of the bracket seats: ' + JSON.stringify(fn.seats));
    await shot('r16-fix-l9-bracket');
    await size(375, 667);
  });
  await step('r16-fix-lesson', async () => {
    // L7 (the quilt lesson): the rule card alone, no keeper bubble; L13 (no lesson) still gets the bubble
    await put(7, { shape: false }); await boot(); await qa('level(7)'); await sleep(400);
    let seen = false;
    for (let i = 0; i < 30 && !seen; i++) { seen = await ev('!!document.querySelector(".ordintro")'); await sleep(100); }
    must(!seen, 'L7: no order bubble while the lesson shows');
    must((await qa('tut()')).length > 4 && await ev('!document.getElementById("ordstrip").hidden'), 'L7: the lesson card and the keeper strip');
    await shot('r16-fix-lesson-l7');
    await put(13); await boot(); await qa('level(13)');
    seen = false;
    for (let i = 0; i < 30 && !seen; i++) { seen = await ev('!!document.querySelector(".ordintro")'); await sleep(100); }
    must(seen, 'L13 (no lesson): the order bubble still shows');
  });
  await step('r16-fix-map', async () => {
    await put(12); await boot(); await home();
    must(!(await ev('!!document.querySelector("#cafe .tab .otag")')), 'L12: no Shop badge in the opening');
    await put(30); await boot(); await home(); await sleep(400);
    const m = await ev(`(() => { const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const badges = [...document.querySelectorAll('#cafe .dot:not([hidden]), #cafe .tab .otag')].filter(vis).length;
      const loops = document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity && a.effect.target && vis(a.effect.target))
        .map((a) => a.effect.target).filter((t) => !t.closest('.cafe-play, .hmcat, .bmface, .hmlife')).map((t) => (t.className.baseVal ?? t.className).slice(0, 30));
      return { badges, loops }; })()`);
    must(m.badges <= 1, 'the map shows one red badge at most: ' + m.badges);
    must(!m.loops.length, 'only Play pulses on the map: ' + JSON.stringify(m.loops));
    must(await uncovered('#cafe .cafe-play'), 'Play is on top');
    await shot('r16-fix-map');
  });

  // ---- R16 talking cats: one bubble on the board (forced via __qaTalk), the boss answer, a café guest's line, the toggle ----
  const talkIn = async () => { const b = await ev('window.__qaTalk.box()'); return b.r > b.l && b.l >= 0 && b.t >= 0 && b.r <= 376 && b.b <= 668; };
  for (const [kind, lg] of [['bench', 'tr'], ['chain', 'en'], ['bossWin', 'tr']]) {
    await step('r16-talk-' + kind, async () => {
      await put(12, { lg }); await boot(); await qa('level(12)'); await sleep(900); await closeCards();
      await qa('tutSet("")'); await waitFor('!document.querySelector(".ordintro:not([hidden]), .toast.inplay")', 8000); await sleep(300); // R20: a talk bubble yields to the order bubble, a toast and the hint card (one message at a time)
      must(await ev(`window.__qaTalk.say('${kind}')`), `L12: a ${kind} bubble shows`);
      await sleep(250);
      const s = await ev('window.__qaTalk.text()');
      must(s.length > 1 && s.length <= 24, `the ${kind} line is short: "${s}"`);
      must(await talkIn(), `the ${kind} bubble sits inside the screen`);
      must((await ev('document.querySelectorAll("#talk").length')) === 1, 'one bubble element');
      await shot('r16-talk-' + kind);
    });
  }
  await step('r16-talk-boss', async () => {
    await put(20); await boot(); await qa('level(20)'); await sleep(700); await closeCards();
    must(!(await ev('window.__qaTalk.text()')), 'no bubble while the boss intro is up');
    await ev('document.getElementById("bossintro")?.click()'); await waitFor('!document.getElementById("bossintro")', 6000);
    await sleep(2500);
    must(!(await ev('window.__qaTalk.text()')), 'Sol r16: no boss reply over the playable board');
  });
  await step('r16-talk-quiet-l2', async () => {
    await put(2); await boot(); await qa('level(2)'); await sleep(900);
    await qa('tap(0)'); await sleep(400);
    must(!(await ev('window.__qaTalk.text()')), 'L2: no chatter in the opening');
  });
  await step('r16-talk-cafe', async () => {
    await put(15, { lg: 'tr', extra: 'cafe: { stars: 2, built: { counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1 } }' }); await boot();
    await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(900);
    const s = await ev('window.__qaTalk.hub()');
    must(s.length > 1, `a tapped guest speaks: "${s}"`);
    await sleep(500);
    await shot('r16-talk-cafe');
  });
  await step('r18-daily-chest', async () => {
    await put(12); await boot();
    await ev('(async () => { const { save } = await import("/src/kit/save.js"); save.data.quests.list.forEach((x) => { x.c = 1; }); save.data.quests.chest = 0; })()');
    await ev('document.querySelector("[data-act=quests]").click()'); await sleep(500);
    await ev('document.querySelector("[data-act=chest]").click()');
    await waitFor('!!document.getElementById("chestfx")', 3000).catch(() => must(false, 'the daily chest opens with the chest animation'));
    await sleep(1500); await ev('document.getElementById("chestfx")?.click()'); await sleep(1800);
    await shot('r18-daily-chest');
  });
  await step('r16-talk-settings', async () => {
    await put(12); await boot(); await qa('screen("settings")'); await sleep(500);
    must(await ev('!!document.querySelector("#modal [data-k=chatter].on")'), 'Settings: Cat chatter, on by default');
    await shot('r16-talk-settings');
    await ev('document.querySelector("#modal [data-k=chatter]").click()'); await sleep(300);
    await qa('level(12)'); await sleep(900); await closeCards();
    must(!(await ev(`window.__qaTalk.say('free')`)), 'chatter off: no bubble');
  });

  // ---- R17 score lane (sol-r16 / sol-r17): Made by Sher in Settings, the big win card's one share button and its sheet,
  // the L9 pair after landing, the dare landing that plays in one tap (QA_ONLY=r17-score) ----
  for (const [lg, big] of [['en', false], ['tr', true]]) {
    await step(`r17-score-settings-${lg}${big ? '-big' : ''}`, async () => {
      await put(12, { lg, extra: big ? `settings: { lang: '${lg}', sound: false, music: false, haptics: false, big: true }` : '' }); await boot(); await qa('screen("settings")'); await sleep(500);
      must((await ev('document.querySelector("#modal .settings .madeby")?.textContent || ""')) === 'Made by Sher', 'Settings: "Made by Sher" in every language');
      must(await inView('#modal .settings .madeby') && await inView('#modal .settings [data-act=close]'), 'the credit and Close fit on screen');
      await shot(`r17-score-settings-${lg}${big ? '-big' : ''}`);
    });
  }
  for (const lg of ['en']) {
    await step('r17-score-bigwin-' + lg, async () => {
      // Even hard levels with a share moment use the compact card and a single thumbnail action.
      await put(60, { lg, extra: 'meta: { sessions: 4, shareNudge: 1, bestChain: 8 }' }); await boot(); await qa('level(25)'); await sleep(600); await closeCards();
      await qa('moment("sweep")'); await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(500);
      const w = await ev(`(() => { const c = document.querySelector('#modal .card.win'); const out = (s) => [...document.querySelectorAll('#modal .card.win ' + s)].filter((e) => !e.closest('.dsheet')).length;
        const R = (e) => e && e.getBoundingClientRect(); const ov = (a, b) => !!a && !!b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const chip = document.querySelector('#modal .iqchip'), stars = [...document.querySelectorAll('#modal .stars .star')];
        return { big: !!c && !c.classList.contains('compact'), dare: out('[data-act=daresheet]'), others: out('[data-act=share], [data-act=sharecard], [data-act=shareclip]'), hidden: !!document.querySelector('#modal .dsheet[hidden]'),
          chip: !!chip, clash: stars.some((s) => ov(R(s), R(chip))) }; })()`);
      must(!w.big && !w.chip && await inView('#modal .chainclip .clipshare'), 'compact hard win, no time medal and one thumbnail');
      must(w.dare === 1 && w.others === 0 && w.hidden, 'one share icon with link, replay and QR card in its sheet: ' + JSON.stringify(w));
      must(!w.clash, 'no star over the gold-time pill' + (w.chip ? '' : ' (no pill this run)'));
      must(await ev('document.querySelectorAll("#modal .stars .star").length === 3 && !document.querySelector("#modal .stars .iqchip")'), 'R19: three fixed star slots, the pill is not inside the row');
      const nx = await nextInfo();
      must(nx && nx.h >= 54 && nx.h > nx.side, 'Next stays the one big action: ' + JSON.stringify(nx));
      must(await inView('#modal [data-act=next]') && await inView('#modal .card.win [data-act=daresheet]'), 'Next and the share icon fit');
      await shot('r17-score-bigwin-' + lg);
      await ev('document.querySelector("#modal .card.win [data-act=daresheet]").click()'); await sleep(300);
      must(await ev('!document.querySelector("#modal .dsheet").hidden'), 'the share icon opens its sheet');
      must(await inView('#modal .dsheet [data-act=share]') && await inView('#modal .dsheet [data-act=sharecard]'), 'the sheet holds the link and the QR card');
      await shot('r17-score-bigwin-sheet-' + lg);
      await ev('document.querySelector("#modal .dsheet .sscard").click()'); await sleep(150);
      must(await ev('!document.querySelector("#modal .dsheet").hidden'), 'a tap inside the sheet keeps it open');
      await ev('document.querySelector("#modal .dsheet .lbx").click()'); await sleep(150);
      must(await ev('document.querySelector("#modal .dsheet").hidden'), 'x closes the sheet');
    });
  }
  for (const lg of ['en', 'tr']) {
    await step('r17-score-dare-' + lg, async () => {
      // a round-3 dare: the landing is the target and Play this board; the thread and the name wait on the result
      const code = await qa(`dareCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 4, nm: 'Deniz', i: 'dz0001', r: 'an0001', pg: 3, th: [{ nm: 'Ana', v: 3 }], rd: 3 })`);
      await ev(`window.__qa?.drop?.(); localStorage.clear(); localStorage.setItem("lco_save", JSON.stringify({ v: 9, level: 1, ${cfg(lg)} }))`);
      await boot('?c=' + code);
      await waitFor('!!document.querySelector("#modal .card.dare")', 8000); await sleep(500);
      const land = await ev(`(() => { const c = document.querySelector('#modal .card.dare'); const p = c.querySelector('[data-act=dareplay]'), g = c.querySelector('.dgoal');
        return { name: !!c.querySelector('#darename'), thread: !!c.querySelector('.dthread'), label: p.textContent, after: !!(g.compareDocumentPosition(p) & 4), bottom: Math.round(p.getBoundingClientRect().bottom) }; })()`);
      must(!land.name && !land.thread, 'the landing has no name field and no round history: ' + JSON.stringify(land));
      must(land.label === (lg === 'en' ? 'Play this board' : 'Bu tahtayı oyna') && land.after, 'Play this board sits right under the target: ' + JSON.stringify(land));
      must(land.bottom <= 667 && await inView('#modal [data-act=dareplay]'), 'Play is above the fold');
      await shot('r17-score-dare-landing-' + lg);
      await ev('document.querySelector("#modal [data-act=dareplay]").click()'); await sleep(900);
      must((await qa('state()')).mode === 'play', 'one tap: the dared board');
      await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(500);
      must(await ev('document.querySelectorAll("#modal .dres").length === 1 && !document.querySelector("#modal .dres .dvs")'), 'R19: the result is ONE line (no chip row)');
      must(await inView('#darename') && await inView('#modal .card.win [data-act=share], #modal .card.win [data-act=retry]'), 'the name field sits beside Dare back');
      await ev('(() => { const i = document.getElementById("darename"); i.value = "Ece"; i.dispatchEvent(new Event("change")); })()');
      must(JSON.parse(await ev('localStorage.getItem("lco_save")')).meta.nick === 'Ece', 'the name is kept for the reply');
      await shot('r17-score-dare-result-' + lg);
    });
  }

  // ---- R17 money lane (dev fake ads: 2 s each): the rewarded offers and the shop without a store backend ----
  const money = () => qa('money()');
  const adWait = async () => { await sleep(500); await waitFor('!document.querySelector(".fake-ad")', 4000); await sleep(200); };
  await step('r17-money-seat', async () => {
    await put(13); await boot(); await qa('closeLoss(true)'); await qa('level(13)'); await sleep(900); await closeCards(); // R27: L14's scripted loss needs two seats now
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(600);
    must((await money()).seatAd, 'a close loss offers +1 seat for an ad');
    await ev('document.querySelector("#modal [data-act=morehelp]")?.click()'); await sleep(300);
    await shot('r17-money-seat');
    await ev('window.__qaAdMs = 300; document.querySelector("#modal [data-act=adheart]").click()'); await adWait();
    const m = await money();
    must(m.counters.ad_grant_seat === 1 && (await qa('state().screen')) === 'play', 'the seat is granted after the ad and play resumes');
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(400);
    must(!(await money()).seatAd, 'one rewarded seat per board');
  });
  await step('r17-money-double', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('winNow()'); await winCard();
    // Only boss wins can double coins. Keep the grant and placement checks on the first mini boss.
    const ordinary = await money();
    must(!ordinary.dc && !ordinary.dcBtn, 'no Double coins on an ordinary first clear');
    await put(10, { extra: 'meta: { sessions: 4, buildNudge: 1 }' }); await boot(); await qa('level(10)');
    await sleep(900); await qa('winNow()'); await winCard();
    const m = await money();
    must(m.dc > 0 && m.dcBtn, 'a first boss clear offers Double coins');
    must(await inView('#modal .dcbtn') && await inView('#modal [data-act=next]'), 'Double coins and Next both on screen');
    must(await ev('document.querySelector("#modal [data-act=next]").getBoundingClientRect().top < document.querySelector("#modal .dcbtn").getBoundingClientRect().top'), 'Double coins sits under Next');
    await shot('r17-money-double');
    await ev('window.__qaAdMs = 300; document.querySelector("#modal .dcbtn").click()'); await adWait();
    const m2 = await money();
    must(m2.coins === m.coins + m.dc && !m2.dcBtn && m2.counters.ad_grant_dcoins === 1, `coins doubled once (${m.coins} -> ${m2.coins}, +${m.dc})`);
  });
  await step('r17-money-life', async () => {
    await put(14, { extra: `lives: { n: 0, t: ${Date.now()} }` }); await boot(); await qa('screen("nolives")'); await sleep(400);
    must(await ev('!!document.querySelector("#sheet [data-act=adlife]")'), 'zero lives: +1 life for an ad');
    await shot('r17-money-life');
    await ev('window.__qaAdMs = 300; document.querySelector("#sheet [data-act=adlife]").click()'); await adWait();
    const m = await money();
    must(m.lives === 1 && !m.sheet, 'one life granted, the sheet closes');
  });
  await step('r17-money-hint', async () => {
    await put(14, { extra: 'coins: 0, boosters: { hint: 0, scoop: 0, undo: 0 }' }); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await ev('document.querySelector("[data-act=hint]").click()'); await sleep(400);
    must((await money()).sheet === 'hintad' && !(await ev('!!document.querySelector(".fake-ad")')), 'no hints, no coins: an explicit offer, no ad yet');
    await shot('r17-money-hint');
    await ev('window.__qaAdMs = 300; document.querySelector("#sheet [data-act=adhint]").click()'); await adWait();
    must((await money()).counters.ad_grant_hint === 1, 'the hint is granted after the ad');
  });
  await step('r17-money-shop-nostore', async () => {
    await put(30, { extra: 'cafe: { stars: 2, built: { counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1 } }' }); await boot();
    must(!(await qa('noStore(true)')), 'QA flag: no store backend');
    await qa('screen("shop")'); await sleep(500);
    must(await ev('!document.querySelector("#sheet .s4soon, #sheet [data-tab=coins], #sheet .cash")'), 'no cash rows, no Coins tab, no Coming soon');
    must(await ev('!!document.querySelector("#sheet .s4bun [data-act=shopbundle]")'), 'the helper bundle shows once a resident lives in');
    await shot('r17-money-shop-nostore');
    await ev('document.querySelector("#sheet [data-act=stab4][data-tab=style]").click()'); await sleep(400);
    for (const k of ['skin', 'room']) { await ev(`document.querySelector("#sheet [data-act=shopcat][data-k=${k}]").click()`); await sleep(250); must(await ev('!document.querySelector("#sheet .s4soon, #sheet .cash")'), `no premium cosmetics (${k})`); }
    await qa('noStore(false)');
  });

  // ---- R19 ui lane: win card at 320x568 (EN + TR), the fail modal, a dare loss, the map, Settings TR big, the shop ----
  for (const lg of ['en', 'tr']) {
    await step('r19-ui-win-' + lg, async () => {
      await size(320, 568);
      try {
        await put(6, { lg }); await boot(); await qa('level(6)'); await sleep(600); await qa('slow(5)'); await qa('winNow()');
        await winCard(); await qa('slow(1)');
        const w = await ev(`(() => ({ stars: document.querySelectorAll('#modal .stars .star').length, off: document.querySelectorAll('#modal .stars .star.off').length, chipIn: !!document.querySelector('#modal .stars .iqchip'),
          bars: document.querySelectorAll('#modal .cafebar').length, nres: document.querySelectorAll('#modal .nres').length }))()`);
        must(w.stars === 3 && w.off === 0 && !w.chipIn, 'flawless solver clear earns three paws: ' + JSON.stringify(w));
        must(await ev('JSON.parse(localStorage.lco_save).bestStars[6] === 3 && JSON.parse(localStorage.lco_save).cafe.stars === 1'), 'three paws, one café star');
        must(w.bars <= 1 && w.nres === 0, 'one progress line: ' + JSON.stringify(w));
        // Campaign totals settle immediately. Keep checking the HUD and text for stray animated coins.
        must(await ev('!document.querySelector(".flycoin") && +document.querySelector("#coins").textContent === JSON.parse(localStorage.lco_save).coins'), 'final balance without count-up');
        let bad = '';
        for (let i = 0; i < 28 && !bad; i++) {
          bad = await ev(`(() => { const c = document.getElementById('coins'); if (c && !/^\\d+$/.test(c.textContent)) return 'hud ' + c.textContent;
            const R = (e) => e.getBoundingClientRect(); const txt = [...document.querySelectorAll('#modal .card.win .title, #modal .card.win .cbtxt, #modal .card.win .paybd')].flatMap((e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()]; });
            for (const f of document.querySelectorAll('.flycoin:not(.flystar)')) { if (+getComputedStyle(f).opacity < 0.2) continue; const a = R(f); if (txt.some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) return 'coin over text'; }
            return ''; })()`);
          await sleep(100);
        }
        must(!bad, 'coin fly: ' + bad);
        must(await inView('#modal [data-act=next]') && await inView('#modal .card.win .stars'), 'Next and the stars fit 320x568');
        await shot('r19-ui-win-' + lg);
      } finally { await size(375, 667); }
    });
  }
  await step('r19-ui-fail', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(600);
    const f = await ev(`(() => { const R = (e) => e && e.getBoundingClientRect(); const tag = R(document.querySelector('#modal .stucktag'));
      return { primary: document.querySelectorAll('#modal .frow .btn').length, bundle: !!document.querySelector('#modal [data-act=starter], #modal .offercard'), more: !!document.querySelector('#modal [data-act=morehelp]'),
        moreShown: !!document.querySelector('#modal .morebox') && getComputedStyle(document.querySelector('#modal .morebox')).display !== 'none', tagTop: tag ? Math.round(tag.top) : null }; })()`);
    must(f.primary === 1 && !f.bundle && f.more && !f.moreShown, 'fail: one primary action, no bundle, the rest under More help: ' + JSON.stringify(f));
    const lay = await qa('layout()');
    must(f.tagTop == null || f.tagTop >= lay.beltY, `the No seat left! tag is under the belt (${f.tagTop} vs ${Math.round(lay.beltY)})`);
    await shot('r19-ui-fail');
    await ev('document.querySelector("#modal [data-act=morehelp]").click()'); await sleep(300);
    await shot('r19-ui-fail-more');
  });
  for (const lg of ['en', 'tr']) {
    await step('r19-ui-dare-loss-' + lg, async () => {
      const code = await qa(`dareCode({ n: 13, b: 5, k: 'l', m: 'chain', g: 12, nm: 'Deniz', i: 'dz0002', r: 'an0002', pg: 3 })`);
      await ev(`window.__qa?.drop?.(); localStorage.clear(); localStorage.setItem("lco_save", JSON.stringify({ v: 9, level: 1, ${cfg(lg)} }))`);
      await boot('?c=' + code);
      await waitFor('!!document.querySelector("#modal .card.dare")', 8000); await sleep(400);
      await ev('document.querySelector("#modal [data-act=dareplay]").click()'); await sleep(900);
      await qa('slow(5)'); await qa('winNow()');
      await winCard(); await qa('slow(1)'); await sleep(400);
      const d = await ev(`(() => ({ title: document.querySelector('#modal .card.win .title').textContent, line: document.querySelector('#modal .dres')?.textContent || '',
        retryFirst: !!(document.querySelector('#modal [data-act=retry]')?.compareDocumentPosition(document.querySelector('#modal [data-act=next]') || document.body) & 4) }))()`);
      must(d.title === (lg === 'en' ? 'So close!' : 'Az kaldı!'), 'a loss never cheers: ' + d.title);
      must(/(You|Sen) \S+ vs Deniz \S+/.test(d.line), 'one line "You x vs Deniz x": ' + d.line);
      must(d.retryFirst, 'Retry leads the loss result');
      must(await inView('#modal .card.win [data-act=retry]') && await inView('#modal .card.win [data-act=next]'), 'Retry and Continue fit');
      await shot('r19-ui-dare-loss-' + lg);
    });
  }
  await step('r19-ui-map', async () => {
    await put(37, { extra: `boss: { last: 36, q: [] }, bask: { s: [{ r: 'rare', end: 0 }], k: 0, g: 5, w: 1 }, lives: { n: 0, t: ${Date.now()} }` }); await boot(); await home();
    const m = await ev(`(() => { const vis = (e) => getComputedStyle(e).display !== 'none'; const slots = [...document.querySelectorAll('#cafe .bkslot')];
      const t = document.getElementById('lives-t'); const tag = document.querySelector('#cafe .sptag');
      return { empty: slots.filter((e) => e.classList.contains('empty') && vis(e)).length, filled: slots.filter((e) => !e.classList.contains('empty') && vis(e)).length, livesPx: t ? parseFloat(getComputedStyle(t).fontSize) : 99, tagImg: tag ? !!tag.querySelector('img') : true }; })()`);
    must(m.livesPx >= 12, 'lives timer >= 12 px: ' + JSON.stringify(m)); // owner: the map keeps its old look (empty basket pills, plain Claim pill)
    must(await uncovered('#cafe .hmn.cur b') && await inView('#cafe .hmn.cur'), 'the current node is visible above the strips');
    await shot('r19-ui-map');
  });
  await step('r19-ui-settings-tr-big', async () => {
    await put(30, { lg: 'tr', extra: `settings: { lang: 'tr', sound: false, music: false, haptics: false, big: true }` }); await boot(); await home();
    await qa('screen("settings")'); await sleep(500);
    const s = await ev(`(() => { const bad = []; const rows = {};
      for (const tg of document.querySelectorAll('#modal .setgrid .toggle')) { const b = tg.querySelector('b'), k = tg.querySelector('i'); const rb = b.getBoundingClientRect(), rk = k.getBoundingClientRect();
        if (b.scrollWidth > b.clientWidth + 1 || (rb.left < rk.right - 1 && rk.left < rb.right - 1)) bad.push('clip ' + b.textContent);
        const y = tg.closest('.setrow').offsetTop; (rows[y] = rows[y] || []).push(Math.round(tg.getBoundingClientRect().top)); }
      for (const y of Object.keys(rows)) if (Math.max(...rows[y]) - Math.min(...rows[y]) > 1) bad.push('misaligned row ' + y + ' ' + rows[y]);
      if (document.querySelector('#modal .pfgpu')) bad.push('GPU switch shown');
      return bad; })()`);
    must(!s.length, 'TR toggles: word clear of the knob, rows aligned: ' + JSON.stringify(s));
    await shot('r19-ui-settings-tr-big');
  });
  await step('r19-ui-shop-unaffordable', async () => {
    await put(30, { extra: 'coins: 5, cafe: { stars: 2, built: { counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1 } }' }); await boot();
    await qa('noStore(true)'); await qa('screen("shop")'); await sleep(500);
    must(await ev('!document.querySelector("#sheet .s4soon, #sheet [data-tab=coins], #sheet .cash, #sheet .s4starter")'), 'no store: no cash, no Premium, no Coins tab');
    must(await ev('[...document.querySelectorAll("#sheet .s4buy.dim .s4need")].some((e) => /\\d/.test(e.textContent) && /more|daha/.test(e.textContent))'), 'an unaffordable price says how many coins are missing');
    await shot('r19-ui-shop-unaffordable');
    await qa('noStore(false)');
  });

  // ---- R19 café life: pet reactions, profile card (EN + TR), rename, favourite spot ----
  const COUNTER = 'counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1';
  const room2 = async (lg = 'en', built = COUNTER, lv = 15) => { await put(lv, { lg, extra: `cafe: { stars: 2, built: { ${built} } }` }); await boot(); await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(900); };
  const gsel = (id) => `#cafe.on .guest.g7[data-id=${id}]`;
  await step('r19-cafe-pet', async () => {
    await room2();
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).click()`); await sleep(420);
      seen.push((await ev('window.__qaLife.rx("mochi")')).join(','));
      must(await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).classList.contains('petted')`), `tap ${i + 1}: the resident is petted`);
      await shot('r19-cafe-pet-' + (i + 1));
      await sleep(1700); // past the 1.5 s second-tap window: a plain pet again, never the card
    }
    must(seen.join('|') === 'rx-purr|rx-yawn|rx-roll', 'three distinct reactions in rotation: ' + seen.join('|'));
    must(!(await ev('!!document.querySelector("#cafecard")')), 'slow taps never open the card');
    must((await ev('window.__qaLife.state().rx.mochi')) === 3, 'the rotation is saved');
  });
  for (const lg of ['en', 'tr']) {
    await step('r19-cafe-card-' + lg, async () => {
      await room2(lg);
      await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).click()`); await sleep(300);
      await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).click()`); await sleep(500); // the second tap within 1.5 s
      must(await ev('!!document.querySelector("#cafecard")'), 'a second tap opens the profile card');
      const txt = await ev('document.querySelector("#cafecard").textContent');
      must(lg === 'en' ? /Mochi/.test(txt) && /Likes:/.test(txt) && /Moved in today/.test(txt) && /Sleepy/.test(txt) : /Mochi/.test(txt) && /Sevdikleri:/.test(txt) && /Bugün taşındı/.test(txt) && /Uykucu/.test(txt), 'card text (name, mood, likes, days) in ' + lg + ': ' + txt.slice(0, 120));
      must(await inView('#cafecard'), 'the card is fully on screen');
      await shot('r19-cafe-card-' + lg);
      if (lg === 'en') { // outside tap closes; a long press opens it without a pet
        await ev('document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(150);
        must(!(await ev('!!document.querySelector("#cafecard")')), 'an outside tap closes the card');
        await sleep(1700);
        await ev(`(() => { const g = document.querySelector(${JSON.stringify(gsel('biscuit'))}); g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 })); })()`); await sleep(750);
        await ev(`(() => { const g = document.querySelector(${JSON.stringify(gsel('biscuit'))}); g.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); g.click(); })()`); await sleep(300);
        must(await ev('document.querySelector("#cafecard")?.dataset.id === "biscuit" && !document.querySelector(".guest.petted")'), 'a long press opens the card and does not pet');
      }
    });
  }
  await step('r19-cafe-rename', async () => {
    await room2();
    await ev('window.__qaLife.open("mochi")'); await sleep(300);
    await ev('document.querySelector("#cafecard .ccrow .ccbtn:not(.ghost)").click()'); await sleep(200);
    must(await ev('document.activeElement === document.querySelector("#cafecard input") && document.querySelector("#cafecard input").maxLength === 12'), 'rename: the field is focused, max 12 chars');
    await ev('(() => { const i = document.querySelector("#cafecard input"); i.value = "  <b>Mo</b>  Chi  Mochi Wow "; document.querySelector("#cafecard form").requestSubmit(); })()'); await sleep(250);
    const nm = await ev('document.querySelector("#cafecard .ccname").textContent');
    must(nm.length > 0 && nm.length <= 12 && !/[<>&"']/.test(nm) && nm !== 'Mochi', 'sanitised, at most 12 chars: ' + JSON.stringify(nm));
    await shot('r19-cafe-rename');
    await sleep(1700); // commitSoon
    await boot('');
    await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(900);
    must((await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).getAttribute('aria-label')`)) === nm, 'the new name survives a reload');
    await ev('window.__qaLife.open("mochi")'); await sleep(200);
    await ev('document.querySelector("#cafecard .ccrow .ccbtn:not(.ghost)").click(); document.querySelector("#cafecard input").value = "   "; document.querySelector("#cafecard form").requestSubmit()'); await sleep(200);
    must((await ev('document.querySelector("#cafecard .ccname").textContent')) === 'Mochi', 'an empty name returns to the default');
  });
  await step('r19-cafe-favourite', async () => {
    await room2('en', `${COUNTER}, counter_tables: 1, counter_plant: 1, window_seat: 1, window_plants: 1`, 20);
    must(await ev('!!document.querySelector(".toast")'), 'the first-time toast shows');
    const tx = await ev('document.querySelector(".toast")?.textContent || ""');
    must(/Luna loves the new window seat!/.test(tx), 'toast text: ' + tx);
    const d = await ev(`(() => { const g = document.querySelector(${JSON.stringify(gsel('luna'))}); const im = document.querySelector('.d7 img[src*="decor_window_seat.webp"]'); if (!g || !im) return -1; const a = g.getBoundingClientRect(); const b = im.parentElement.getBoundingClientRect(); return Math.round(Math.hypot((a.left + a.right) / 2 - (b.left + b.right) / 2, a.bottom - b.bottom)); })()`);
    must(d >= 0 && d < 120, 'Luna sits at her window seat (distance ' + d + 'px)');
    await shot('r19-cafe-favourite');
    await sleep(2600);
    await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(500);
    must(!(await ev('!!document.querySelector(".toast")')) && (await ev('window.__qaLife.state().fav.luna')) === 1, 'the toast comes once only');
  });

  // ---- R19 juice: frozen mid-animation (freezeAt), the board feel ----
  // ---- R20 autonomous café: three activities, a furniture interaction, a two-resident moment ----
  const poseOk = `(id) => { const g = document.querySelector(${JSON.stringify('#cafe.on .guest.g7[data-id=')} + id + ']'); const r = g.getBoundingClientRect(); const st = document.querySelector('#cafe .stage').getBoundingClientRect(); return r.left >= st.left - 2 && r.right <= st.right + 2 && r.top >= 0 && r.bottom <= innerHeight && document.documentElement.scrollHeight <= innerHeight + 1; }`;
  await step('r20-cafe-activities', async () => {
    await room2('en', `${COUNTER}, counter_tables: 1`, 20); // not the whole floor: a finished floor moves the view up
    for (const [pose, at] of [['nap', null], ['eat', 'counter_pastry'], ['groom', null]]) {
      must(await ev(`window.__qaLife.act('mochi', '${pose}', ${JSON.stringify(at)})`), pose + ' is accepted'); await sleep(900);
      must((await ev('window.__qaLife.poses().mochi')) === pose, 'mochi shows ' + pose);
      must(await ev(`(${poseOk})('mochi')`), pose + ': inside the room, no page scroll');
      await shot('r20-cafe-' + pose);
    }
    // one scheduler step changes at most one resident (a pair ends with the partner's pose only)
    const before = await ev('JSON.stringify(window.__qaLife.poses())');
    await ev('window.__qaLife.step()'); await sleep(300);
    const a = JSON.parse(before), b = await ev('window.__qaLife.poses()');
    must(Object.keys(a).filter((k) => a[k] !== b[k]).length <= (Object.values(b).includes('pair') ? 2 : 1), 'one resident changes at a time (two when a pair sits down): ' + before + ' -> ' + JSON.stringify(b));
  });
  await step('r20-cafe-furniture', async () => {
    await room2('en', `${COUNTER}, counter_tables: 1`, 20);
    must(!(await ev("window.__qaLife.act('mochi', 'look', 'counter_plant')")), 'an unbuilt piece is refused');
    must(await ev("window.__qaLife.act('mochi', 'nap', 'counter_tables')"), 'a built piece is accepted'); await sleep(900);
    const d = await ev(`(() => { const g = document.querySelector(${JSON.stringify(gsel('mochi'))}); const im = document.querySelector('.d7 img[src*="decor_counter_tables.webp"]'); if (!g || !im) return -1; const a = g.getBoundingClientRect(); const b = im.parentElement.getBoundingClientRect(); return Math.round(Math.hypot((a.left + a.right) / 2 - (b.left + b.right) / 2, a.bottom - b.bottom)); })()`);
    must(d >= 0 && d < 140, 'Mochi naps at the table (distance ' + d + 'px)');
    must(await ev(`(${poseOk})('mochi')`), 'on screen, no page scroll');
    await shot('r20-cafe-furniture');
  });
  await step('r20-cafe-pair', async () => {
    await room2('en', `${COUNTER}, counter_tables: 1`, 20);
    must(await ev("window.__qaLife.pair('mochi', 'biscuit', 'counter_tables')"), 'pair hook'); await sleep(900);
    const p = await ev('window.__qaLife.poses()');
    must(p.mochi === 'pair' && p.biscuit === 'pair', 'both residents are together: ' + JSON.stringify(p));
    must(await ev(`(${poseOk})('mochi') && (${poseOk})('biscuit')`), 'both on screen, no page scroll');
    await shot('r20-cafe-pair');
  });

  await step('r19-juice-crouch', async () => {
    await put(13); await boot(); await qa('level(13)'); await sleep(900); await closeCards(); // R27: L14 is a set piece now: no first tap boards there
    const id = await qa('matchId()');
    must(id != null && (await qa(`tap(${id})`)), 'a free matching cat taps');
    await qa('freezeAt(0.05)'); // inside the 0.1 s crouch
    await shot('r19-juice-crouch');
  });
  await step('r19-juice-carrier', async () => {
    await put(13); await boot(); await qa('level(13)'); await sleep(900); await closeCards();
    must((await qa('tapColor(true)')) != null, 'a matching cat taps');
    for (let i = 0; i < 80 && !(await qa('hearts()')); i++) await qa('freezeAt(0.03)');
    must((await qa('hearts()')) > 0, 'hearts float out when the cat lands in the carrier');
    await qa('freezeAt(0.1)');
    await shot('r19-juice-carrier-sparks');
  });
  await step('r19-juice-chain-x4', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('chainDemo(4)'); await qa('freezeAt(0.1)');
    await shot('r19-juice-chain-x4');
    await qa('chainDemo(2)'); await qa('freezeAt(0.1)');
    await shot('r19-juice-chain-x2');
  });
  await step('r19-juice-blocked', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    const id = await qa('blockedId()');
    must(id != null, 'L14 has a blocked cat');
    await qa(`tap(${id})`); await qa('freezeAt(0.3)'); // the bump, the drop, the red lane
    await shot('r19-juice-blocked');
  });
  await step('r19-juice-bench', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    const [, size] = (await qa('state()')).bench;
    await qa(`benchTo(${size - 1})`); await waitFor(`window.__qa.state().bench[0] >= ${size - 1} && !window.__qa.state().busy`, 12000);
    for (let i = 0; i < 80; i++) { const c = await qa('clock()'); if ([0, 1, 2, 3, 4].some((k) => (c * 0.3 + k * 0.37) % 1 < 0.08)) break; await qa('freezeAt(0.05)'); }
    await shot('r19-juice-bench');
  });

  // ---- R20 board: signature finale, bench clarity (window.__qa.g is the live game, set by Game.load) ----
  // Campaign wins now show immediately, so check the unchanged skippable finale on a map replay of L3.
  const toFinale = async () => {
    await put(4); await boot(); await qa('act("replay", { lv: 3 })'); await sleep(900); await closeCards();
    await qa('winNow(450)'); // a human pace: the last carrier leaves with nothing else pending
    const r = await ev(`new Promise((ok) => { const g = window.__qa.g, t0 = Date.now(); const iv = setInterval(() => { if (g.finale || Date.now() - t0 > 30000) { clearInterval(iv); ok(); } }, 3); }).then(() => { const g = window.__qa.g; g.timeScale = 0; for (let i = 0; i < 900 && !g.finale; i++) { g.clock += 1 / 60; g.update(1 / 60); } g.draw();
      const w = g.pending.find((p) => p.win); return { on: !!g.finale, fin: g.vis.leaving.some((c) => c.fin), delay: w && g.finale ? w.at - g.finale.t0 : -1 }; })`);
    return r;
  };
  await step('r20-board-finale-mid', async () => {
    const r = await toFinale();
    must(r.on && r.fin, 'the finale starts on the last carrier ' + JSON.stringify(r));
    must(r.delay > 0.4 && r.delay <= 1.4, 'the win card is scheduled within 1.4 s of the finale start (' + r.delay + ')');
    await qa('freezeAt(0.45)'); // door bounce done, the carrier hops, the burst is in the air
    must(await ev('!!window.__qa.g.finale') && (await qa('state()')).screen !== 'win', 'mid-finale: the card has not arrived yet');
    await shot('r20-board-finale-mid');
  });
  await step('r20-board-finale-skip', async () => {
    const r = await toFinale();
    must(r.on, 'the finale is running before the tap');
    await qa('freezeAt(0.2)');
    await ev('window.__qa.g.timeScale = 1; window.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); // a tap anywhere
    must(await ev('!window.__qa.g.finale && !window.__qa.g.pending.some((p) => p.win)'), 'a tap ends the finale and fires the win card at once');
    await waitFor('!!document.querySelector("#modal .card.win")', 10000);
    await shot('r20-board-finale-skip');
  });
  // a bench of 4 seats and one with a Continue seat: every seat drawn is a seat in the rules state
  const benchOk = () => ev(`(() => { const g = window.__qa.g, st = g.state; const a = g.benchPos(0), z = g.benchPos(st.benchSize - 1), s = g.stuckPos(0);
    return { n: g.vis.bench.length, size: st.benchSize, extra: g.extraSeats.length, centred: Math.abs((a.x + z.x) / 2 - g.W / 2) < 1, stuckOnLast: Math.abs(s.x - (z.x + 4)) < 1 }; })()`);
  await step('r20-board-bench4', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await ev('(() => { const g = window.__qa.g, st = g.state; st.bench = st.bench.slice(0, 4); st.benchSize = 4; g.syncVis(); g.draw(); })()');
    await sleep(500);
    const b = await benchOk();
    must(b.n === 4 && b.size === 4 && b.centred && b.stuckOnLast, 'a 4-seat bench draws 4 cushions, centred, the stuck cat over seat 4: ' + JSON.stringify(b));
    await shot('r20-board-bench4');
  });
  await step('r20-board-bench-extra', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(600);
    await ev('window.__qa.g.heartsAdd()'); await sleep(300); await ev('window.__qa.g.draw()');
    await ev('(() => { const st = document.createElement("style"); st.textContent = "#modal{display:none!important}"; document.head.appendChild(st); })()'); await sleep(300); // the frame shows the seat, not the Continue / retry card
    const b = await benchOk();
    must(b.extra === 1 && b.n === b.size, 'the Continue seat is tagged and the bench still matches the rules: ' + JSON.stringify(b));
    await qa('freezeAt(3.2)'); // the gold rim has faded: only the + tag marks the extra seat
    await shot('r20-board-bench-extra');
  });
  await step('r20-board-fail-text', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(600);
    const [, size] = (await qa('state()')).bench;
    const txt = await ev('document.querySelector("#modal")?.textContent || ""');
    const m = txt.match(/(\d+)\s*seats/);
    must(!m || +m[1] === size, `the fail text names the real capacity (${m && m[1]} vs ${size})`);
    await shot('r20-board-fail-text');
  });

  // ---- R20 ui lane: the notification director (one board message at a time, docked under the board, never over the cats),
  // practice at zero lives (no life, no rewards, nothing saved), the basket note inside the win card ----
  const msgs = `(() => { const v = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05;
    return ['.ordintro', '.toast.inplay', '#talk', '#tut'].filter((s) => v(document.querySelector(s))); })()`;
  // the message sits under the board's last row (a few px of the rug's rim are shared by design) and inside the screen
  const underBoard = async (sel, w) => { const L = await qa('layout()'); const r = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { t: r.top, l: r.left, r: r.right }; })()`); return r.t >= L.cellsB - 8 && r.l >= 0 && r.r <= w + 1; };
  for (const [nm, w, h] of [['375', 375, 667], ['320', 320, 568]]) {
    await step('r20-ui-notice-' + nm, async () => {
      if (w !== 375) await size(w, h);
      try {
        await put(13); await boot(); await qa('level(13)');
        await waitFor('!!document.querySelector(".ordintro:not([hidden])")', 8000);
        await sleep(400); // the bubble pops in (0.3 s)
        must((await ev(msgs)).join() === '.ordintro' && await underBoard('.ordintro', w), 'the order bubble shows alone, under the board: ' + (await ev(msgs)));
        // a talk bubble arrives while the order bubble speaks (~2.6 s, so no screenshot yet): dropped, the lowest message
        must(!(await ev("window.__qaTalk.say('bench')")), 'a talk bubble does not join the order bubble');
        // a critical toast pre-empts it; a hint-card cue pre-empts the toast; the toast then steps aside for it again and the cue returns
        await ev("window.__qa.toast('Critical!')"); await sleep(450);
        must((await ev(msgs)).join() === '.toast.inplay' && await underBoard('.toast.inplay', w), 'a critical toast replaces the order bubble: ' + (await ev(msgs)));
        await ev("window.__qa.tutSet('Pick the green cat first')"); await sleep(450);
        must((await ev(msgs)).join() === '#tut' && await underBoard('#tut', w), 'the cue replaces the toast: ' + (await ev(msgs)));
        await ev("window.__qa.toast('Again!')"); await sleep(450);
        must((await ev(msgs)).join() === '.toast.inplay', 'the toast speaks over the cue: ' + (await ev(msgs)));
        await shot('r20-ui-notice-toast-' + nm);
        await sleep(1500);
        must((await ev(msgs)).join() === '#tut', 'the cue is back when the toast is gone: ' + (await ev(msgs)));
        await shot('r20-ui-notice-cue-' + nm);
        await qa('tutSet("")'); await sleep(200);
        for (let i = 0; i < 30 && (await ev(msgs)).length > 1; i++) await sleep(200); // a waiting flavour toast may take the freed lane, never two at once
        must((await ev(msgs)).length <= 1, 'nothing left on the board: ' + (await ev(msgs)));
      } finally { if (w !== 375) await size(375, 667); }
    });
  }
  await step('r20-ui-practice-entry', async () => {
    await put(14, { extra: `lives: { n: 0, t: ${Date.now()} }` }); await boot(); await qa('screen("nolives")'); await sleep(400);
    must(await ev('!!document.querySelector("#sheet [data-act=practice]")') && await ev('!!document.querySelector("#sheet [data-act=adlife]")'), 'zero lives: Practice, and the +1 life ad offer stays');
    must((await ev('document.getElementById("prac-n").textContent')) === '13', 'Practice starts at the latest cleared level');
    await ev('document.querySelector("#sheet [data-act=pracstep][data-d=\'1\']").click()'); await sleep(100);
    must((await ev('document.getElementById("prac-n").textContent')) === '1', 'the stepper wraps to level 1');
    await ev('document.querySelector("#sheet [data-act=pracstep][data-d=\'-1\']").click()'); await sleep(100);
    must((await ev('document.getElementById("prac-n").textContent')) === '13', 'and back to 13');
    must(await inView('#sheet [data-act=practice]') && await inView('#sheet [data-act=liferefill]'), 'every button is on screen');
    await shot('r20-ui-practice-entry');
    await put(1, { extra: `lives: { n: 0, t: ${Date.now()} }` }); await boot(); await qa('screen("nolives")'); await sleep(300);
    must(!(await ev('!!document.querySelector("#sheet [data-act=practice]")')), 'nothing cleared yet: no Practice button');
    await size(320, 568);
    try {
      await put(14, { lg: 'tr', extra: `lives: { n: 0, t: ${Date.now()} }` }); await boot(); await qa('screen("nolives")'); await sleep(400);
      must(await inView('#sheet [data-act=practice]') && await inView('#sheet [data-act=liferefill]'), 'TR 320x568: every button is on screen');
      await shot('r20-ui-practice-entry-tr-320');
    } finally { await size(375, 667); }
  });
  await step('r20-ui-practice-board', async () => {
    await put(7, { extra: `lives: { n: 0, t: ${Date.now()} }` }); await boot(); await qa('screen("nolives")'); await sleep(300);
    const s0 = await qa('snap()');
    await ev('document.querySelector("#sheet [data-act=practice]").click()'); await sleep(900); await closeCards();
    const st = await qa('state()');
    must(st.mode === 'play' && st.level === 6 && (await qa('practicing()')), 'a practice board of level 6 with no life: ' + JSON.stringify([st.mode, st.level]));
    must(/Practice 6/.test(await ev('document.querySelector(".lvl-pill").textContent')), 'the HUD says Practice');
    must(!(await ev('!!document.querySelector(".boosters")')) && !(await ev('!!document.querySelector(".ordintro")')), 'no boosters, no order bubble on a practice board');
    await shot('r20-ui-practice-board');
    await qa('slow(5)'); await qa('winNow()');
    await waitFor('window.__qa.state().screen === "win"', 30000); await waitFor('!!document.querySelector("#modal .pracwin")', 10000); await sleep(700); await qa('slow(1)');
    const w = await ev(`(() => ({ title: document.querySelector('#modal .title').textContent, btns: document.querySelectorAll('#modal button').length, extra: document.querySelectorAll('#modal .stars, #modal .reward, #modal .cafebar, #modal .rrow, #modal .sharebtn, #modal .bknote').length }))()`);
    must(w.title === 'Nice!' && w.btns === 1 && w.extra === 0, 'the practice win card is a plain Nice! and Back: ' + JSON.stringify(w));
    must((await qa('snap()')) === s0, 'practice paid and recorded nothing (coins, stars, level, chests, records, daily, café)');
    must((await qa('lives()')) === 0, 'no life used or given');
    await shot('r20-ui-practice-win');
    await ev('document.querySelector("#modal [data-act=home]").click()'); await sleep(700);
    must((await qa('state()')).mode === 'cafe' && (await qa('lives()')) === 0, 'Back goes home; the next level still needs a life');
  });
  // Next must respond as soon as the card mounts, including when gifts or a milestone are due.
  await step('fast-next', async () => {
    await put(5, { extra: 'meta: { sessions: 4, buildNudge: 1 }, bask: { g: 4, w: 1 }' }); await boot();
    await qa('level(5)'); await qa('slow(5)'); await qa('winNow()');
    await waitFor('!!document.querySelector("#modal .btn[data-act=next]")', 30000);
    must(await ev('!window.__qa.g.finale && !window.__qa.g.pending.some(p => p.win)'), 'ordinary wins have no finale timer');
    must(await uncovered('#modal .btn[data-act=next]'), 'first tap reaches Next');
    await ev('document.querySelector("#modal .btn[data-act=next]").click()');
    await qa('slow(1)');
    must(await ev('window.__qa.state().screen === "play" && window.__qa.state().level === 6'), 'one tap starts level six');
    await sleep(1300);
    must(await ev('!document.querySelector("#modal, #sheet, #cmodal, #smodal, #chestfx, .toast, .flycoin, .ordintro")'), 'no late win or bonus UI');
  });
  await step('r20-ui-toast-hud', async () => {
    await put(6, { extra: 'bask: { s: [], k: 0, g: 5, w: 1 }' }); await boot(); // L6 drops a rare basket (basket.js roll)
    await qa('level(6)'); await sleep(500); await qa('slow(5)'); await qa('winNow()');
    await winCard(); await qa('slow(1)');
    // The compact payout replaces the basket note and must still clear the HUD.
    must(await ev('!document.querySelector("#modal .bknote, #modal .iqchip, #modal .dcbtn, #chestfx")'), 'no automatic reward overlays');
    const m = await ev(`(() => { const n = document.querySelector('#modal .rrow'); if (!n) return null; const a = n.getBoundingClientRect(), c = document.querySelector('#modal .card.win').getBoundingClientRect();
      const ov = (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const hud = [...document.querySelectorAll('#hud .pill, #hud .round, #hud .lvl-pill')].filter((e) => e.getClientRects().length && ov(e.getBoundingClientRect())).length;
      return { inCard: a.top >= c.top && a.bottom <= c.bottom && a.left >= c.left && a.right <= c.right, hud }; })()`);
    must(m && m.inCard && m.hud === 0, 'the compact payout is inside the win card, clear of the HUD pills: ' + JSON.stringify(m));
    await shot('r20-ui-toast-hud');
  });

  // ---- R21 forgiving recovery: the same level lost twice in a row -> the next attempt shows a free clue (card + glow) ----
  await step('r21-clue', async () => {
    const failRetry = async () => { await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(500); };
    const retry = async () => { await ev('document.querySelector("#modal [data-act=retry]").click()'); await waitFor('window.__qa.state().screen === "play"', 8000); await sleep(1100); };
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await failRetry(); await retry();
    must(!(await qa('clue()')).shown, 'after ONE fail the retry shows no clue');
    await failRetry(); await retry();
    await waitFor('window.__qa.clue().shown', 4000);
    const c = await qa('clue()');
    must(c.hint != null, 'the clue glows the critical cat: ' + JSON.stringify(c));
    must(!(await ev('!!document.querySelector(".cluecard")')), 'no text card, only the glow (owner)');
    await shot('r21-clue');
  });

  // ---- R24 systems: guided recovery (L14-19), deferred PWA update, opt-in playtest export ----
  await step('r24-sys-recovery', async () => {
    const failRetryBtn = async () => { await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000); await sleep(500); };
    const label = () => ev('document.querySelector("#modal [data-act=retry]").textContent');
    await put(17); await boot(); await qa('level(17)'); // R27: lives start at L16 await sleep(900); await closeCards();
    await failRetryBtn();
    must((await qa('recov()')).lives === 4, 'an ordinary loss here costs a life (the zero-lives checks below mean something)');
    must(!/guided|rehberli/i.test(await label()), 'after ONE fail Retry is the plain button');
    await ev('document.querySelector("#modal [data-act=retry]").click()'); await waitFor('window.__qa.state().screen === "play"', 8000); await sleep(900);
    await failRetryBtn();
    must(/guided|rehberli/i.test(await label()), 'after TWO fails Retry reads as the free guided retry');
    await qa('zeroLives()');
    await ev('document.querySelector("#modal [data-act=retry]").click()'); await waitFor('window.__qa.state().screen === "play"', 8000);
    await waitFor('window.__qa.clue().shown', 4000);
    let r = await qa('recov()');
    must(r.guided && r.used['17'], 'the guided retry starts at ZERO lives, with the clue glow, and is marked used today: ' + JSON.stringify(r));
    await failRetryBtn();
    r = await qa('recov()');
    must(r.lives === 0 && !/guided|rehberli/i.test(await label()), 'a loss in the guided retry costs no life and the offer is spent for today: ' + JSON.stringify(r));
    await shot('r24-sys-recovery');
  });

  await step('r24-sys-update-deferred', async () => {
    await put(15); await boot(); await qa('level(15)'); await sleep(900); await closeCards();
    await qa('update(true)');
    await sleep(2300);
    must((await ev('window.__qaReloads()')) === 0, 'a new build ready mid-puzzle does NOT reload');
    await ev('document.querySelector("[data-act=home]")?.click()'); await sleep(2500);
    await waitFor('window.__qaReloads() >= 1', 6000);
    must((await ev('window.__qaReloads()')) === 1, 'the reload runs once, when the player is back on the map/café home');
  });

  await step('r24-sys-playtest-export', async () => {
    await put(14); await boot();
    await qa('ptOn(true)'); await qa('level(14)'); await sleep(900); await closeCards();
    await qa('failNow()'); await waitFor('window.__qa.state().screen === "fail"', 20000);
    const d = await qa('ptData()');
    const s = d.sessions[d.sessions.length - 1];
    const lv = s && s.levels && s.levels['14'];
    must(d.v === 1 && Array.isArray(d.sessions) && lv && lv.attempts >= 1 && lv.benchFails >= 1 && 'clues' in lv, 'export JSON has per-level attempts / benchFails / clues: ' + JSON.stringify(d).slice(0, 400));
    must('firstBuild' in s && 'dare' in s && Array.isArray(s.ev) && s.frame && s.frame.target === 20 && typeof s.frame.p95 === 'number', 'export JSON has firstBuild, dare, events and frame p95: ' + JSON.stringify(s).slice(0, 400));
    await qa('ptOn(false)');
  });

  await step('r25-boards', async () => {
    for (const n of [10, 13, 14, 16, 24]) {
      await put(n); await boot(); await qa('level(' + n + ')'); await sleep(900); await closeCards();
      await waitFor('!document.getElementById("bossintro")');
      must((await qa('state()')).screen === 'play', 'L' + n + ' opens to play');
      await shot('r25-boards-L' + n);
    }
  });

  await step('r27-boards', async () => { // the set pieces open to play and name their idea; the bosses keep their own card
    for (const n of [14, 18, 23, 26, 28, 30, 35, 38, 20, 40]) {
      await put(n); await boot(); await qa('level(' + n + ')'); await sleep(900);
      if (n % 20) {
        const idea = await ev(`(async () => { const { t } = await import('/src/i18n.js'); const { boardOf } = await import('/src/core/curated.js'); return t('curIdea_' + boardOf(${n}).meta.cur); })()`);
        await waitFor(`document.body.innerText.includes(${JSON.stringify(idea)})`, 4000);
      }
      await closeCards();
      must((await qa('state()')).screen === 'play', 'L' + n + ' opens to play');
      await shot('r27-boards-L' + n);
    }
  });

  // ---- R21/R22 retuned boards (QA_ONLY=r21-boards): L15 hard, L41 teach, L55 teach, R22 spikes/bosses ----
  await step('r21-boards', async () => {
    for (const n of [15, 41, 55, 25, 67, 75, 80, 82, 89, 98, 100]) {
      await put(n); await boot(); await qa('level(' + n + ')'); await sleep(900); await closeCards();
      must((await qa('state()')).screen === 'play', 'L' + n + ' opens to play');
      await shot('r21-boards-L' + n);
    }
  });

  // ---- R23 boss identities (QA_ONLY=r23): the signature rule on the intro card + nameplate chip, the defeat gag ----
  for (const [n, kind] of [[20, 'court'], [60, 'parade']]) {
    await step('r23-boss-intro-L' + n, async () => {
      await put(n, { extra: `boss: { last: ${n - 1}, q: [] }` }); await boot(); await qa(`level(${n})`);
      await waitFor('!!document.getElementById("bossintro")', 8000); await sleep(800);
      const r = await ev('window.__boss.rule()');
      must(r && r.k === kind, `L${n} boss rule ${kind}: ` + JSON.stringify(r));
      must(await ev(`document.querySelector("#bossintro .birule")?.textContent.includes(${JSON.stringify(r.name)})`), 'the intro card names the rule');
      must(await ev(`document.querySelector("#bossbar .bsrule")?.textContent === ${JSON.stringify(r.name)}`) && await inView('#bossbar .bsrule'), 'the nameplate rule chip is on screen');
      await shot('r23-boss-intro-L' + n);
    });
  }
  await step('r23-boss-defeat', async () => {
    await put(60, { extra: 'boss: { last: 59, q: [] }' }); await boot(); await qa('level(60)');
    await waitFor('!!document.getElementById("bossintro")', 8000); await sleep(500);
    await qa('slow(5)'); await qa('winNow()');
    await waitFor('!!document.getElementById("bossdefeat")', 20000); await qa('slow(1)'); await sleep(500);
    must(await ev('!!document.querySelector("#bossdefeat .bdprop")'), 'the chef defeat gag prop is on the card');
    await shot('r23-boss-defeat');
    await ev('document.getElementById("bossdefeat")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); // a tap skips it
    await waitFor('!document.getElementById("bossdefeat")', 3000);
    await winCard();
  });

  // ---- R23 accessories (QA_ONLY=r23-acc): the chest reveal, the Collection page (EN + TR), wearing one in the café ----
  const accRoom = async (lg, extra) => { await put(20, { lg, extra: `cafe: { stars: 2, built: { ${COUNTER} } }, ${extra}` }); await boot(); await ev('document.querySelector("#cafe .tab[data-act=cafeview]")?.click()'); await sleep(900); };
  await step('r23-acc-chest', async () => {
    await put(12, { extra: 'boss: { last: 10, q: [] }' }); await boot();
    await ev('window.__boss.give("boss", 10, 0); window.__boss.open()');
    await waitFor('!!document.getElementById("chestfx")', 4000);
    for (let k = 0; k < 6; k++) { await ev('document.getElementById("chestfx")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))'); await sleep(120); }
    await waitFor('!document.querySelector("#chestfx .cxgo").hidden', 15000); await sleep(500);
    must(await ev('!!document.querySelector("#chestfx .cxit.k-acc svg")'), 'the first boss chest shows an accessory with its art');
    must(/Party Hat/.test(await ev('document.querySelector("#chestfx .cxit.k-acc b")?.textContent || ""')), 'the first accessory is the Party Hat (guaranteed)');
    await shot('r23-acc-chest');
    await ev('document.querySelector("#chestfx .cxgo").click()'); await sleep(600);
    must((await ev('window.__qaLife.acc().acc.own.party_hat')) === 1, 'the accessory is in the save');
  });
  const colSteps = async (lg) => {
    await accRoom(lg, 'acc: { own: { party_hat: 1, bow: 1, star_clips: 1, bell_collar: 1, sunhat: 1 } }');
    await ev('document.querySelector("#cafe .tab[data-act=residents]")?.click()'); await sleep(700);
    must(await ev('!!document.querySelector("#resi .accbtn")'), 'the Residents tab has the Collection button');
    must(/5\/14/.test(await ev('document.querySelector("#resi .accbtn").textContent')), 'it shows 5/14');
    await ev('document.querySelector("#resi .accbtn").click()'); await sleep(500);
    must(await ev('!!document.querySelector("#resi .acol")') && await inView('#resi .acol .acset') && await inView('#resi .rpager'), 'the Collection page is on screen');
    must(await ev('document.querySelectorAll("#resi .agt.on").length') === 4 && !!(await ev('document.querySelector("#resi .acclaim")')), 'the Party set is complete and can be claimed');
    must(lg === 'en' ? /Collection/.test(await ev('document.querySelector("#resi .title").textContent')) : /Koleksiyon/.test(await ev('document.querySelector("#resi .title").textContent')), 'page title in ' + lg);
    must(lg === 'en' ? /Boss chests: always one/.test(await ev('document.querySelector("#resi .acsrc").textContent')) : /Patron sandıkları/.test(await ev('document.querySelector("#resi .acsrc").textContent')), 'the sources are written out in ' + lg);
    await shot('r23-acc-collection-' + lg);
    const c0 = await ev('window.__qaLife.acc().coins');
    await ev('document.querySelector("#resi .acclaim").click()'); await sleep(500);
    must((await ev('window.__qaLife.acc().coins')) === c0 + 120 && !(await ev('!!document.querySelector("#resi .acclaim")')), 'claiming pays 120 coins once');
    await ev('document.querySelector("#resi [data-act=accpage][data-p=\\"1\\"]").click()'); await sleep(400);
    must((await ev('document.querySelectorAll("#resi .agt:not(.on)").length')) >= 2, 'the Garden set shows silhouettes for what is missing');
    must(await inView('#resi .acol .acset') && (await ev('document.documentElement.scrollHeight')) <= (await ev('innerHeight')) + 1, 'no page scroll');
    await shot('r23-acc-collection-' + lg + '-garden');
    await ev('document.querySelector("#resi [data-act=accback]").click()'); await sleep(400);
    must(await ev('!!document.querySelector("#resi .rgrid") && !document.querySelector("#resi .acol")'), 'back returns to the residents');
  };
  await step('r23-acc-collection', async () => { await colSteps('en'); });
  await step('r23-acc-collection-tr', async () => { await colSteps('tr'); });
  await step('r23-acc-equip', async () => {
    await accRoom('en', 'acc: { own: { crown: 1, scarf: 1, round_glasses: 1 } }');
    await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).click()`); await sleep(300);
    await ev(`document.querySelector(${JSON.stringify(gsel('mochi'))}).click()`); await sleep(500);
    must(await ev('document.querySelectorAll("#cafecard .ccacc button").length') === 3, 'the card lists the 3 owned accessories');
    await ev('document.querySelector("#cafecard .ccacc button[data-acc=crown]").click()'); await sleep(300);
    must((await ev('window.__qaLife.state().acc.mochi')) === 'crown', 'Mochi wears the crown in the save');
    must(await ev('!!document.querySelector("#cafecard .ccpic .acc7 svg")'), 'the card picture shows it');
    await ev('document.querySelector("#cafecard .ccbtn.ghost")?.click()'); await sleep(300);
    const inBox = `(() => { const g = document.querySelector(${JSON.stringify(gsel('mochi'))}); const s = g && g.querySelector('.acc7 svg'); if (!s) return false; const a = g.getBoundingClientRect(); const b = s.getBoundingClientRect(); return b.width > 10 && b.left >= a.left - 6 && b.right <= a.right + 6 && b.top >= a.top - 60 && b.top >= 0 && b.bottom <= a.bottom; })()`;
    must(await ev(inBox), 'the crown sits on the sprite');
    await shot('r23-acc-equip-crown');
    await ev("window.__qaLife.act('mochi', 'nap', null)"); await sleep(900);
    must(await ev(inBox), 'it stays on the sprite in the nap pose');
    await shot('r23-acc-equip-nap');
    await ev("window.__qaLife.equip('luna', 'crown')"); await sleep(200);
    must(!(await ev(`!!document.querySelector(${JSON.stringify(gsel('mochi'))} + ' .acc7')`)) && (await ev('window.__qaLife.state().acc.luna')) === 'crown', 'one crown: it moves to Luna, Mochi loses it');
    await ev("window.__qaLife.equip('luna', '')"); await sleep(200);
    must(!(await ev('!!document.querySelector("#cafe .guest .acc7")')), 'taking it off clears the overlay');
  });

  // ---- R24 ui lane (sol-r24-1): the notice lane, the one-action win card, one share start ----
  const r24Notice = (nm, w, h, lg, big, lv) => step(`r24-ui-notice-${nm}-L${lv}-${lg}${big ? '-big' : ''}`, async () => {
    if (w !== 375) await size(w, h);
    try {
      await put(lv + 1, { lg, extra: `settings: { lang: '${lg}', sound: false, music: false, haptics: false, big: ${big} }` }); await boot(); await qa('level(' + lv + ')'); await sleep(900); await closeCards();
      await sleep(800);
      // every board message that can be visible now, then a toast and a cue forced in turn: none may touch the cells or the boosters
      const clear = async (what) => {
        const L = await qa('layout()');
        const bad = await ev(`(() => { const out = []; const bo = document.querySelector('.boosters')?.getBoundingClientRect();
          for (const s of ['.ordintro', '.toast.inplay', '#tut', '#talk', '.tut']) { const e = document.querySelector(s); if (!e || e.hidden || !e.getClientRects().length || +getComputedStyle(e).opacity < 0.05) continue; const r = e.getBoundingClientRect();
            if (r.top < ${L.cellsB} - 1) out.push(s + ' covers the bottom row (' + Math.round(r.top) + ' < ' + ${L.cellsB} + ')'); if (bo && !/tut/.test(s) && r.bottom > bo.top + 1) out.push(s + ' covers the boosters (' + Math.round(r.bottom) + ' > ' + Math.round(bo.top) + ')'); if (r.left < -1 || r.right > innerWidth + 1) out.push(s + ' off screen'); }
          return out.join('; '); })()`);
        must(!bad, `${what}: ${bad}`);
      };
      await clear('level notice');
      await shot(`r24-ui-notice-${nm}-L${lv}-${lg}${big ? '-big' : ''}`);
      await ev("window.__qa.toast('Notice lane check')"); await sleep(500); await clear('toast');
      await ev("window.__qa.tutSet('Pick the green cat first')"); await sleep(500); await clear('cue');
      await qa('tutSet("")');
    } finally { if (w !== 375) await size(375, 667); }
  });
  for (const [nm, w, h] of [['375', 375, 667], ['320', 320, 568]]) {
    for (const lv of [14, 41]) {
      await r24Notice(nm, w, h, 'en', false, lv);
      await r24Notice(nm, w, h, 'tr', true, lv);
    }
  }
  await step('r24-ui-notice-reset', async () => {
    await put(14); await boot(); await qa('level(14)'); await sleep(900); await closeCards();
    await ev("window.__qa.toast('A')"); await ev("window.__qa.tutSet('B')"); await sleep(200);
    await ev("window.__qa.noticeReset && window.__qa.noticeReset()"); await sleep(300);
    const n = await ev(`(() => ['.ordintro', '.toast.inplay', '#tut', '#talk'].filter((s) => { const e = document.querySelector(s); return e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05; }).join())()`);
    must(n === '', 'reset leaves zero notices: ' + n);
  });
  for (const [nm, w, h] of [['320', 320, 568], ['375', 375, 667]]) {
    for (const [lg, big] of [['en', false], ['tr', true]]) {
      await step(`r24-ui-win-${nm}-${lg}${big ? '-big' : ''}`, async () => {
        if (w !== 375) await size(w, h);
        try {
          await put(6, { lg, extra: `settings: { lang: '${lg}', sound: false, music: false, haptics: false, big: ${big} }` }); await boot(); await qa('level(6)'); await sleep(600); await qa('slow(5)'); await qa('winNow()');
          await winCard(); await qa('slow(1)'); await sleep(400);
          const c = await ev(`(() => { const k = document.querySelector('#modal .card.win'); const vis = (e) => !e.closest('.dsheet') && e.getClientRects().length > 0;
            return { fit: k.scrollHeight <= k.clientHeight + 1, ach: [...k.querySelectorAll('.ach li, .clipdet i, .moment')].filter(vis).length, rows: k.querySelectorAll('.rrow').length,
              prim: [...k.querySelectorAll('.btn')].filter((e) => vis(e) && !e.classList.contains('sharebtn')).length, build: k.querySelector('[data-act=winbuild]')?.dataset.id || '', name: k.querySelector('.cafebar.go small')?.textContent || '' }; })()`);
          must(c.fit && c.rows === 1 && c.ach <= 1 && c.prim === 1, 'one achievement, one reward row, one primary button, no scroll: ' + JSON.stringify(c));
          must(c.build && c.name, 'the first affordable build leads: Build names its item: ' + JSON.stringify(c));
          must(await inView('#modal [data-act=winbuild]'), 'Build is on screen');
          await shot(`r24-ui-win-${nm}-${lg}${big ? '-big' : ''}`);
          await ev('document.querySelector("#modal [data-act=winbuild]").click()'); await sleep(900);
          must(await ev(`!!document.querySelector('[data-act=build][data-id="${c.build}"]')`), 'Build opens the café on the item it named: ' + c.build);
        } finally { if (w !== 375) await size(375, 667); }
      });
    }
  }
  await step('r24-ui-share-sheet', async () => {
    await put(60, { extra: 'meta: { sessions: 4, shareNudge: 1, bestChain: 8 }' }); await boot(); await qa('level(25)'); await sleep(600); await closeCards();
    await qa('moment("sweep")'); await qa('slow(5)'); await qa('winNow()');
    await winCard(); await qa('slow(1)'); await sleep(500);
    const n = await ev(`[...document.querySelectorAll('#modal .card.win [data-act=share], #modal .card.win [data-act=shareclip], #modal .card.win [data-act=daresheet]')].filter((e) => !e.closest('.dsheet') && !e.hidden && e.getClientRects().length).length`);
    must(n === 1, 'one share start on the card: ' + n);
    await ev('document.querySelector("#modal .card.win [data-act=daresheet]").click()'); await sleep(300);
    must(await inView('#modal .dsheet [data-act=share]') && !!(await ev('document.querySelector("#modal .dsheet [data-act=shareclip], #modal .dsheet [data-act=sharecard]")')), 'the sheet holds the link first and the card / clip as an option');
    await shot('r24-ui-share-sheet');
  });

  await step('r25-arrival', async () => {
    await size(320,568);
    await put(4, {lg:'tr', extra:'cafe:{built:{counter_counter:1},stars:3},settings:{lang:"tr",sound:false,music:false,big:true}'});
    await boot();
    await ev('document.querySelector("#cafe .tab[data-act=cafeview]").click()');
    await sleep(500);
    await ev('document.querySelector("#cafe [data-act=build][data-id=counter_pastry]").click()');
    await waitFor('!!document.querySelector(".arrival-links")');
    await sleep(1600);
    must(await inView('.welcome-photo') && await inView('.arrival-links') && await uncovered('.arrival-links [data-act=memories]'), 'new resident leads to a story');
    await shot('r25-arrival');
    await ev('document.querySelector(".arrival-links [data-act=memories]").click()');
    must(await inView('#memories [data-act=memplay][data-id=cup]'), 'first story unlocked with Mochi');
    await size(375,667);
  });
  await step('r25-preview', async () => {
    await size(375,667);
    await put(9,{lg:'tr'}); await boot(); await qa('level(9)'); await sleep(900);
    const press = await ev(`(() => {
      const g = window.__qa.g, p = g.cellPos(10), rect = g.canvas.getBoundingClientRect();
      g.canvas.dispatchEvent(new PointerEvent('pointerdown', {pointerId:11, clientX:p.x+rect.x, clientY:p.y+rect.y}));
      return g.press?.dest;
    })()`);
    must(press?.length === 2 && press.every(d => d.kind === 'seat'), 'pair previews two seats');
    await sleep(300); await shot('r25-preview');
    await ev('window.__qa.g.canvas.dispatchEvent(new PointerEvent("pointercancel",{pointerId:11}))');
    must(await ev('!window.__qa.g.press && !window.__qa.g.state.moves && !window.__qa.g.state.benchUsed && !window.__qa.g.state.bonks'), 'kitten selects the pair and cancel leaves board unchanged');
  });
  await step('r25-rating', async () => {
    await size(320,568);
    await put(15,{ lg:'tr', extra: 'settings:{lang:"tr",sound:false,music:false,big:true},bestStars:{6:1},meta:{lossLevel:15,lossCount:2,sessions:4}' });
    await boot();
    const sel = '#cafe .hmn.done[data-lv="6"]';
    await waitFor(`!!document.querySelector('${sel}')`, 3000); // a chapter out of view mounts 0.7 s after the map
    await ev(`document.querySelector('${sel}').click()`); await sleep(600);
    must((await qa('state()')).level===6,'map replay');
    await qa('tap('+await qa('blockedId()')+')');
    await qa('slow(5)'); await qa('winNow()'); await winCard(); await qa('slow(1)');
    must(await ev('document.querySelectorAll(".rating .star.off").length===1'), 'a blocked move costs one paw');
    await ev('document.querySelector(".rating").click()'); await sleep(500);
    must(await inView('.rating-info') && await uncovered('.rating-info .btn'),'rating explanation fits');
    await shot('r25-rating');
    const data = await ev('JSON.parse(localStorage.lco_save)');
    must(data.bestStars[6] === 2 && data.level===15 && data.coins===400 && data.cafe.stars===0 && data.meta.lossCount===2, 'only replay rating improved');
    await qa('zeroLives()'); await boot();
    await ev('document.querySelector(".cafe-play").click()'); await sleep(1000);
    must((await qa('recov()')).guided && (await qa('clue()')).shown, 'recovery survives map replay and reload');
    await size(375,667);
  });
  await step('r25-start', async () => {
    await size(320,568);
    await put(2, {lg:'tr',extra:'settings:{lang:"tr",big:true,music:false,sound:false}'});
    await boot(); await sleep(500); await shot('r25-tutorial');
    await home(); await shot('r25-menu-small');
    await size(375,667);
  });
  await step('r25-memories', async () => {
    const click = sel => ev(`document.querySelector('${sel}').click()`);
    const built = 'counter_counter:1,counter_pastry:1,counter_chalkboard:1,counter_lamps:1';
    await size(375, 667);
    await put(15, { lg: 'tr', extra: `cafe:{built:{${built}}}` });
    await boot();
    await click('#cafe .tab[data-act=residents]'); await sleep(500);
    must(await uncovered('#resi .mopen') && await uncovered('#resi .accbtn'), 'story and accessory entry points clear');
    await shot('r25-residents');
    await click('#resi .mopen'); await sleep(600);
    await shot('r25-first-story');
    await click('.mtile[data-id=cookie]'); await sleep(500);
    await shot('r25-friends');
    await click('[data-act=memplay]'); await sleep(800);
    must(await inView('.mem-reset') && await inView('#goalpill'), 'replay and live goal visible');
    await shot('r25-cookie');
    await qa('slow(4)');
    for (const id of [1,0,2,3,4,5,6,7,8]) { must(await qa('tap(' + id + ')'), 'move ' + id); await sleep(180); }
    await waitFor('!!document.querySelector("#memories.reveal")', 15000);
    await sleep(900); await shot('r25-gold'); await qa('slow(1)');
    const data = await ev('JSON.parse(localStorage.lco_save)');
    must(data.cafeLife.memories.cookie === 2 && data.cafe.hearts.mochi === 1 && data.cafe.hearts.biscuit === 1, 'gold photo and both hearts recorded');
    must(data.level === 15 && data.coins === 400 && data.lives.n === 5 && !data.bestStars[2], 'campaign unaffected');
    await boot(); await click('#cafe .tab[data-act=residents]'); await click('#resi .mopen');
    must(await ev('!!document.querySelector(".mtile.printed[data-id=cookie] .seal")'), 'gold survives reload');
    await click('.mtile[data-id=moon]'); await sleep(400);
    must(await inView('[data-act=memcafe]') && !await inView('[data-act=memplay]'), 'locked story routes to the café');
    await click('[data-act=memcafe]'); await sleep(400);
    must(await inView('#cafe .cafe-play'), 'back in café');
    await size(375,667);
  });
  await step('r25-album', async () => {
    await size(320,568);
    await put(62, { lg: 'tr', extra: `settings: { lang: 'tr', big:true, sound:false, music:false }, cafe:{built:{counter_pastry:1,counter_chalkboard:1,window_plants:1,window_rug:1,cushion_shelf:1,patio_fountain:1,patio_tables:1,roof_grill:1}}` });
    await boot();
    await ev('document.querySelector("#cafe .tab[data-act=residents]").click()'); await sleep(600);
    await shot('r25-residents-small');
    await ev('document.querySelector("#resi .mopen").click()');
    for (let i=0; i<12; i++) {
      await ev('document.querySelectorAll(".mtile")['+i+'].click()'); await sleep(340);
      must(await ev('document.querySelector("#memories").scrollHeight <= innerHeight+1 && document.querySelector(".mphoto").offsetHeight > 55') && await uncovered('[data-act=memplay]'), 'story '+i+' fits');
      if ([2,8,11].includes(i)) await shot('r25-page-'+i);
    }
    await size(375,667);
  });
  // ---- R26 polish (wave 2) ----
  await step('r26-map-boss-cat', async () => {
    // on a castle the map cat stands beside it inside the road band, never under the basket rail or the right rail
    for (const [w, h] of [[375, 667], [390, 844]]) {
      await size(w, h);
      for (const lv of [20, 40, 120, 140, 200]) {
        await put(lv, { extra: `boss: { last: ${lv - 1}, q: [] }, bask: { s: [{ r: 'rare', end: 0 }, { r: 'common', end: 0 }, { r: 'epic', end: 0 }], k: 0, g: 5, w: 1 }` }); await boot(); await home(); await sleep(400);
        const r = await ev(`(() => { const b = (s) => document.querySelector(s)?.getBoundingClientRect(); const c = b('#cafe .hmcat'), k = b('#cafe .bkrail'), rr = b('#cafe .rrail .rr');
          return { c: c && [c.left, c.right], k: k && k.right, rr: rr && rr.left }; })()`);
        must(r.c && r.k && r.rr && r.c[0] >= r.k && r.c[1] <= r.rr, `L${lv} at ${w}: the castle cat clear of the rails ` + JSON.stringify(r));
      }
      await shot('r26-map-boss-cat-' + w);
    }
    // the level-up hop starts on the level just cleared: the side step waits until the hop is over
    const m = await ev(`(() => { const c = document.querySelector('#cafe .hmcat'), n = document.querySelector('#cafe .hmn.cur'); c.style.transition = 'none';
      n.classList.add('wait'); const during = getComputedStyle(c).marginLeft; n.classList.remove('wait'); return { during, after: getComputedStyle(c).marginLeft }; })()`);
    must(m.during === '0px' && Math.abs(parseFloat(m.after)) === 58, 'no side offset while the hop runs: ' + JSON.stringify(m));
    await size(375, 667);
  });
  await step('r27-map', async () => {
    // the painted road: at rest no sign, node, chest bubble or cat touches another one, a side button or the goals strip;
    // only the chapters near the view are in the DOM; every level of the road can be scrolled to
    for (const [w, h] of [[375, 667], [390, 844]]) for (const lg of ['en', 'tr']) {
      await size(w, h);
      for (const [lv, q] of [...[9, 11, 23, 40, 60, 71, 87, 120, 260].map((n) => [n, 0]), ...(lg === 'tr' ? [16, 31, 61, 86] : []).map((n) => [n, 1])]) { // q: a chest waits to be opened
        await put(lv, { lg, extra: `boss: { last: ${lv - 1}, q: ${q ? `[{ t: 'wood', n: ${lv - 1}, i: 0 }]` : '[]'} }` }); await boot(); await home(); await sleep(300);
        const r = await ev(`(() => { const all = (s) => [...document.querySelectorAll('#cafe ' + s)].filter((e) => e.getClientRects().length); const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left + 1, r: r.right - 1, t: r.top + 1, b: r.bottom - 1 }; };
          const ov = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b; const vis = R(document.querySelector('#cafe .hmscroll')); const seen = (e) => { const r = R(e); return r.b > 60 && r.t < vis.b; };
          const strip = Math.min(vis.b, ...all('.goals').map((e) => R(e).t)); /* a sign wholly behind the goals strip is not on show (restTop) */ const signs = all('.hmsign').filter((e) => seen(e) && R(e).t < strip), nodes = all('.hmn').filter(seen), pill = all('.bmpill'), cur = all('.hmn.cur'), cat = all('.hmcat'); const ui = [...all('.rrail .rr'), ...all('.bkslot'), ...all('.sptag'), ...all('.goals')];
          const bad = []; const chk = (n, A, B) => A.forEach((a) => B.forEach((b) => { if (a !== b && ov(R(a), R(b))) bad.push(n + ' ' + (b.dataset.lv || b.className) + JSON.stringify([R(a), R(b)].map((r) => [r.l, r.r, r.t, r.b].map(Math.round)))); }));
          chk('sign/node', signs, nodes); chk('sign/pill', signs, pill); chk('sign/ui', signs, ui); chk('pill/node', pill, nodes); chk('pill/ui', pill, ui); chk('cur/ui', cur, ui); chk('cur/node', cur, nodes); chk('cat/ui', cat, ui);
          return { bad, chapters: all('.hmch').length, plates: all('.hmplate').length }; })()`);
        must(!r.bad.length, `L${lv} ${w} ${lg}: ` + r.bad.join(', '));
        must(r.chapters >= 1 && r.chapters <= 4 && r.plates === r.chapters, `L${lv}: only nearby chapters mounted ` + JSON.stringify(r));
        if (q) must(await ev(`(() => { const e = document.querySelector('#cafe .bmopen'), r = e?.getBoundingClientRect(); return !!r && [.15, .5, .85].every((f) => e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f))); })()`), `L${lv} ${w}: the Tap to open button is free`);
        if (lg === 'tr') await shot(`r27-map-${lv}-${w}${q ? '-chest' : ''}`);
      }
    }
    await size(375, 667);
    const far = await ev(`(async () => { const sc = document.querySelector('#cafe .hmscroll'); sc.scrollTop = sc.scrollHeight; await new Promise((r) => setTimeout(r, 300)); return { one: !!document.querySelector('.hmn.done[data-lv="1"]'), cur: !!document.querySelector('.hmn.cur'), n: document.querySelectorAll('.hmch').length }; })()`);
    must(far.one && !far.cur && far.n <= 3, 'the road scrolls back to level 1 and drops the far chapters ' + JSON.stringify(far));
    await qa('screen("settings")'); await sleep(500);
    must(await ev(`[...document.querySelectorAll('.hmlife i')].every((e) => getComputedStyle(e).animationPlayState === 'paused')`), 'the small life on the map rests under a card');
  });
  await step('r26-map-empty-beds', async () => {
    // owner (f54fbc4): with no basket at all the three empty beds still show on the map
    await put(37, { extra: `boss: { last: 36, q: [] }, bask: { s: [], k: 0, g: 5, w: 1 }` }); await boot(); await home();
    must((await ev('[...document.querySelectorAll("#cafe .bkrail .bkslot.empty")].filter((e) => e.getBoundingClientRect().height).length')) === 3, 'three empty beds on the map with no basket');
    await shot('r26-map-empty-beds');
  });
  await step('r26-settings-install', async () => {
    // the browser offers "Install app" (Android Chrome): the Settings card still fits 375x667 (shot() asserts no scroll)
    await put(30); await boot();
    await ev(`window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => {} }))`);
    await qa('home()'); await sleep(500); await qa('screen("settings")'); await sleep(600);
    must(await ev('!!document.querySelector("#modal .card.settings [data-act=install]")'), 'the Install row shows');
    must(await inView('#modal .card.settings [data-act=close]'), 'Close fits on screen');
    await shot('r26-settings-install');
  });
  await step('r26-daily-dare-paint', async () => {
    // a daily dare carries its day: the friend gets the same paint puddles the sender played. R27: from L40 the Daily is
    // painted every day (econ.dailyPaint), and the typed code / QR core carries the day too (dare.js shortCode). Some
    // boards take no puddle (paint.js addPaint), so the step plays the first band from L40 whose board today does
    const E = await import('../src/game/econ.js'); const { boardOf, BOARD_REV } = await import('../src/core/curated.js'); const { addPaint } = await import('../src/core/paint.js');
    const today = E.dayOf(Date.now());
    const lv = [40, 45, 50, 55, 60, 65, 70, 75, 80].find((l) => addPaint(boardOf(E.dailyPick(today, l, (n) => boardOf(n, BOARD_REV)), BOARD_REV), 2, 'daily', today) > 0);
    await put(lv); await boot();
    await qa('daily()'); await sleep(1200);
    const mine = JSON.stringify(await qa('paint()'));
    const code = await ev(`(async () => { const d = await import('/src/kit/dare.js'); const { dayOf } = await import('/src/game/econ.js'); const { linkRev } = await import('/src/core/curated.js');
      const n = window.__qa.state().level; return d.shortCode({ n, b: 5, k: 'd', m: 'seats', g: 5, i: 'qa26dy', rev: linkRev(n), dy: dayOf(Date.now()) }); })()`);
    await boot('?c=' + code); await qa('act("dareplay")'); await sleep(1200);
    const theirs = JSON.stringify(await qa('paint()'));
    must(mine.includes('cell') && theirs === mine, 'the dare board has the daily puddles: ' + mine + ' vs ' + theirs);
  });
  // ---- R27: one next build. Follow only the big home card from L1 to L100 (the real hub, every level won): on every view
  // (Cat Street, map, room, house) it is cafe.nextStep(); then the win card offers the same build, or none while saving ----
  await step('r27-one-build', async () => {
    await put(4); await boot();
    const r = await ev(`(async () => {
      const [cafe, street, { save }, { boardOf }, { kindStars }] = await Promise.all(['/src/game/cafe.js', '/src/game/street.js', '/src/kit/save.js', '/src/core/curated.js', '/src/core/rules.js'].map((p) => import(p)));
      const q = (s) => document.querySelector(s), bad = [], at = [];
      const card = () => { const c = q('#cafe .nbcard .trow'); return c.dataset.id || (c.dataset.view === 'street' ? 'street' : c.className); };
      const want = () => { const s = cafe.nextStep(); return s.street ? 'street' : s.task.id; };
      const see = (n, v) => { if (card() !== want()) bad.push('L' + n + ' ' + v + ': card ' + card() + ', next step ' + want()); };
      save.data.level = 1;
      for (let n = 1; n <= 100; n++) {
        save.data.level = n + 1;
        save.data.cafe.stars += kindStars(boardOf(n).meta.kind);
        if (n < 3) continue;
        for (let k = 0; k < 12; k++) {
          window.__qa.home(); see(n, 'home');
          if (!cafe.partyOpen()) { // the finished house: its rooms offer their renovation instead
            q('#cafe .hmtab').click(); see(n, 'map');
            q('#cafe .tab[data-act=cafeview]').click(); see(n, 'room');
            q('#cafe .fl.hs').click(); see(n, 'house');
            window.__qa.home();
          }
          if (!q('#cafe .nbcard .trow').classList.contains('ok')) break;
          const w = want(), s0 = save.data.cafe.street;
          q('#cafe .nbcard .trow').click();
          if (w === 'street' ? save.data.cafe.street !== s0 + 1 : !cafe.isBuilt(w)) { bad.push('L' + n + ': the tap did not build ' + w); break; }
          const res = cafe.RESIDENTS.find((x) => x.task.id === w);
          if (res) { at.push(res.id + ' ' + n); if (!q('#cafe.vroom')) bad.push('L' + n + ': ' + res.id + ' arrives out of sight'); }
          if (w === 'street' && street.atPiece(save.data) === 0) at.push(street.house(street.housesDone(save.data) - 1).id + ' ' + n);
        }
      }
      return { bad, at: at.join(', ') };
    })()`);
    must(!r.bad.length, `the home card is the next step on every view (${r.bad.length} misses): ${r.bad.slice(0, 5).join(' | ')}`);
    must(r.at === 'mochi 3, biscuit 5, luna 10, bakery 16, pudding 20, library 27, noodle 36, florist 42, tea 57, pepper 70, toy 78, clover 84, captain 98', 'residents and shops as in check-econ: ' + r.at);
    console.log('  one build L1-100: ' + r.at);
    const FOUR = 'counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1';
    const WINDOW = 'counter_counter: 1, counter_pastry: 1, counter_lamps: 1, counter_chalkboard: 1, counter_tables: 1, counter_plant: 1, window_seat: 1';
    // [level, stars, built, street, the win card's Build, shot]: saving for a 2-star café piece never offers the 1-star street
    for (const [lv, stars, built, st, id, name] of [[17, 0, WINDOW + ', window_plants: 1, window_bookshelf: 1', 8, null, 'saving'], [6, 1, FOUR, 0, 'counter_tables', 'cafe'], [12, 0, WINDOW + ', window_plants: 1', 2, 'street', 'street']]) {
      await put(lv, { extra: `cafe: { stars: ${stars}, built: { ${built} }, street: ${st} }` }); await boot(); await qa(`level(${lv})`); await sleep(700); await closeCards();
      await qa('slow(5)'); await qa('winNow()'); await winCard(); await qa('slow(1)');
      const got = await ev('document.querySelector("#modal [data-act=winbuild]")?.dataset.id ?? null');
      must(got === id, `win card at L${lv} (${name}): Build ${got}, want ${id}`);
      await shot('r27-one-build-win-' + name);
    }
    // the café's turn on Cat Street, short of stars and ready; then Memories leads back to the café room, not the street
    for (const [lg, stars] of [['tr', 1], ['en', 3]]) {
      await put(18, { lg, extra: `cafe: { stars: ${stars}, built: { ${WINDOW}, window_plants: 1, window_bookshelf: 1 }, street: 8 }` }); await boot(); await home(); await sleep(500);
      must(await ev('document.querySelector("#cafe.vstreet .nbcard .trow")?.dataset.id === "window_cattree"'), 'Cat Street shows the café task on the café\'s turn');
      await shot('r27-one-build-street-' + lg);
    }
    await qa('act("memcafe", { id: "window_rug" })'); await sleep(500);
    must(await ev('!!document.querySelector("#cafe.vroom")'), 'Memories: back to the café opens the café room');
  });
  // ---- R27: automatic seats. The streak bonus waits on an authored board, a free seat keeps the paid cushion in stock ----
  await step('r27-seats', async () => {
    const LUNA = 'cafe: { stars: 0, built: { counter_counter: 1, counter_pastry: 1, window_plants: 1 } }';
    const start = async (lv, extra) => { await put(lv, { extra }); await boot(); await qa(`level(${lv})`); await sleep(500); return ev('(() => { const d = JSON.parse(localStorage.lco_save); return [window.__qa.g.state.benchSize, d.purr.pend, d.boosters.hint, d.shop.cush || 0].join() })()'); }; // seats, bonus waiting, Hints, cushions
    for (const [lv, extra, want, what] of [
      [4, 'purr: { n: 3, pend: 1 }', '5,1,3,0', 'L4 leaves the streak bonus waiting'],
      [14, 'purr: { n: 3, pend: 1 }, shop: { cush: 1 }', '5,1,3,1', 'a set piece takes neither the bonus nor the cushion'],
      [13, LUNA + ', shop: { cush: 1 }', '5,0,3,1', 'hand-built L13 keeps its five seats'],
      [8, 'purr: { n: 3, pend: 1 }', '6,0,4,0', 'the next ordinary level pays seat and Hint'],
      [15, LUNA + ', shop: { cush: 1 }', '6,0,3,1', 'Luna\'s free seat keeps the cushion in stock'],
      [15, LUNA + ', purr: { n: 3, pend: 1 }, shop: { cush: 1 }', '6,0,5,1', 'streak seat: Luna pays a Hint instead, the cushion stays'],
      [17, 'shop: { cush: 1 }', '6,0,3,0', 'the cushion alone is used'],
    ]) { const got = await start(lv, extra); must(got === want, `${what}: got ${got}, want ${want}`); }
  });
  await step('r26-street', async () => {
    // Cat Street 50 pieces in (6 shops with keepers): the panorama, a shop's puzzle chapter, then its board
    const counter = JSON.stringify(Object.fromEntries(JSON.parse(readFileSync(join(ROOT, 'data/cafe.json'), 'utf8')).areas[0].tasks.map((x) => [x.id, 1])));
    await put(60, { extra: `cafe: { stars: 3, built: ${counter}, street: 50 }, cafeLife: { puzzles: { thaw1: 1, thaw2: 1, thaw3: 1 } }` }); await boot();
    await home(); await closeCards(); await sleep(900);
    must(await ev('!!document.querySelector("#cafe.vstreet .street") && !document.querySelector("#cafe.hm-on")'), 'R27: with the Counter built, home is Cat Street');
    must(await ev('document.querySelectorAll("#cafe .street .ov-prize").length') === 1, 'R27: the finished Bakery chapter leaves its display on the shop, no other shop has one');
    must(await ev('document.querySelectorAll("#cafe .street .sh.own").length') === 6, 'six shops stand on the street');
    must(await ev('!!document.querySelector("#cafe .street .pztag")'), 'a shop carries its Puzzles tag');
    await shot('r26-street');
    await qa('act("puzzles", { id: "thaw1" })'); await sleep(700);
    must(await inView('[data-act=pzplay][data-id=thaw1]'), 'Solve it fits on screen');
    await shot('r26-street-puzzles');
    // R27: nine keeper chips + the chosen chapter's three boards; a chip opens its chapter
    must(await ev('document.querySelectorAll("#puzzles .pzchip").length === 9 && document.querySelectorAll("#puzzles .pzboards .mtile").length === 3'), 'the picker is 9 keepers + 3 boards');
    must(await inView('#puzzles .pzchip[data-shop=yarn]') && await inView('#puzzles .pzboards .mtile:last-child'), 'the picker fits on screen');
    await ev('document.querySelector("#puzzles .pzchip[data-shop=yarn]").click()'); await sleep(500);
    must(await ev('!!document.querySelector("#puzzles .pzboards [data-id=knit1][aria-pressed=true]")'), 'the yarn chip opens the yarn chapter');
    await qa('act("puzzles", { id: "thaw1" })'); await sleep(500);
    await qa('act("pzplay", { id: "thaw1" })'); await waitFor('window.__qa.state().screen === "play"', 20000); await sleep(900);
    // R27: the gold target is a live HUD pill, as on a Memory (thaw1 gold: 2 seats)
    must(await ev('(() => { const g = document.getElementById("goalpill"); return !!g && !g.hidden && /0\\/2/.test(g.textContent); })()'), 'the puzzle HUD shows the gold pill 0/2');
    await shot('r26-street-puzzle-board');
    // R27: the chapter's last first solve says the prize is now on the shop
    await qa('save({ cafeLife: { puzzles: { page1: 1, page2: 1 } } })'); await qa('act("pzplay", { id: "page3" })');
    await waitFor('window.__qa.state().screen === "play"', 20000); await sleep(900);
    for (let i = 0; i < 60 && !(await ev('!!document.querySelector("#puzzles.reveal")')); i++) { await qa('solveStep()'); await sleep(400); }
    must(await ev('/(rosette|rozet)/.test(document.querySelector("#puzzles .mcaption")?.textContent || "")'), 'R27: finishing a chapter announces its prize');
    must(await inView('#puzzles .pzboards .mtile:last-child'), 'the two-line caption leaves the picker on screen');
    await shot('r26-street-prize');
  });
  // ---- R29: Giant Cat levels and the cats that live on Cat Street ----
  await step('r29-giant', async () => {
    const orders = `orders: { last: 224, shops: { bakery: { cats: 90, named: 2, sets: 0, cur: [[3, 2, 0], [7, 11, 1]], done: [] }, library: { cats: 40, named: 1, sets: 0, cur: [[13, 32, 4]], done: [] } } }`;
    const built = ['counter', 'pastry', 'lamps', 'chalkboard', 'tables', 'plant'].map((x) => `counter_${x}: 1`).join(', ');
    for (const [w, h, lg] of [[375, 667, 'tr'], [390, 844, 'en']]) {
      await size(w, h); await put(225, { lg, extra: `cafe: { stars: 0, built: { ${built} }, street: 18 }, ${orders}` }); await boot(); await home(); await sleep(500);
      must(await ev('document.querySelectorAll(".street .townie").length === 3'), 'the freed cats live on the street');
      await ev('document.querySelector(".street .townie").click()'); await sleep(500);
      must(await ev('!!document.querySelector(".townie.talk .gbub b")'), 'a townie answers a tap');
      must(await ev('(() => { const r = document.querySelector(".gispot:has(.zz)")?.getBoundingClientRect(); return !!r && r.right > 80 && r.left < innerWidth - 80; })()'), 'the giant sleeps where the street opens');
      await shot('r29-street-' + w); await ev('document.querySelector(".gispot").click()'); await sleep(500);
      must(await inView('#sheet [data-act=giplay]') && await inView('#sheet .gichip:last-child'), 'the giant card fits ' + w);
      await shot('r29-card-' + w);
      for (const id of ['scarf', 'equator']) { await qa(`act('giplay', { id: '${id}' })`); await sleep(1500); must(await ev('!document.querySelector("#cmodal") && window.__qa.g.cell >= 30'), id + ': no gate card, cells stay tappable'); await shot(`r29-${id}-${w}`); }
      await qa(`act('home')`); await sleep(400);
    }
    // the tail comes in with the carriers, the giant leaves last, the clear pays once and lands on its card
    await qa(`act('giplay', { id: 'dumpling' })`); await sleep(900); await qa('slow(6)');
    must(await ev('(() => { const g = window.__qa.g, h = g.board.cats.at(-1); return g.asleep(h) && g.hitCat(...g.center(...h.tail[0])) === h.id; })()'), 'asleep, and its tail is the giant to a finger');
    for (let k = 0; k < 9; k++) { await qa('solveStep()'); await sleep(260); }
    await waitFor('window.__qa.g.tailIn() === window.__qa.g.big.tail.length', 6000); must(await ev('!window.__qa.g.asleep(window.__qa.g.big)'), 'the whole tail in: awake');
    await qa('solveStep()'); await waitFor('!!document.querySelector("#sheet .gihero")', 9000);
    const d = await ev('(() => { const d = JSON.parse(localStorage.lco_save); return [d.cafeLife.giants.dumpling, d.coins, d.cafe.stars, d.level]; })()');
    must(d[0] === 1 && d[1] === 550 && d[2] === 2 && d[3] === 225, 'paid once, the campaign level stays: ' + d);
    // a full bench: the ordinary retry card, no life lost
    await qa(`act('giplay', { id: 'river' })`); await sleep(900); await qa('slow(6)'); await qa('failNow()').catch(() => {}); await sleep(900); await shot('r29-fail');
    await qa('slow(1)'); await size(375, 667);
  });
  // ---- R28: the weekly mystery. The day's Daily clear reveals a clue on the win card; the case opens from the Daily sheet,
  // fits a 375x667 phone in both languages with 5 clues, and a right accusation pays and shows the ending ----
  await step('r28-mystery', async () => {
    const { CASES } = await import('../data/mystery.js'); const { dayOf, weekOf } = await import('../src/game/econ.js');
    const w = weekOf(dayOf(Date.now())); const c = CASES[w % CASES.length];
    const click = async (sel) => { await ev(`document.querySelector(${JSON.stringify(sel)}).click()`); await sleep(500); };
    await put(20, { lg: 'tr' }); await boot(); await qa('daily()'); await sleep(900); await qa('slow(5)'); await qa('winNow()'); await winCard();
    must(await ev('!!document.querySelector("#modal .myswin")') && await inView('#modal .myswin') && await inView('#modal [data-act=next]'), 'the Daily win card shows the clue line and keeps Next');
    await shot('r28-mystery-win');
    for (const lg of ['tr', 'en']) {
      await put(20, { lg, extra: `mystery: { w: ${w}, d: 0, n: 5 }` }); await boot();
      await qa('act("dailysheet")'); await sleep(500); await shot('r28-mystery-daily-' + lg);
      must(await inView('#sheet .mys-card'), 'the Daily sheet carries the case card ' + lg);
      await click('#sheet .mys-card'); await shot('r28-mystery-case-' + lg);
      must(await inView('#sheet .mys-go') && await inView('#sheet .mys-booklink'), 'the whole case fits ' + lg);
      await click('#sheet .mys-go'); await click(`#sheet [data-who=${c.culprit}]`); await sleep(900); await shot('r28-mystery-end-' + lg);
      must(await ev('JSON.parse(localStorage.lco_save).mystery.done === 5') && await inView('#sheet .mys-end'), 'the right accusation shows the ending ' + lg);
    }
  });
  const secs = ((Date.now() - T0) / 1000).toFixed(1);
  console.log(`\nqa-fast: ${secs}s, ${fails.length} failure(s), ${errs.length} console error(s)`);
  for (const f of fails) console.log('  FAIL ' + f);
  for (const e of errs.slice(0, 12)) console.log('  ERR ' + e.split('\n')[0].slice(0, 240));
  bye(fails.length || errs.length ? 1 : 0);
} catch (e) {
  console.log('qa-fast crashed: ' + (e.stack || e.message));
  for (const e2 of errs.slice(0, 8)) console.log('  ERR ' + e2.split('\n')[0].slice(0, 240));
  bye(1);
}
