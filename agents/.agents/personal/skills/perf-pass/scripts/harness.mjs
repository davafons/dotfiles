// Load-performance harness for a Rails/Hotwire app. One sample = one fresh browser context (cold
// cache) on an emulated iPhone 13 with 4x CPU slowdown and a 4G-like network (or a laptop window,
// see DESKTOP): load PERF_PATH, mark when PERF_READY and PERF_MARK appear, Turbo-visit PERF_VISIT
// until PERF_VISIT_READY shows, then scroll PERF_SCROLLER and time its frames.
// Run it from the app's root: Playwright resolves from that package.json.
//
// Environment (selectors are CSS):
//   PERF_PATH          page to load cold (default "/")
//   PERF_READY         the first server-rendered content that matters (default "body")
//   PERF_MARK          a late element to time from inside the page, e.g. the first map pin (optional;
//                      the "pins" column). Marked by a MutationObserver: Playwright's own polling
//                      backs off to 500 ms and can't run while a canvas renders.
//   PERF_VISIT         path to Turbo-visit after the load (optional; skips the visit columns)
//   PERF_VISIT_READY   what shows when that visit has rendered (default "h1")
//   PERF_SCROLLER      scrollers to try in order, comma-separated (default: the document)
// sagyocafe's values: PERF_READY='#map-sheet [id^=place_]'
//   PERF_MARK='[data-slot="map-pin-root"], [data-slot="map-cluster-root"]'
//   PERF_VISIT=/places/<slug> PERF_VISIT_READY='#map-sheet h1'
//   PERF_SCROLLER='[data-slot=snap-sheet-body],#map-sheet'
// HARNESS_PROFILE=desktop measures a laptop window instead (see DESKTOP).
// Usage: node harness.mjs <base-url> <runs> <out.json> [--trace dir]
// Prints a per-run line and a median/range summary. Counts failed requests and page errors.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium, devices } = require("playwright");

const [base, runsArg, out] = process.argv.slice(2);
const traceDir = process.argv.includes("--trace") ? process.argv[process.argv.indexOf("--trace") + 1] : null;
const runs = Number(runsArg || 5);
// HARNESS_PROFILE=desktop: a 1440x900 laptop window, 2x CPU slowdown, 40 Mbit/s and 20 ms.
const DESKTOP = process.env.HARNESS_PROFILE === "desktop";
const CPU = DESKTOP ? 2 : 4;
const NET = DESKTOP
  ? { offline: false, latency: 20, downloadThroughput: (40 * 1024 * 1024) / 8, uploadThroughput: (10 * 1024 * 1024) / 8 }
  : { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 };
const DEVICE = DESKTOP ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false } : devices["iPhone 13"];
const PATH = process.env.PERF_PATH || "/";
const READY = process.env.PERF_READY || "body";
const MARK = process.env.PERF_MARK || "";
const VISIT = process.env.PERF_VISIT || "";
const VISIT_READY = process.env.PERF_VISIT_READY || "h1";
const SCROLLERS = (process.env.PERF_SCROLLER || "").split(",").filter(Boolean);

const observe = () => {
  window.__perf = { lcp: 0, longTasks: [], cls: 0, firstPin: null };
  // The first pin or cluster, marked from inside the page: Playwright's own polling backs off to
  // 500 ms and can't run while MapLibre renders, so it would time the map's load instead.
  const pinSelector = window.__perfMark;
  if (pinSelector) new MutationObserver((_, observer) => {
    if (window.__perf.firstPin === null && document.querySelector(pinSelector)) { window.__perf.firstPin = performance.now(); observer.disconnect(); }
  }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longTasks.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
};

const tbt = (tasks, from, to) => tasks.filter(([s]) => s >= from && s <= to).reduce((sum, [, d]) => sum + Math.max(0, d - 50), 0);

async function newPage(browser) {
  const context = await browser.newContext({ ...DEVICE });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", NET);
  await page.addInitScript((mark) => { window.__perfMark = mark; }, MARK);
  await page.addInitScript(observe);
  const stats = { errors: [], failed: [], bad: [], bytes: {}, requests: 0 };
  page.on("pageerror", (e) => stats.errors.push(e.message));
  page.on("requestfailed", (r) => stats.failed.push(`${r.failure()?.errorText} ${r.url()}`));
  page.on("response", async (r) => {
    stats.requests++;
    if (r.status() >= 400) stats.bad.push(`${r.status()} ${r.url()}`);
  });
  cdp.on("Network.loadingFinished", (e) => { stats.bytesTotal = (stats.bytesTotal || 0) + e.encodedDataLength; });
  cdp.on("Network.responseReceived", (e) => { stats.types = stats.types || {}; stats.reqType = stats.reqType || {}; stats.reqType[e.requestId] = e.type; });
  cdp.on("Network.loadingFinished", (e) => { const t = stats.reqType?.[e.requestId] || "Other"; stats.bytes[t] = (stats.bytes[t] || 0) + e.encodedDataLength; });
  return { context, page, cdp, stats };
}

async function sample(browser, i) {
  const { context, page, cdp, stats } = await newPage(browser);
  if (traceDir) await context.tracing.start({ screenshots: false, snapshots: false });
  const r = { run: i };

  // 1. Cold load of the map.
  const t0 = Date.now();
  const resp = await page.goto(base + PATH, { waitUntil: "load", timeout: 60000 });
  r.status = resp.status();
  r.loadWall = Date.now() - t0;
  await page.waitForSelector(READY, { timeout: 30000 });
  r.firstCard = await page.evaluate(() => performance.now());
  if (MARK) await page.waitForSelector(MARK, { timeout: 30000 });
  r.pins = MARK ? await page.evaluate(() => window.__perf.firstPin) : r.firstCard;
  await page.waitForTimeout(3000);
  Object.assign(r, await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    const gl = document.createElement("canvas").getContext("webgl2"); const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "n/a", ttfb: nav.responseStart, fcp: fcp?.startTime, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, lcp: window.__perf.lcp, cls: window.__perf.cls, tasks: window.__perf.longTasks, domNodes: document.getElementsByTagName("*").length, htmlBytes: nav.encodedBodySize };
  }));
  if (/SwiftShader/.test(r.renderer)) throw new Error(`software WebGL (${r.renderer}): the numbers would not be a device's`);
  r.tbt = tbt(r.tasks, r.fcp, Infinity); // from first paint to 3 s after the pins selector matched
  r.longest = Math.max(0, ...r.tasks.map(([, d]) => d));
  r.loadBytes = stats.bytesTotal; r.loadRequests = stats.requests; r.loadBytesByType = { ...stats.bytes };
  delete r.tasks;

  // 2. A Turbo visit (PERF_VISIT) until PERF_VISIT_READY is on screen, and what blocks after it.
  if (VISIT) {
    const before = await page.evaluate(() => (window.__perf.longTasks = [], performance.now()));
    await page.evaluate((p) => window.Turbo.visit(p), VISIT);
    await page.waitForFunction((p) => location.pathname === p, VISIT, { timeout: 30000 });
    await page.waitForSelector(VISIT_READY, { timeout: 30000 });
    r.placeVisit = (await page.evaluate(() => performance.now())) - before;
    await page.waitForTimeout(1500);
    r.placeTbt = await page.evaluate(([from]) => window.__perf.longTasks.filter(([s]) => s >= from).reduce((s, [, d]) => s + Math.max(0, d - 50), 0), [before]);
  }

  // 3. Scroll the first of PERF_SCROLLER that scrolls (else the document): frame times.
  r.scroll = await page.evaluate(async (selectors) => {
    const scrolls = (e) => e && e.scrollHeight > e.clientHeight + 10 && getComputedStyle(e).overflowY !== "visible";
    const body = selectors.map((s) => document.querySelector(s)).find(scrolls) || document.scrollingElement;
    const frames = []; let last = performance.now(); let running = true;
    const tick = (t) => { frames.push(t - last); last = t; if (running) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    for (let y = 0; y < 3000; y += 60) { body.scrollTop = y; await new Promise((r) => requestAnimationFrame(r)); }
    running = false;
    frames.sort((a, b) => a - b);
    return { p50: frames[Math.floor(frames.length / 2)], p95: frames[Math.floor(frames.length * 0.95)], max: frames.at(-1), n: frames.length };
  }, SCROLLERS);

  r.errors = stats.errors.length; r.failed = stats.failed.length; r.bad = stats.bad.length;
  r.errorList = [...stats.errors, ...stats.failed, ...stats.bad].slice(0, 10);
  if (traceDir) await context.tracing.stop({ path: `${traceDir}/trace-${i}.zip` });
  await context.close();
  return r;
}

// The GPU, as a phone or laptop has one: headless Chromium otherwise draws WebGL in software
// (SwiftShader), which doubled TBT and made MapLibre's frames the longest tasks.
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const results = [];
for (let i = 0; i < runs; i++) {
  try {
    const r = await sample(browser, i);
    results.push(r);
    console.log(`run ${i}: ttfb ${r.ttfb|0} fcp ${r.fcp|0} lcp ${r.lcp|0} card ${r.firstCard|0} pins ${r.pins|0} tbt ${r.tbt|0} longest ${r.longest|0} place ${r.placeVisit|0} placeTbt ${r.placeTbt|0} scrollP95 ${r.scroll.p95?.toFixed(1)} bytes ${(r.loadBytes/1024)|0}KB reqs ${r.loadRequests} html ${(r.htmlBytes/1024)|0}KB dom ${r.domNodes} errs ${r.errors}/${r.failed}/${r.bad}`);
    if (r.errorList.length) console.log("  ", r.errorList.join("\n   "));
  } catch (e) { console.log(`run ${i}: FAILED ${e.message.split("\n")[0]}`); results.push({ run: i, failed: e.message }); }
}
await browser.close();
const ok = results.filter((r) => !r.failed || typeof r.failed === "number");
const stat = (k) => { const v = ok.map((r) => k.split(".").reduce((o, p) => o?.[p], r)).filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? `${v[Math.floor(v.length / 2)].toFixed(0)} [${v[0].toFixed(0)}–${v.at(-1).toFixed(0)}]` : "n/a"; };
const keys = ["ttfb", "fcp", "lcp", "firstCard", "pins", "tbt", "longest", "placeVisit", "placeTbt", "scroll.p95", "loadBytes", "loadRequests", "htmlBytes", "domNodes", "cls"];
console.log(`\nmedian [range] over ${ok.length}/${runs} runs`);
for (const k of keys) console.log(`  ${k.padEnd(12)} ${stat(k)}`);
fs.writeFileSync(out, JSON.stringify(results, null, 2));
