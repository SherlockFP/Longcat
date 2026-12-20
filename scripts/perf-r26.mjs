// R26 perf probe (playwright, Linux/any OS). Two modes against a server you start yourself:
//   node scripts/perf-r26.mjs load http://localhost:5202   (a production build: npx vite build && npx vite preview)
//     cold load on a fresh profile, Lighthouse "slow 4G" (150 ms RTT, 1.6 Mbps) + CPU x4: FCP, time until the level-1
//     board takes taps, bytes and requests until then, plus what the service worker precaches afterwards
//   node scripts/perf-r26.mjs run http://localhost:5202    (vite dev: needs window.__qa)
//     iPhone 13 (390 wide) @ DPR 3, CPU x4: per scene 4 s of main-thread busy time (CDP TaskDuration), style/layout
//     counts and board frames actually drawn (window.__perf)
// env RUNS (load mode, default 3). Prints JSON.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright'); // a global install (NODE_PATH), not a dependency

const [mode = 'load', origin = 'http://localhost:5202'] = process.argv.slice(2);
const RUNS = +(process.env.RUNS || 3);
const phone = { ...devices['iPhone 13'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const browser = await chromium.launch();

async function load() {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const ctx = await browser.newContext(phone);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0, reqs = 0;
    const kinds = {};
    const types = new Map();
    cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
    cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; reqs++; const k = types.get(e.requestId) || 'other'; kinds[k] = (kinds[k] || 0) + e.encodedDataLength; });
    await page.goto(origin + '/', { waitUntil: 'commit' });
    await page.waitForFunction(() => !document.getElementById('loading') && document.querySelector('#hud.on'), null, { timeout: 180000, polling: 50 });
    const t = await page.evaluate(() => ({ ready: performance.now(), fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0 }));
    runs.push({ fcp: Math.round(t.fcp), ready: Math.round(t.ready), kb: Math.round(bytes / 1024), reqs, kbByType: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, Math.round(v / 1024)])) });
    await ctx.close();
  }
  // what the service worker downloads in the background on the first visit
  let precache = null;
  try {
    const sw = await (await fetch(origin + '/sw.js')).text();
    const urls = JSON.parse(sw.match(/URLS = (\[.*?\]);/)[1]).filter((u) => u !== './');
    let sum = 0;
    for (const u of urls) sum += (await (await fetch(origin + '/' + u)).arrayBuffer()).byteLength;
    precache = { files: urls.length, kb: Math.round(sum / 1024) };
  } catch { /* dev server: no sw.js */ }
  return { runs, median: { fcp: med(runs.map((r) => r.fcp)), ready: med(runs.map((r) => r.ready)), kb: med(runs.map((r) => r.kb)), reqs: med(runs.map((r) => r.reqs)) }, precache };
}

async function run() {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(origin + '/');
  await page.waitForFunction(() => window.__qa);
  const cafe = JSON.parse(readFileSync(new URL('../data/cafe.json', import.meta.url), 'utf8'));
  const built = Object.fromEntries(cafe.areas.flatMap((a) => a.tasks.map((t) => [t.id, 1])));
  await page.evaluate((built) => { window.__qa.drop(); const s = JSON.parse(localStorage.lco_save); s.level = 120; s.cafe.built = built; s.cafe.street = 13; s.cafe.stars = 20; localStorage.lco_save = JSON.stringify(s); }, built);
  await page.reload();
  await page.waitForFunction(() => window.__qa && !document.getElementById('loading'));
  await sleep(1500);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const scenes = {
    hub: () => page.evaluate(() => window.__qa.home()),
    shop: () => page.evaluate(() => window.__qa.screen('shop')),
    residents: () => page.evaluate(() => window.__qa.screen('residents')),
    L1: () => page.evaluate(() => window.__qa.level(1)),
    L60: () => page.evaluate(() => window.__qa.level(60)),
  };
  const out = {};
  for (const [k, go] of Object.entries(scenes)) {
    await go();
    await sleep(2500);
    await page.evaluate(() => document.querySelectorAll('#smodal, #cmodal').forEach((e) => e.remove()));
    const a = await metrics();
    const fa = await page.evaluate(() => window.__perf?.drawn || 0); // no rAF probe: a probe loop itself forces a main frame per vsync
    const W = 4000;
    await sleep(W);
    const b = await metrics();
    const fb = await page.evaluate(() => window.__perf?.drawn || 0);
    const d = (n) => b[n] - a[n];
    out[k] = {
      busyPct: Math.round((d('TaskDuration') / (W / 1000)) * 100),
      scriptMsPerS: +(d('ScriptDuration') * 1000 / (W / 1000)).toFixed(1),
      styleMsPerS: +(d('RecalcStyleDuration') * 1000 / (W / 1000)).toFixed(1),
      layoutMsPerS: +(d('LayoutDuration') * 1000 / (W / 1000)).toFixed(1),
      stylePerS: +(d('RecalcStyleCount') / (W / 1000)).toFixed(1),
      layoutPerS: +(d('LayoutCount') / (W / 1000)).toFixed(1),
      boardFps: +((fb - fa) / (W / 1000)).toFixed(1),
      heapMB: +(b.JSHeapUsedSize / 1048576).toFixed(1),
    };
  }
  out.errors = errs.slice(0, 5);
  await ctx.close();
  return out;
}

console.log(JSON.stringify(mode === 'run' ? await run() : await load(), null, 1));
await browser.close();
