// Component performance harness for lostcoords-ui, run against the kit's static docs export.
//
// Serve the export first (from a kit checkout):
//   bin/rails kiln:build && PORT=4710 BIND=127.0.0.1 bin/rails kiln:serve
//
// Usage: node /tmp/lcui-perf/components.mjs <mode> <base-url> [options]
//   load      cold load of every component and block page: FCP, LCP, TBT, longest task, DOM nodes,
//             controllers and actions, and from a trace: style recalc (UpdateLayoutTree ms, count,
//             elements affected), layout ms, script ms, parse ms. Then three probes on the loaded
//             page: "insert" (a div into main), "insertKit" (an a and a button with data-slot, the
//             features :has() invalidation keys on) and "theme" (flip html[data-theme]: a whole-page
//             restyle), each with its style ms and elements. Each run visits every page once.
//   interact  every interactive thing on each page, the way its browser spec drives it (menus,
//             popovers, dialogs and sheets, tooltips on hover and focus, tabs, segments, toggles,
//             collapsibles and the docs-shell drawer, choices, copy, toasts, search, the emoji
//             picker, nav and toc links, typing, the native select, row hover). Per step: shown
//             (input to the first frame after the result holds; typing: from the last key),
//             settled (its animations done), inp (longest Event Timing entry, threshold 16) split
//             into delay / proc (handlers) / pres (to the paint), tbt and longest task, and from a
//             trace the style ms and elements, layout ms and script ms between the step's marks.
//   stress    N copies of one example per component (UNITS) in a bare page (the kit's stylesheet
//             and importmap, no docs chrome), ids renamed per copy. Per N: load cost as above, the
//             three probes, and the unit's own interaction on its first copy.
//   kit       the kit's own weight: built CSS per component (bytes, rules, selectors, :has()),
//             JS modules (bytes, gzip, import closure per controller), and the wiring each page
//             and each stress unit (N=1 and N=60) adds at runtime: Stimulus controllers and
//             actions, element listeners, document/window listeners and Mutation/Resize/
//             Intersection observers, attributed to the module that added them.
//   trace     one profiled load or step: <target> <load|kind[#n][.step]>. target is a page
//             ("/components/menu") or a stress unit ("unit:menu@60"); n picks the nth instance
//             (from 0); step defaults to the kind's first. Writes <out>.json (trace, with
//             invalidation tracking, and selector stats with --selectors) and <out>.cpuprofile, and
//             prints the busiest tasks with what filled them, the invalidations, the costliest
//             selectors and the heaviest JS functions. Tracing slows the page: never report its times.
//   report    reads results/*.json and writes markdown tables to --out: per profile, load per
//             page, interactions per step, scaling per unit, a component ranking (absolute, per
//             instance, interaction), kit weight and wiring; and, when results have a side B
//             (--ab), A → B tables (median [range], pairs). Other tables use side A only.
//
// Options:
//   --runs N             cold runs (default 5; stress 3)
//   --profiles a,b       phone (iPhone 13, 4x CPU) and/or desktop (1440x900 at 2x DPR, 2x CPU).
//                        Default both.
//   --pages a,b          substrings of page paths to keep (load, interact)
//   --units a,b          stress units to keep (see UNITS)
//   --n 1,60,180         stress copies (default 1,60,180)
//   --steps a,b          interaction kinds to keep (see KINDS)
//   --out path           results file (default /tmp/lcui-perf/results/<mode>-<profile>.json); for
//                        trace, the output prefix; for report, the markdown file
//   --ab <url>           interleave a second server (B) with the first (A), alternating which goes
//                        first per run, fresh context each; results carry side A/B. For round 2.
//   --results <dir>      where results are written and read (default /tmp/lcui-perf/results); use a
//                        fresh one per A/B so report compares that run only
//   --selectors          (trace) add Blink's selector stats
//   --profile p          (trace) phone or desktop (default phone)
//   KIT=<dir>            the kit checkout whose docs/ lists the pages (default the perf-harness one)
//
// Every run uses a fresh browser context (cold cache), Chromium on the GPU (--use-angle=metal
// --enable-gpu --ignore-gpu-blocklist; it refuses to run on SwiftShader), sagyocafe's network
// shaping, and answers any host but the docs server with an empty response (the analytics script).
// Errors: page errors, failed requests and HTTP >= 400, counted per sample.
// Every load, interact and stress sample is traced (devtools.timeline), which costs a few percent the
// same way for every page, so they rank fairly; compare only like with like (A/B in the same mode).
// Each sample records the machine's 1-minute load average (loadavg): the machine is shared.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import os from "node:os";
const require = createRequire("/Users/davafons/workspace/lostcoords-ui/package.json");
const { chromium, devices } = require("playwright");

const argv = process.argv.slice(2);
const opt = (name, fallback = null) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const flag = (name) => argv.includes(`--${name}`);
const positional = argv.filter((a, i) => !a.startsWith("--") && !(argv[i - 1]?.startsWith("--") && !["--selectors"].includes(argv[i - 1])));
const [MODE, BASE, ...REST] = positional;
const BASE_B = opt("ab");
const KIT = process.env.KIT || "/Users/davafons/workspace/lostcoords-ui-perf-harness";
const RESULTS = opt("results", "/tmp/lcui-perf/results");
fs.mkdirSync(RESULTS, { recursive: true });

const PROFILES = {
  phone: {
    cpu: 4,
    device: devices["iPhone 13"],
    net: { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 },
  },
  desktop: {
    cpu: 2,
    device: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false },
    net: { offline: false, latency: 20, downloadThroughput: (40 * 1024 * 1024) / 8, uploadThroughput: (10 * 1024 * 1024) / 8 },
  },
};
const profileNames = (opt("profiles") || "phone,desktop").split(",");
const RUNS = Number(opt("runs", MODE === "stress" ? 3 : 5));
const keep = (list, value) => !list || list.some((x) => value.includes(x));
const PAGE_FILTER = opt("pages")?.split(",");
const UNIT_FILTER = opt("units")?.split(",");
const STEP_FILTER = opt("steps")?.split(",");
const NS = (opt("n") || "1,60,180").split(",").map(Number);

const PAGES = [
  ...fs.readdirSync(`${KIT}/docs/components`).filter((f) => f.endsWith(".html")).map((f) => `/components/${f.slice(0, -5)}`),
  ...fs.readdirSync(`${KIT}/docs/blocks`).filter((f) => f.endsWith(".html")).flatMap((f) => [`/blocks/${f.slice(0, -5)}`, `/blocks/${f.slice(0, -5)}/preview`]),
].sort().filter((p) => keep(PAGE_FILTER, p));

// ---------------------------------------------------------------------------------------------
// In-page instrumentation, added to every page before its scripts.
const OBSERVE = () => {
  const ix = (window.__ix = { events: [], tasks: [], inputs: [], lastTask: 0, lcp: 0, cls: 0 });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) ix.events.push({ name: e.name, start: e.startTime, dur: e.duration, ps: e.processingStart, pe: e.processingEnd, id: e.interactionId });
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) { ix.tasks.push([e.startTime, e.duration]); ix.lastTask = Math.max(ix.lastTask, e.startTime + e.duration); }
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) ix.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) ix.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  for (const type of ["pointerdown", "touchstart", "mousedown", "keydown", "pointerover"])
    window.addEventListener(type, (e) => ix.inputs.push([type, e.timeStamp]), { capture: true, passive: true });
};

// Wiring counters (kit mode only: the stack walk costs time on every call).
const WIRING = () => {
  const w = (window.__wiring = { listeners: {}, observers: {} });
  const owner = () => {
    const lines = (new Error().stack || "").split("\n").slice(3);
    for (const line of lines) {
      const m = line.match(/https?:\/\/[^/]+(\/[^):]+)/);
      if (!m) continue;
      const url = m[1];
      if (/\/stimulus[.-]/.test(url)) return "stimulus";
      if (/\/turbo[.-]/.test(url)) return "turbo";
      if (/stimulus-loading/.test(url)) return "stimulus-loading";
      const kit = url.match(/\/lostcoords\/ui\/(?:controllers|helpers)\/([a-z_]+?)(?:_controller)?-[0-9a-f]{8}\.js/);
      if (kit) return `kit:${kit[1]}`;
      if (/\/lostcoords\/ui\/index-/.test(url)) return "kit:index";
      return `docs:${url.split("/").pop().replace(/-[0-9a-f]{8}\.js$/, "")}`;
    }
    return "inline";
  };
  const kindOf = (t) => (t === window ? "window" : t === document ? "document" : t === window.visualViewport ? "visualViewport" : t instanceof MediaQueryList ? "media" : t instanceof Element ? "element" : "other");
  const live = new WeakMap();
  const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (fn) {
      const k = `${kindOf(this)} ${owner()} ${type}`;
      let map = live.get(this); if (!map) live.set(this, (map = new Map()));
      const cap = typeof o === "boolean" ? o : !!o?.capture;
      const key = `${type}|${cap}`;
      let fns = map.get(key); if (!fns) map.set(key, (fns = new Map()));
      if (!fns.has(fn)) { fns.set(fn, k); w.listeners[k] = (w.listeners[k] || 0) + 1; }
      if (o?.once) { /* counted until fired; good enough */ }
    }
    return add.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    const cap = typeof o === "boolean" ? o : !!o?.capture;
    const fns = live.get(this)?.get(`${type}|${cap}`);
    const k = fns?.get(fn);
    if (k) { fns.delete(fn); w.listeners[k]--; }
    return remove.call(this, type, fn, o);
  };
  for (const name of ["MutationObserver", "ResizeObserver", "IntersectionObserver"]) {
    const Original = window[name];
    if (!Original) continue;
    const Wrapped = function (cb, o) {
      const ob = new Original(cb, o);
      ob.__owner = `${name} ${owner()}`;
      ob.__targets = 0;
      const observe = ob.observe.bind(ob), disconnect = ob.disconnect.bind(ob), unobserve = ob.unobserve?.bind(ob);
      ob.observe = (t, x) => { ob.__targets++; w.observers[ob.__owner] = (w.observers[ob.__owner] || 0) + 1; return observe(t, x); };
      ob.disconnect = () => { w.observers[ob.__owner] = (w.observers[ob.__owner] || 0) - ob.__targets; ob.__targets = 0; return disconnect(); };
      if (unobserve) ob.unobserve = (t) => { if (ob.__targets > 0) { ob.__targets--; w.observers[ob.__owner]--; } return unobserve(t); };
      return ob;
    };
    Wrapped.prototype = Original.prototype;
    window[name] = Wrapped;
  }
};

// ---------------------------------------------------------------------------------------------
// Browser and sample plumbing.
async function launch() {
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const probe = await browser.newPage();
  const renderer = await probe.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2"); const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "n/a";
  });
  await probe.close();
  if (/SwiftShader|llvmpipe/i.test(renderer)) throw new Error(`software rendering (${renderer}): the numbers would not be a device's`);
  console.error(`GPU: ${renderer}`);
  return browser;
}

async function newSample(browser, profile, base, { wiring = false } = {}) {
  const p = PROFILES[profile];
  const context = await browser.newContext({ ...p.device });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base }).catch(() => {});
  const host = new URL(base).host;
  await context.route((url) => url.protocol.startsWith("http") && url.host !== host, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const cdp = await context.newCDPSession(page);
  if (p.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", p.net);
  await page.addInitScript(OBSERVE);
  if (wiring) await page.addInitScript(WIRING);
  const stats = { errors: [], failed: [], bad: [] };
  page.on("pageerror", (e) => stats.errors.push(e.message));
  page.on("requestfailed", (r) => { if (!/ABORTED/.test(r.failure()?.errorText)) stats.failed.push(`${r.failure()?.errorText} ${r.url()}`); });
  page.on("response", (r) => { if (r.status() >= 400) stats.bad.push(`${r.status()} ${r.url()}`); });
  return { context, page, cdp, stats, profile };
}
const errorCount = (s) => s.errors.length + s.failed.length + s.bad.length;
const errorList = (s) => [...s.errors, ...s.failed, ...s.bad].slice(0, 6);

// Every [data-controller] connected (as test/browser/support.js `ready`).
const ready = (page) => page.waitForFunction(() => {
  const app = window.Stimulus;
  if (!app) return false;
  return [...document.querySelectorAll("[data-controller]")].every((el) => el.dataset.controller.split(/\s+/).filter(Boolean).every((n) => app.getControllerForElementAndIdentifier(el, n)));
}, null, { timeout: 30000, polling: 50 });

// Quiet: no long task for 500 ms, at least `min` ms after the call, at most 6 s.
const quiet = (page, min = 400) => page.evaluate(async (min) => {
  const from = performance.now();
  while (performance.now() - from < 6000) {
    await new Promise((r) => setTimeout(r, 100));
    const now = performance.now();
    if (now - from >= min && now - Math.max(window.__ix.lastTask, from) >= 500) return;
  }
}, min);

// Waits, once per frame, for `predicate` (a function body getting `arg`) to hold; returns the
// time of the next frame, by which the frame where it first held has painted.
const until = (page, predicate, arg, timeout = 10000) =>
  page.evaluate(([predicate, arg, timeout]) => new Promise((resolve, reject) => {
    const holds = new Function("arg", predicate);
    const from = performance.now();
    const check = () => {
      let ok = false;
      try { ok = holds(arg); } catch {}
      if (ok) return requestAnimationFrame(() => resolve(performance.now()));
      if (performance.now() - from > timeout) return reject(new Error(`timed out: ${predicate.slice(0, 100)}`));
      requestAnimationFrame(check);
    };
    check();
  }), [predicate, arg, timeout]);

// No running animation or transition on the element or inside it (scroll-driven ones excepted).
const STILL = `const el = document.querySelector(arg); return el && el.getAnimations({ subtree: true }).every((a) => (window.ScrollTimeline && a.timeline instanceof ScrollTimeline) || a.playState !== "running" && a.playState !== "pending")`;

const mark = (page, name) => page.evaluate((n) => performance.mark(n), name);

// ---------------------------------------------------------------------------------------------
// Trace reading.
const TRACE_CATEGORIES = ["devtools.timeline", "blink.user_timing", "v8.execute"];
function readTrace(file) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const events = raw.traceEvents ?? raw;
  const names = new Map(events.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const mains = [...names].filter(([, n]) => n === "CrRendererMain").map(([k]) => k);
  const counts = new Map();
  for (const e of events) { const k = `${e.pid}:${e.tid}`; if (e.ph === "X") counts.set(k, (counts.get(k) || 0) + 1); }
  const main = mains.sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0))[0];
  const onMain = events.filter((e) => `${e.pid}:${e.tid}` === main);
  const marks = new Map();
  for (const e of events) if (e.cat?.includes("blink.user_timing") && (e.ph === "R" || e.ph === "I" || e.ph === "n" || e.ph === "b")) if (!marks.has(e.name)) marks.set(e.name, e.ts);
  return { events, onMain, marks, main };
}
// Main-thread work between two trace timestamps (µs).
function work(trace, from = -Infinity, to = Infinity) {
  const xs = trace.onMain.filter((e) => e.ph === "X" && e.ts >= from && e.ts <= to);
  const r = { styleMs: 0, styleN: 0, styleEls: 0, styleMax: 0, styleMaxEls: 0, layoutMs: 0, layoutN: 0, layoutObjs: 0, scriptMs: 0, parseMs: 0, paintMs: 0, gcMs: 0, taskMs: 0 };
  let scriptEnd = -1;
  for (const e of xs.sort((a, b) => a.ts - b.ts)) {
    const ms = (e.dur || 0) / 1000;
    switch (e.name) {
      case "UpdateLayoutTree": {
        const els = e.args?.elementCount ?? e.args?.data?.elementCount ?? 0;
        r.styleMs += ms; r.styleN++; r.styleEls += els;
        if (ms > r.styleMax) { r.styleMax = ms; r.styleMaxEls = els; }
        break;
      }
      case "Layout": r.layoutMs += ms; r.layoutN++; r.layoutObjs += e.args?.beginData?.dirtyObjects ?? 0; break;
      case "FunctionCall": case "EvaluateScript": case "v8.evaluateModule": case "v8.compileModule": case "TimerFire": case "FireAnimationFrame": case "EventDispatch": case "v8.callFunction": case "RunMicrotasks":
        if (e.ts >= scriptEnd) { r.scriptMs += ms; scriptEnd = e.ts + (e.dur || 0); }
        break;
      case "ParseHTML": r.parseMs += ms; break;
      case "Paint": case "PrePaint": case "Layerize": r.paintMs += ms; break;
      case "MajorGC": case "MinorGC": r.gcMs += ms; break;
      case "RunTask": case "ThreadControllerImpl::RunTask": r.taskMs += ms; break;
    }
  }
  for (const k of Object.keys(r)) r[k] = Math.round(r[k] * 10) / 10;
  return r;
}


// Three probes of the page as it rests: insert a div, insert kit-like markup (an a and a button
// with data-slot, which :has() invalidation sets key on), and flip html[data-theme] (a whole-page
// restyle). Each is bracketed by trace marks.
async function probes(page, into, container) {
  // insert: one div at the end of the page.
  await mark(page, "insert:start");
  into.insert = { shown: await page.evaluate((arg) => new Promise((res) => { const t = performance.now(); (document.querySelector(arg) ?? document.body).insertAdjacentHTML("beforeend", "<div>x</div>"); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); }), container) };
  await quiet(page, 200); await mark(page, "insert:end");
  // insertKit: kit-like markup (an a and a button with data-slot), which :has() invalidation sets key on.
  await mark(page, "insertKit:start");
  into.insertKit = { shown: await page.evaluate((arg) => new Promise((res) => { const t = performance.now(); (document.querySelector(arg) ?? document.body).insertAdjacentHTML("beforeend", '<div data-slot="probe"><a href="#x" data-slot="probe-link">x</a><button type="button" data-slot="probe-button">y</button></div>'); requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); }), container) };
  await quiet(page, 200); await mark(page, "insertKit:end");
  // theme: a whole-page restyle.
  await mark(page, "theme:start");
  into.theme = { shown: await page.evaluate((arg) => new Promise((res) => { const t = performance.now(); const h = document.documentElement; h.dataset.theme = h.dataset.theme === "dark" ? "light" : "dark"; requestAnimationFrame(() => requestAnimationFrame(() => res(performance.now() - t))); }), container) };
  await quiet(page, 200); await mark(page, "theme:end");
}

// ---------------------------------------------------------------------------------------------
// Load.
async function loadSample(browser, profile, base, pathname, { traceFile, extraInit } = {}) {
  const s = await newSample(browser, profile, base);
  if (extraInit) await extraInit(s);
  const { page, context, stats } = s;
  if (traceFile) await browser.startTracing(page, { path: traceFile, categories: TRACE_CATEGORIES });
  const r = { page: pathname };
  try {
    const resp = await page.goto(base + pathname, { waitUntil: "load", timeout: 60000 });
    r.status = resp?.status();
    await ready(page);
    r.ready = await page.evaluate(() => performance.now());
    await page.waitForTimeout(1000);
    await quiet(page, 500);
    await mark(page, "load:end");
    if (traceFile && !extraInit) { r.probes = {}; await probes(page, r.probes, "main"); }
    Object.assign(r, await page.evaluate(() => {
      const ix = window.__ix;
      const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
      const tasks = ix.tasks.filter(([s]) => s >= fcp);
      const nav = performance.getEntriesByType("navigation")[0];
      return {
        fcp, lcp: ix.lcp, cls: Math.round(ix.cls * 1000) / 1000, dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd,
        tbt: tasks.reduce((s, [, d]) => s + Math.max(0, d - 50), 0),
        longest: Math.max(0, ...ix.tasks.map(([, d]) => d)),
        dom: document.getElementsByTagName("*").length,
        controllers: window.Stimulus?.controllers.length ?? 0,
        actions: [...document.querySelectorAll("[data-action]")].reduce((s, el) => s + el.dataset.action.split(/\s+/).filter(Boolean).length, 0),
      };
    }));
  } catch (e) {
    r.failed = e.message.split("\n")[0];
  }
  if (traceFile) {
    await browser.stopTracing();
    if (!r.failed) {
      const t = readTrace(traceFile);
      r.work = work(t, -Infinity, t.marks.get("load:end") ?? Infinity);
      for (const [k, v] of Object.entries(r.probes || {})) { const a = t.marks.get(`${k}:start`), b = t.marks.get(`${k}:end`); if (a && b) v.work = work(t, a, b); }
    }
    fs.rmSync(traceFile, { force: true });
  }
  r.errors = errorCount(stats); r.errorList = errorList(stats);
  return { r, s };
}

async function modeLoad() {
  const browser = await launch();
  for (const profile of profileNames) {
    const out = opt("out") || `${RESULTS}/load-${profile}.json`;
    const results = [];
    for (let run = 0; run < RUNS; run++) {
      for (const pathname of PAGES) {
        for (const [side, base] of sides(run)) {
          const { r, s } = await loadSample(browser, profile, base, pathname, { traceFile: `/tmp/lcui-perf/work/load-${process.pid}.json` });
          await s.context.close();
          Object.assign(r, { run, side, profile, loadavg: os.loadavg()[0] });
          results.push(r);
          console.log(`${profile} ${side} run ${run} ${pathname.padEnd(36)} ${r.failed ? `FAILED ${r.failed}` : `fcp ${r.fcp | 0} tbt ${r.tbt | 0} long ${r.longest | 0} dom ${r.dom} style ${r.work?.styleMs}ms/${r.work?.styleEls}el layout ${r.work?.layoutMs} script ${r.work?.scriptMs} · ${Object.entries(r.probes || {}).map(([k, v]) => `${k} ${v.work?.styleMs}ms/${v.work?.styleEls}el`).join(" ")}`} errs ${r.errors}`);
          if (r.errorList.length) console.log("   ", r.errorList.join("\n    "));
        }
      }
      fs.writeFileSync(out, JSON.stringify(results, null, 1));
    }
  }
  await browser.close();
}
function sides(run) {
  if (!BASE_B) return [["A", BASE]];
  return run % 2 ? [["B", BASE_B], ["A", BASE]] : [["A", BASE], ["B", BASE_B]];
}

// ---------------------------------------------------------------------------------------------
// Interactions. Each kind finds its elements in a scope (the example previews on a component page,
// the whole document on a block preview), tags up to `max` of them, and plays steps on each.
// A step: act (the input), done (predicate on the tagged element: "el" in the body), and still (a
// selector whose animations must finish for `settled`).
const T = (id) => `[data-ix~="${id}"]`;
// Scrolls in the page: Playwright's scrollIntoViewIfNeeded waits for the element to be stable,
// which an endless animation nearby never lets it be.
const scrollTo = (page, sel) => page.evaluate((sel) => {
  const el = document.querySelector(sel); if (!el) return;
  const b = el.getBoundingClientRect();
  if (b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth) return;
  el.scrollIntoView({ block: "center", behavior: "instant" });
}, sel);
const pressOrTap = async (page, s, sel) => {
  await scrollTo(page, sel);
  return PROFILES[s.profile].device.hasTouch ? page.locator(sel).tap({ timeout: 5000 }) : page.locator(sel).click({ timeout: 5000 });
};
const EL = (id) => `const el = document.querySelector('${T(id)}');`;
const controlled = `(document.getElementById(el.getAttribute("aria-controls")) || el.closest("[data-controller]")?.querySelector("[popover],dialog"))`;
const KINDS = {
  menu: {
    find: '[data-action~="lc-menu#toggle"]', max: 2,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} const panel = ${controlled}; return el.getAttribute("aria-expanded") === "true" && panel.matches(":popover-open")`, still: (id) => T(id) },
      { name: "close", act: (p) => p.keyboard.press("Escape"), done: (id) => `${EL(id)} const panel = ${controlled}; return el.getAttribute("aria-expanded") !== "true" && !panel.matches(":popover-open")` },
    ],
  },
  popover: {
    find: '[data-action~="lc-popover#toggle"]', max: 2,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} const panel = ${controlled}; return panel.matches(":popover-open")` },
      { name: "close", act: (p) => p.keyboard.press("Escape"), done: (id) => `${EL(id)} const panel = ${controlled}; return !panel.matches(":popover-open")` },
    ],
  },
  dialog: {
    find: '[data-action~="lc-dialog#open"]', max: 3,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `return [...document.querySelectorAll("dialog")].some((d) => d.open && d.matches(":modal"))`, stillAll: true },
      { name: "close", act: (p) => p.keyboard.press("Escape"), done: () => `return ![...document.querySelectorAll("dialog")].some((d) => d.open && d.matches(":modal"))`, stillAll: true },
    ],
  },
  tooltipHover: {
    find: '[data-controller~="lc-tooltip"]', max: 2, desktopOnly: true,
    target: (id) => `${T(id)} [aria-describedby], ${T(id)} > :first-child`,
    steps: [
      { name: "show", act: async (p, s, id) => { await scrollTo(p, `${T(id)} [aria-describedby]`); await p.locator(`${T(id)} [aria-describedby]`).first().hover({ force: true }); }, done: (id) => `${EL(id)} const tip = el.querySelector("[role=tooltip]"); return tip.matches(":popover-open")` },
      { name: "hide", act: (p) => p.mouse.move(2, 2), done: (id) => `${EL(id)} const tip = el.querySelector("[role=tooltip]"); return !tip.matches(":popover-open")` },
    ],
  },
  tooltipFocus: {
    find: '[data-controller~="lc-tooltip"]', max: 1,
    steps: [
      { name: "show", act: async (p, s, id) => { await p.keyboard.press("Shift"); await p.locator(`${T(id)} [aria-describedby]`).first().focus(); }, done: (id) => `${EL(id)} return el.querySelector("[role=tooltip]").matches(":popover-open")` },
      { name: "hide", act: (p) => p.keyboard.press("Escape"), done: (id) => `${EL(id)} return !el.querySelector("[role=tooltip]").matches(":popover-open")`, after: (p) => p.evaluate(() => document.activeElement?.blur()) },
    ],
  },
  tab: {
    find: '[role=tab][aria-selected="false"]', max: 1,
    steps: [{ name: "select", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.getAttribute("aria-selected") === "true"` }],
  },
  toggle: {
    find: '[data-action~="click->lc-toggle#toggle"]', max: 2,
    steps: [{ name: "press", before: (id) => `${EL(id)} el.dataset.ixWas = el.getAttribute("aria-pressed")`, act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.getAttribute("aria-pressed") !== el.dataset.ixWas` }],
  },
  segment: {
    find: '[data-lc-selection-target="option"]:not([aria-checked="true"])', max: 2,
    steps: [{ name: "select", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.getAttribute("aria-checked") === "true"` }],
  },
  collapsible: {
    find: 'details[data-controller~="lc-collapsible"] > summary', max: 2,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.parentElement.open`, still: (id) => T(id).replace("]", "]") },
      { name: "close", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return !el.parentElement.open || el.parentElement.hasAttribute("data-closing") || el.getAttribute("aria-expanded") === "false"`, still: (id) => `details:has(> ${T(id)})` },
    ],
  },
  choice: {
    find: 'input[type=checkbox]:not(:disabled):not([data-controller~=lc-emoji-picker] *), input[type=radio]:not(:disabled):not(:checked):not([data-controller~=lc-emoji-picker] *)', max: 2,
    steps: [{ name: "check", before: (id) => `${EL(id)} el.dataset.ixWas = el.checked`, act: async (p, s, id) => { await scrollTo(p, T(id)); await p.locator(T(id)).click({ force: true }); }, done: (id) => `${EL(id)} return String(el.checked) !== el.dataset.ixWas` }],
  },
  copy: {
    find: '[data-action~="lc-copy#copy"]', max: 1,
    steps: [{ name: "copy", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.closest("[data-controller~=lc-copy]").dataset.state === "copied"` }],
  },
  toast: {
    find: '[data-action~="toast-demo#show"]', max: 1,
    steps: [{ name: "show", before: () => `window.__ixToasts = document.querySelectorAll("[data-slot=toast]").length`, act: (p, s, id) => pressOrTap(p, s, T(id)), done: () => `return document.querySelectorAll("[data-slot=toast]").length > window.__ixToasts`, stillAll: true }],
  },
  search: {
    find: '[data-action~="lc-search#open"]', max: 1,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.closest("[data-controller~=lc-search]").querySelector("dialog").open`, stillAll: true },
      { name: "type", fromLast: true, act: (p) => p.keyboard.type("dia", { delay: 120 }), done: (id) => `${EL(id)} const d = el.closest("[data-controller~=lc-search]").querySelector("dialog"); const panel = d.querySelector("[data-lc-search-target=panel]"); return d.querySelector("input").value === "dia" && !panel?.hasAttribute("aria-busy")` },
      { name: "close", act: async (p, s, id) => { await p.keyboard.press("Escape"); if (await p.evaluate((sel) => document.querySelector(sel).closest("[data-controller~=lc-search]").querySelector("dialog").open, T(id))) await p.keyboard.press("Escape"); }, done: (id) => `${EL(id)} return !el.closest("[data-controller~=lc-search]").querySelector("dialog").open` },
    ],
  },
  emoji: {
    find: '[data-slot="emoji-picker-trigger"]', max: 1,
    steps: [
      { name: "open", act: (p, s, id) => pressOrTap(p, s, T(id)), done: () => `const d = document.querySelector("dialog.lc-picker-panel[open]:not([data-closing])"); return d && d.querySelector("[data-slot=picker-body] button[data-emoji]")?.checkVisibility()`, stillAll: true },
      { name: "close", act: (p) => p.keyboard.press("Escape"), done: () => `return !document.querySelector("dialog.lc-picker-panel[open]")`, stillAll: true },
    ],
  },
  nav: {
    // href="#" is left out: its URL has no hash, so the docs' turbo:click guard lets Turbo visit the page.
    find: 'a[data-action~="lc-nav#select"][href^="#"]:not([href="#"]):not([aria-current])', max: 1,
    steps: [{ name: "select", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.hasAttribute("aria-current")` }],
  },
  toc: {
    find: 'a[data-action~="lc-toc#select"][href="#api"]', max: 1, scope: "any", pages: /\/components\/toc$/,
    steps: [{ name: "select", act: (p, s, id) => pressOrTap(p, s, T(id)), done: (id) => `${EL(id)} return el.getAttribute("aria-current") === "location"` }],
  },
  type: {
    find: 'input.lc-input:not([readonly]):not([disabled]):not([type=file]):not([type=hidden]), textarea:not([readonly]):not([disabled])', max: 1,
    steps: [{ name: "type", fromLast: true, act: async (p, s, id) => { await scrollTo(p, T(id)); await p.locator(T(id)).focus(); await p.evaluate((sel) => { const el = document.querySelector(sel); el.value = ""; window.__ix.inputs = []; window.__ix.mark = performance.now(); }, T(id)); await p.keyboard.type("hello", { delay: 100 }); }, done: (id) => `${EL(id)} return el.value === "hello"`, after: (p) => p.evaluate(() => document.activeElement?.blur()) }],
  },
  select: {
    find: "select", max: 1,
    steps: [{ name: "change", act: (p, s, id) => p.locator(T(id)).selectOption({ index: 1 }), done: (id) => `${EL(id)} return el.selectedIndex === 1` }],
  },
  hover: {
    find: ".lc-list-row, .lc-row-link, .lc-card", max: 1, desktopOnly: true,
    steps: [
      { name: "enter", act: async (p, s, id) => { await scrollTo(p, T(id)); await p.locator(T(id)).hover({ position: { x: 6, y: 6 }, force: true, trial: false }); }, done: (id) => `${EL(id)} return el.matches(":hover")` },
      { name: "leave", act: (p) => p.mouse.move(2, 2), done: (id) => `${EL(id)} return !el.matches(":hover")` },
    ],
  },
};

// Tags up to `max` visible, enabled matches of each kind; returns [{kind, id}] in page order.
async function discover(page, pathname, only) {
  const kinds = Object.entries(KINDS).filter(([k, d]) => (!only || only.includes(k)) && (!d.pages || d.pages.test(pathname))).map(([kind, d]) => ({ kind, find: d.find, max: d.max, scope: d.scope }));
  return page.evaluate(([kinds, docsPage]) => {
    const previews = [...document.querySelectorAll("[data-example-preview]")];
    const found = [];
    for (const { kind, find, max, scope } of kinds) {
      const roots = docsPage && scope !== "any" ? previews : [document];
      let n = 0;
      for (const root of roots) for (const el of root.querySelectorAll(find)) {
        if (n >= max) break;
        if (el.closest("[inert], [aria-disabled=true]") || el.disabled) continue;
        const probe = el.matches("[data-controller~=lc-tooltip]") ? el.querySelector("[aria-describedby]") : el.matches("input") ? (el.checkVisibility() ? el : el.closest("label")) : el;
        if (!probe || !probe.checkVisibility()) continue;
        if (probe.getBoundingClientRect().width === 0 && !el.matches("input, select")) continue;
        if (el.matches("input") && !el.closest("label, .lc-choice, .lc-list-row") && !el.checkVisibility()) continue;
        const id = `${kind}-${n++}`;
        el.dataset.ix = el.dataset.ix ? `${el.dataset.ix} ${id}` : id;
        found.push({ kind, id });
      }
    }
    return found;
  }, [kinds, pathname.startsWith("/components/") || (pathname.startsWith("/blocks/") && !pathname.endsWith("/preview"))]);
}

// One step: arm, act, wait for done (shown) and for its animations to finish (settled), wait for
// quiet, and read the page's numbers. The trace marks bracket it for style and layout.
async function playStep(s, kind, id, step, label) {
  const { page } = s;
  // Into view first, outside the measurement: a scroll runs the page's own scroll work (a toc's
  // update) in the next frames, which would land on the input.
  const target = KINDS[kind].find.includes("lc-tooltip") ? `${T(id)} [aria-describedby]` : T(id);
  if (await page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return false; const b = el.getBoundingClientRect(); return b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth; }, target)) {
    await scrollTo(page, target);
    await quiet(page, 300);
  }
  if (step.before) await page.evaluate(new Function(step.before(id)));
  await page.evaluate(() => { window.__ix.inputs = []; window.__ix.mark = performance.now(); });
  await mark(page, `${label}:start`);
  await step.act(page, s, id);
  const done = await until(page, step.done(id));
  let settled = done;
  if (step.stillAll) settled = await until(page, `return document.getAnimations().every((a) => (window.ScrollTimeline && a.timeline instanceof ScrollTimeline) || a.playState !== "running" && a.playState !== "pending" || !a.effect?.target?.checkVisibility?.())`);
  else if (step.still) settled = await until(page, STILL, step.still(id));
  await quiet(page, 300);
  const r = await page.evaluate(([done, settled, fromLast]) => {
    const ix = window.__ix;
    const keys = ix.inputs.filter(([t]) => t !== "pointerover");
    // Typing: timed from the last keystroke (the earlier ones are the typist's own pace).
    const first = (fromLast ? keys.at(-1) : keys[0])?.[1] ?? ix.inputs[0]?.[1] ?? ix.mark;
    const events = ix.events.filter((e) => e.start >= first - 1);
    const worst = events.filter((e) => e.id).reduce((w, e) => (!w || e.dur > w.dur ? e : w), null);
    const any = events.reduce((w, e) => (!w || e.dur > w.dur ? e : w), null);
    const tasks = ix.tasks.filter(([s]) => s >= ix.mark - 1);
    // INP's split, as web-vitals makes it: the entries painted in the worst one's frame, from the
    // earliest input to its first handler (delay), the handlers (proc), then to the paint (pres).
    // pres is where a busy machine's GPU and compositor show up: compare proc for kit cost.
    const end = worst ? worst.start + worst.dur : 0;
    const group = worst ? events.filter((e) => Math.abs(e.start + e.dur - end) <= 8) : [];
    const gStart = Math.min(...group.map((e) => e.start)), ps = Math.min(...group.map((e) => e.ps)), pe = Math.max(...group.map((e) => e.pe));
    return {
      shown: done - first, settled: settled - first,
      inp: worst ? worst.dur : 0, inpEvent: worst?.name, worstEvent: any ? `${any.name} ${any.dur | 0}` : null,
      delay: worst ? ps - gStart : 0, proc: worst ? pe - ps : 0, pres: worst ? end - pe : 0,
      tbt: tasks.reduce((s, [, d]) => s + Math.max(0, d - 50), 0), longest: Math.max(0, ...tasks.map(([, d]) => d)),
    };
  }, [done, settled, !!step.fromLast]);
  await mark(page, `${label}:end`);
  if (step.after) await step.after(page);
  return r;
}

async function modeInteract() {
  const browser = await launch();
  const only = STEP_FILTER;
  for (const profile of profileNames) {
    const out = opt("out") || `${RESULTS}/interact-${profile}.json`;
    const results = [];
    for (let run = 0; run < RUNS; run++) {
      for (const pathname of PAGES) {
        for (const [side, base] of sides(run)) {
          const s = await newSample(browser, profile, base);
          const { page, stats } = s;
          const traceFile = `/tmp/lcui-perf/work/ix-${process.pid}.json`;
          const r = { page: pathname, run, side, profile, steps: {}, loadavg: os.loadavg()[0] };
          try {
            await page.goto(base + pathname, { waitUntil: "load", timeout: 60000 });
            await ready(page);
            await page.waitForTimeout(800);
            await quiet(page, 500);
            const found = (await discover(page, pathname, only)).filter(({ kind }) => !(KINDS[kind].desktopOnly && profile === "phone"));
            if (!found.length) { await s.context.close(); continue; }
            await quiet(page, 300);
            await browser.startTracing(page, { path: traceFile, categories: TRACE_CATEGORIES });
            for (const { kind, id } of found) {
              for (const step of KINDS[kind].steps) {
                const label = `${id}.${step.name}`;
                try {
                  r.steps[label] = await playStep(s, kind, id, step, label);
                } catch (e) {
                  r.steps[label] = { failed: e.message.split("\n")[0] };
                  await page.keyboard.press("Escape").catch(() => {});
                  await page.keyboard.press("Escape").catch(() => {});
                  await quiet(page, 300).catch(() => {});
                  await mark(page, `${label}:end`).catch(() => {});
                  break;
                }
              }
            }
            await browser.stopTracing();
            const t = readTrace(traceFile);
            for (const [label, step] of Object.entries(r.steps)) {
              const a = t.marks.get(`${label}:start`), b = t.marks.get(`${label}:end`);
              if (a && b && !step.failed) step.work = work(t, a, b);
            }
            fs.rmSync(traceFile, { force: true });
          } catch (e) {
            r.failed = e.message.split("\n")[0];
            try { await browser.stopTracing(); } catch {}
          }
          r.errors = errorCount(stats); r.errorList = errorList(stats);
          await s.context.close();
          results.push(r);
          const line = Object.entries(r.steps).map(([k, v]) => (v.failed ? `${k} FAILED(${v.failed.slice(0, 60)})` : `${k} ${v.shown | 0}/${v.inp | 0}/${v.work?.styleEls ?? "?"}el`)).join(" · ");
          console.log(`${profile} ${side} run ${run} ${pathname}: ${r.failed ? `FAILED ${r.failed}` : line} errs ${r.errors}`);
          if (r.errorList.length) console.log("   ", r.errorList.join("\n    "));
        }
      }
      fs.writeFileSync(out, JSON.stringify(results, null, 1));
    }
  }
  await browser.close();
}

// ---------------------------------------------------------------------------------------------
// Stress: N copies of one example in a bare page.
// unit: [page, example heading (or index), instance selector, interaction kind]
const UNITS = {
  "card": ["card", "Default", ".lc-card", "hover"],
  "card-linked": ["card", "Linked card", ".lc-card", "hover"],
  "card-form": ["card", "With form controls", ".lc-card", "type"],
  "row-link": ["list_group", "Row links in a card", ".lc-row-link", "hover"],
  "list-choice": ["list_group", "Choice rows", ".lc-list-row", "choice"],
  "list-settings": ["list_group", "Settings", ".lc-list-row", "toggle"],
  "badge": ["badge", 0, ".lc-badge", null],
  "tooltip": ["tooltip", 0, "[data-controller~=lc-tooltip]", "tooltipHover"],
  "toggle-chip": ["toggle", "Filters", ".lc-toggle", "toggle"],
  "toggle-icon": ["toggle", "Icon-only toggles", ".lc-toggle", "tooltipHover"],
  "button": ["button", "Variants", ".lc-button", null],
  "icon-button": ["button", "Icon buttons", ".lc-icon-button", "menu"],
  "split-button": ["button", "Split button", ".lc-split-button, [data-slot=split-button]", "menu"],
  "menu": ["menu", "Actions", "[data-controller~=lc-menu]", "menu"],
  "popover": ["popover", "Anchored content", "[data-controller~=lc-popover]", "popover"],
  "dialog": ["dialog", "Modal", "[data-controller~=lc-dialog]", "dialog"],
  "field": ["field", "Label and hint", ".lc-field", "type"],
  "input": ["input", 0, ".lc-input", "type"],
  "checkbox": ["checkbox", 0, ".lc-checkbox", "choice"],
  "radio": ["radio", 0, ".lc-radio", "choice"],
  "switch": ["switch", 0, ".lc-switch", "choice"],
  "avatar": ["avatar", 0, ".lc-avatar", null],
  "icon-badge": ["icon_badge", 0, ".lc-icon-badge", null],
  "toggle-group": ["toggle_group", "Mutually exclusive choices", ".lc-toggle-group", "segment"],
  "collapsible": ["collapsible", "Expandable content", "[data-controller~=lc-collapsible]", "collapsible"],
  "copy": ["copy_button", 0, "[data-controller~=lc-copy]", "copy"],
  "nav-list": ["nav_list", 0, ".lc-nav-list", "nav"],
  "tabs": ["tabs", 0, "[data-controller~=lc-tabs]", "tab"],
  "alert": ["alert", 0, ".lc-alert", null],
  "link": ["link", 0, ".lc-link", null],
  "table": ["table", 0, ".lc-table tr", null],
  "skeleton": ["skeleton", 0, ".lc-skeleton", null],
  "empty-state": ["empty_state", 0, ".lc-empty-state", null],
  "description-list": ["description_list", 0, ".lc-description-list", null],
  "breadcrumb": ["breadcrumb", 0, ".lc-breadcrumb", null],
  "pager": ["pager", 0, ".lc-pager", null],
  "select": ["select", 0, ".lc-select", "select"],
  "textarea": ["textarea", 0, ".lc-textarea", "type"],
  "emoji-picker": ["emoji", 0, "[data-controller~=lc-emoji-picker]", "emoji"],
};

// Builds the bare page: the block preview's head, and N copies of the unit's preview element
// with every id (and every reference to it, and radio names) suffixed per copy.
async function stressHtml(helper, base, unitName, n) {
  const [pageId, which] = UNITS[unitName];
  const shell = await (await fetch(`${base}/blocks/application_header/preview`)).text();
  const source = await (await fetch(`${base}/components/${pageId}`)).text();
  return helper.evaluate(([shell, source, which, n]) => {
    const doc = new DOMParser().parseFromString(source, "text/html");
    const sections = [...doc.querySelectorAll("main section[id^=example-], section[id^=example-]")].filter((s) => s.querySelector(":scope [data-example-preview]"));
    const section = typeof which === "number" ? sections[which] : sections.find((s) => s.querySelector("h3")?.textContent.trim() === which);
    if (!section) throw new Error(`no example ${which}`);
    const preview = section.querySelector("[data-example-preview]");
    const REFS = ["for", "aria-controls", "aria-describedby", "aria-labelledby", "aria-owns", "aria-activedescendant", "aria-details", "aria-errormessage", "popovertarget", "commandfor", "list", "form", "headers", "anchor"];
    const copies = [];
    for (let k = 0; k < n; k++) {
      const c = preview.cloneNode(true);
      const ids = new Map();
      for (const el of c.querySelectorAll("[id]")) { ids.set(el.id, `${el.id}__s${k}`); el.id = `${el.id}__s${k}`; }
      const radios = new Map();
      for (const el of c.querySelectorAll("*")) {
        for (const a of [...el.attributes]) {
          if (REFS.includes(a.name) || (a.name.startsWith("data-") && ids.has(a.value))) a.value = a.value.split(/\s+/).map((t) => ids.get(t) ?? t).join(" ");
          else if (a.name === "href" && a.value.startsWith("#") && ids.has(a.value.slice(1))) a.value = `#${ids.get(a.value.slice(1))}`;
        }
        if (el.matches("input[type=radio]")) el.name = `${el.name}__s${k}`;
      }
      c.dataset.stressCopy = k;
      copies.push(c.outerHTML);
    }
    const shellDoc = new DOMParser().parseFromString(shell, "text/html");
    shellDoc.body.removeAttribute("data-controller");
    shellDoc.body.innerHTML = `<main class="mx-auto flex max-w-5xl flex-col gap-6 p-4" id="stress">${copies.join("\n")}</main>`;
    shellDoc.title = "stress";
    return `<!DOCTYPE html>\n${shellDoc.documentElement.outerHTML}`;
  }, [shell, source, which, n]);
}

async function modeStress() {
  const browser = await launch();
  const helper = await browser.newPage();
  const units = Object.keys(UNITS).filter((u) => !UNIT_FILTER || UNIT_FILTER.includes(u));
  // Per side: the page links its server's fingerprinted assets.
  const pages = new Map();
  for (const base of [BASE, BASE_B].filter(Boolean)) for (const u of units) for (const n of NS) pages.set(`${base} ${u}@${n}`, await stressHtml(helper, base, u, n));
  await helper.close();
  for (const profile of profileNames) {
    const out = opt("out") || `${RESULTS}/stress-${profile}.json`;
    const results = [];
    for (let run = 0; run < RUNS; run++) {
      for (const u of units) for (const n of NS) for (const [side, base] of sides(run)) {
        const html = pages.get(`${base} ${u}@${n}`);
        const traceFile = `/tmp/lcui-perf/work/stress-${process.pid}.json`;
        const { r, s } = await loadSample(browser, profile, base, `/__stress/${u}/${n}`, {
          extraInit: (s) => s.page.route((url) => url.pathname.startsWith("/__stress/"), (route) => route.fulfill({ contentType: "text/html", body: html })),
          traceFile,
        });
        Object.assign(r, { unit: u, n, run, side, profile, loadavg: os.loadavg()[0] });
        const { page } = s;
        if (!r.failed) {
          r.instances = await page.evaluate((sel) => document.querySelectorAll(`#stress ${sel}`).length, UNITS[u][2]);
          await browser.startTracing(page, { path: traceFile, categories: TRACE_CATEGORIES });
          r.probes = {};
          try {
            await probes(page, r.probes, "#stress");
            // The unit's interaction on its first copy.
            const kind = UNITS[u][3];
            if (kind && !(KINDS[kind].desktopOnly && profile === "phone")) {
              const found = (await discover(page, "/__stress", [kind])).filter((f) => f.kind === kind);
              if (found.length) {
                const { id } = found[0];
                for (const step of KINDS[kind].steps) {
                  const label = `${kind}.${step.name}`;
                  try { r.probes[label] = await playStep(s, kind, id, step, label); } catch (e) { r.probes[label] = { failed: e.message.split("\n")[0] }; await mark(page, `${label}:end`); break; }
                }
              }
            }
          } catch (e) { r.probeFailed = e.message.split("\n")[0]; }
          await browser.stopTracing();
          const t = readTrace(traceFile);
          for (const [k, v] of Object.entries(r.probes)) { const a = t.marks.get(`${k}:start`), b = t.marks.get(`${k}:end`); if (a && b && !v.failed) v.work = work(t, a, b); }
          fs.rmSync(traceFile, { force: true });
        }
        r.errors = errorCount(s.stats); r.errorList = errorList(s.stats);
        await s.context.close();
        results.push(r);
        const pr = r.probes ? Object.entries(r.probes).map(([k, v]) => (v.failed ? `${k} FAILED` : `${k} ${v.shown | 0}ms/${v.work?.styleMs}ms/${v.work?.styleEls}el`)).join(" · ") : "";
        console.log(`${profile} ${side} run ${run} ${u}@${n} (${r.instances}): ${r.failed ? `FAILED ${r.failed}` : `tbt ${r.tbt | 0} long ${r.longest | 0} ctl ${r.controllers} act ${r.actions} style ${r.work?.styleMs}ms/${r.work?.styleEls}el layout ${r.work?.layoutMs} script ${r.work?.scriptMs} · ${pr}`} errs ${r.errors}`);
        if (r.errorList.length) console.log("   ", r.errorList.join("\n    "));
      }
      fs.writeFileSync(out, JSON.stringify(results, null, 1));
    }
  }
  await browser.close();
}

// ---------------------------------------------------------------------------------------------
// Kit: static weight and runtime wiring.
async function modeKit() {
  const out = opt("out") || `${RESULTS}/kit.json`;
  const result = { css: {}, js: {}, closure: {}, pages: {}, units: {} };
  // JS modules as served (fingerprinted) and their import closure.
  const jsRoot = `${KIT}/app/javascript/lostcoords/ui`;
  const files = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") && files.push(p); } };
  walk(jsRoot);
  const mod = (p) => p.replace(`${KIT}/app/javascript/`, "").replace(/\.js$/, "");
  const imports = new Map();
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    result.js[mod(f)] = { bytes: src.length, gzip: zlib.gzipSync(src).length };
    imports.set(mod(f), [...src.matchAll(/^import .* from "([^"]+)"/gm)].map((m) => m[1]).filter((x) => x.startsWith("lostcoords/")));
  }
  for (const m of imports.keys()) {
    if (!m.includes("/controllers/")) continue;
    const seen = new Set(); const stack = [m];
    while (stack.length) { const x = stack.pop(); if (seen.has(x)) continue; seen.add(x); stack.push(...(imports.get(x) || [])); }
    result.closure[m] = { modules: seen.size, bytes: [...seen].reduce((s, x) => s + (result.js[x]?.bytes || 0), 0), gzip: [...seen].reduce((s, x) => s + (result.js[x]?.gzip || 0), 0) };
  }
  const browser = await launch();
  // Built CSS per component, from the docs export's stylesheet (kit rules only: lc- classes).
  {
    const s = await newSample(browser, "desktop", BASE);
    await s.page.goto(`${BASE}/blocks/application_header/preview`, { waitUntil: "load" });
    result.css = await s.page.evaluate(() => {
      const by = {};
      const visit = (rules) => {
        for (const rule of rules) {
          if (rule.cssRules?.length && !(rule instanceof CSSStyleRule)) { visit(rule.cssRules); continue; }
          if (!(rule instanceof CSSStyleRule)) continue;
          const text = rule.cssText;
          const m = rule.selectorText.match(/\.lc-([a-z0-9]+(?:-[a-z0-9]+)*?)(?:--|__|\b(?!-))/);
          const key = m ? m[1] : /\[data-slot/.test(rule.selectorText) ? "(data-slot only)" : null;
          if (!key) { const b = (by["(non-lc)"] ||= { bytes: 0, rules: 0, selectors: 0, has: 0 }); b.bytes += text.length; b.rules++; continue; }
          const b = (by[key] ||= { bytes: 0, rules: 0, selectors: 0, has: 0 });
          b.bytes += text.length; b.rules++;
          b.selectors += rule.selectorText.split(",").length;
          b.has += (rule.selectorText.match(/:has\(/g) || []).length;
          if (rule.cssRules?.length) visit(rule.cssRules);
        }
      };
      for (const sheet of document.styleSheets) try { visit(sheet.cssRules); } catch {}
      return by;
    });
    await s.context.close();
  }
  const wiring = async (url, extraInit) => {
    const s = await newSample(browser, "desktop", BASE, { wiring: true });
    if (extraInit) await extraInit(s);
    await s.page.goto(url, { waitUntil: "load" });
    await ready(s.page);
    await s.page.waitForTimeout(800);
    const w = await s.page.evaluate(() => ({
      ...window.__wiring,
      controllers: (window.Stimulus?.controllers || []).reduce((m, c) => ((m[c.identifier] = (m[c.identifier] || 0) + 1), m), {}),
      actions: [...document.querySelectorAll("[data-action]")].reduce((m, el) => { for (const a of el.dataset.action.split(/\s+/).filter(Boolean)) { const k = a.replace(/^.*->/, "").replace(/#.*/, ""); m[k] = (m[k] || 0) + 1; } return m; }, {}),
    }));
    for (const k of Object.keys(w.listeners)) if (!w.listeners[k]) delete w.listeners[k];
    for (const k of Object.keys(w.observers)) if (!w.observers[k]) delete w.observers[k];
    await s.context.close();
    return w;
  };
  for (const p of PAGES) { result.pages[p] = await wiring(BASE + p); console.log(`wiring ${p}`); }
  const helper = await browser.newPage();
  for (const u of Object.keys(UNITS).filter((u) => !UNIT_FILTER || UNIT_FILTER.includes(u))) {
    result.units[u] = {};
    for (const n of [1, 60]) {
      const html = await stressHtml(helper, BASE, u, n);
      result.units[u][n] = await wiring(`${BASE}/__stress/${u}/${n}`, (s) => s.page.route((url) => url.pathname.startsWith("/__stress/"), (route) => route.fulfill({ contentType: "text/html", body: html })));
    }
    console.log(`wiring unit ${u}`);
  }
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(result, null, 1));
  console.log(`wrote ${out}`);
}

// ---------------------------------------------------------------------------------------------
// Trace: one profiled load or step, with what filled its tasks.
async function modeTrace() {
  const [target, stepName = "load"] = REST;
  const profile = opt("profile", "phone");
  const browser = await launch();
  const prefix = opt("out") || `/tmp/lcui-perf/work/trace-${target.replace(/\W+/g, "_")}-${stepName.replace(/\W+/g, "_")}-${profile}`;
  const categories = [...TRACE_CATEGORIES, "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.stack", "disabled-by-default-devtools.timeline.invalidationTracking", ...(flag("selectors") ? ["disabled-by-default-blink.debug"] : [])];
  let s, pathname;
  const unit = target.match(/^unit:([\w-]+)@(\d+)$/);
  s = await newSample(browser, profile, BASE);
  if (unit) {
    const helper = await browser.newPage();
    const html = await stressHtml(helper, BASE, unit[1], Number(unit[2]));
    await helper.close();
    await s.page.route((url) => url.pathname.startsWith("/__stress/"), (route) => route.fulfill({ contentType: "text/html", body: html }));
    pathname = `/__stress/${unit[1]}/${unit[2]}`;
  } else pathname = target;
  const { page, cdp } = s;
  const startProfile = async () => { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 100 }); await cdp.send("Profiler.start"); };
  if (stepName === "load") { await browser.startTracing(page, { path: `${prefix}.json`, categories }); await startProfile(); }
  await page.goto(BASE + pathname, { waitUntil: "load" });
  await ready(page);
  await page.waitForTimeout(800);
  await quiet(page, 500);
  if (stepName !== "load") {
    const [kindN, ...rest] = stepName.split(".");
    const [kind, nth = "0"] = kindN.split("#");
    const found = (await discover(page, unit ? "/__stress" : pathname, [kind])).filter((f) => f.kind === kind);
    const id = found[Number(nth)]?.id;
    if (!id) throw new Error(`no ${kind} on ${pathname}`);
    const want = rest.join(".") || KINDS[kind].steps[0].name;
    for (const step of KINDS[kind].steps) {
      if (step.name === want) { await quiet(page, 300); await browser.startTracing(page, { path: `${prefix}.json`, categories }); await startProfile(); }
      const r = await playStep(s, kind, id, step, `${kind}.${step.name}`);
      if (step.name === want) { console.log(JSON.stringify(r)); break; }
    }
  }
  const { profile: cpu } = await cdp.send("Profiler.stop");
  await browser.stopTracing();
  fs.writeFileSync(`${prefix}.cpuprofile`, JSON.stringify(cpu));
  await browser.close();
  summarizeTrace(`${prefix}.json`, cpu);
  console.log(`trace ${prefix}.json, profile ${prefix}.cpuprofile`);
}

function summarizeTrace(file, cpu) {
  const t = readTrace(file);
  const xs = t.onMain.filter((e) => e.ph === "X").sort((a, b) => a.ts - b.ts);
  const tasks = xs.filter((e) => e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask").filter((e) => e.dur >= 4000).sort((a, b) => b.dur - a.dur).slice(0, 8);
  const label = (e) => {
    const d = e.args?.data ?? e.args?.beginData ?? {};
    if (["FunctionCall", "EvaluateScript", "v8.callFunction", "v8.evaluateModule"].includes(e.name)) return `${e.name} ${(d.url || "").split("/").pop().replace(/-[0-9a-f]{8}\.js/, "")}:${d.functionName || ""}`;
    if (e.name === "EventDispatch") return `EventDispatch ${d.type}`;
    return e.name;
  };
  const WANT = new Set(["FunctionCall", "EvaluateScript", "v8.evaluateModule", "EventDispatch", "UpdateLayoutTree", "Layout", "Paint", "PrePaint", "ParseHTML", "HitTest", "Layerize", "MajorGC", "MinorGC", "FireAnimationFrame", "TimerFire", "RunMicrotasks", "IntersectionObserverController::computeIntersections", "ResizeObserverController::deliverObservations"]);
  const t0 = xs[0]?.ts ?? 0;
  console.log("busiest tasks:");
  for (const task of tasks) {
    const inside = xs.filter((e) => e !== task && e.ts >= task.ts && e.ts + e.dur <= task.ts + task.dur + 1);
    const parts = new Map();
    for (const e of inside) {
      if (!WANT.has(e.name)) continue;
      const k = label(e); const p = parts.get(k) ?? { ms: 0, n: 0, els: 0 };
      p.ms += e.dur / 1000; p.n++; if (e.name === "UpdateLayoutTree") p.els += e.args?.elementCount ?? 0; parts.set(k, p);
    }
    console.log(`  +${((task.ts - t0) / 1000).toFixed(0)} ms: ${(task.dur / 1000).toFixed(1)} ms`);
    for (const [k, p] of [...parts].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8)) if (p.ms >= 0.5) console.log(`      ${p.ms.toFixed(1).padStart(6)}  ${k}${p.n > 1 ? ` ×${p.n}` : ""}${p.els ? ` (${p.els} elements)` : ""}`);
  }
  // Style invalidation reasons (what scheduled the recalcs).
  const inv = new Map();
  for (const e of t.onMain) {
    if (!/StyleInvalidator|StyleRecalcInvalidationTracking|ScheduleStyleInvalidationTracking/.test(e.name)) continue;
    const d = e.args?.data ?? {};
    const k = `${e.name} ${d.reason || ""} ${d.invalidatedSelectorId || d.changedClass || d.changedAttribute || d.changedId || d.changedPseudo || ""}`.trim();
    inv.set(k, (inv.get(k) || 0) + 1);
  }
  if (inv.size) { console.log("invalidations (count):"); for (const [k, v] of [...inv].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(`  ${String(v).padStart(6)}  ${k.slice(0, 150)}`); }
  const stats = t.events.filter((e) => e.name === "SelectorStats");
  if (stats.length) {
    const sel = new Map();
    for (const e of stats) for (const x of e.args?.selector_stats?.selector_timings ?? []) {
      const v = sel.get(x.selector) ?? { us: 0, match: 0, attempts: 0, fast: 0 };
      v.us += x["elapsed (us)"]; v.match += x.match_count; v.attempts += x.match_attempts; v.fast += x.fast_reject_count ?? 0; sel.set(x.selector, v);
    }
    console.log("costliest selectors:");
    for (const [k, v] of [...sel].sort((a, b) => b[1].us - a[1].us).slice(0, 20)) console.log(`  ${(v.us / 1000).toFixed(2).padStart(7)} ms  ${String(v.attempts).padStart(7)} tries ${String(v.match).padStart(6)} match  ${k.slice(0, 150)}`);
  }
  if (cpu) {
    const byId = new Map(cpu.nodes.map((n) => [n.id, n]));
    const parent = new Map(); for (const n of cpu.nodes) for (const c of n.children || []) parent.set(c, n.id);
    const total = new Map(), self = new Map();
    const key = (f) => `${f.functionName || "(anon)"} ${f.url.split("/").pop().split("?")[0].replace(/-[0-9a-f]{8}\.js$/, "")}:${f.lineNumber + 1}`;
    cpu.samples.forEach((id, i) => {
      const dt = (cpu.timeDeltas[i] || 0) / 1000; const seen = new Set();
      for (let at = id, depth = 0; at && depth < 300; at = parent.get(at), depth++) {
        const f = byId.get(at).callFrame; if (!f.url) { if (depth === 0) { const k = f.functionName || "(native)"; self.set(k, (self.get(k) || 0) + dt); } continue; }
        const k = key(f); if (depth === 0) self.set(k, (self.get(k) || 0) + dt);
        if (seen.has(k)) continue; seen.add(k); total.set(k, (total.get(k) || 0) + dt);
      }
    });
    console.log("JS inclusive ms (self):");
    for (const [k, v] of [...total].sort((a, b) => b[1] - a[1]).slice(0, 18)) console.log(`  ${v.toFixed(1).padStart(7)} (${(self.get(k) || 0).toFixed(1)})  ${k}`);
    console.log("self ms:");
    for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${v.toFixed(1).padStart(7)}  ${k}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Report: tables from the results.
function modeReport() {
  const out = opt("out") || "/tmp/lcui-perf/results/tables.md";
  const med = (xs) => { const v = xs.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b); return v.length ? { m: v[Math.floor((v.length - 1) / 2)], lo: v[0], hi: v.at(-1), n: v.length } : null; };
  const f = (s, d = 0) => (s ? `${s.m.toFixed(d)} [${s.lo.toFixed(d)}–${s.hi.toFixed(d)}]` : "–");
  const fm = (s, d = 0) => (s ? s.m.toFixed(d) : "–");
  const readAll = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null);
  // The ranking tables use side A; an A/B run's B side goes to the A → B tables.
  const read = (p) => { const d = readAll(p); return Array.isArray(d) ? d.filter((r) => (r.side ?? "A") === "A") : d; };
  let md = abTables(readAll, med, f) + componentRanking(read);
  for (const profile of profileNames) {
    const load = read(`${RESULTS}/load-${profile}.json`);
    if (load) {
      const pages = [...new Set(load.map((r) => r.page))];
      const base = load.filter((r) => r.page === "/components/skip_link" && !r.failed);
      const baseStyle = med(base.map((r) => r.work?.styleMs))?.m ?? 0, baseScript = med(base.map((r) => r.work?.scriptMs))?.m ?? 0;
      const rows = pages.map((p) => {
        const rs = load.filter((r) => r.page === p && !r.failed);
        const g = (k) => med(rs.map((r) => k.split(".").reduce((o, x) => o?.[x], r)));
        return { p, n: rs.length, fail: load.filter((r) => r.page === p && r.failed).length, errs: rs.reduce((s, r) => s + r.errors, 0), fcp: g("fcp"), tbt: g("tbt"), longest: g("longest"), dom: g("dom"), ctl: g("controllers"), act: g("actions"), style: g("work.styleMs"), styleN: g("work.styleN"), els: g("work.styleEls"), layout: g("work.layoutMs"), script: g("work.scriptMs"), task: med(rs.map((r) => r.work ? r.work.styleMs + r.work.layoutMs + r.work.scriptMs + r.work.parseMs : NaN)), ins: g("probes.insert.work.styleEls"), kit: g("probes.insertKit.work.styleEls"), kitMs: g("probes.insertKit.work.styleMs"), theme: g("probes.theme.work.styleMs") };
      }).sort((a, b) => (b.task?.m ?? 0) - (a.task?.m ?? 0));
      md += `\n### Load, ${profile} (median [range] of ${new Set(load.map((r) => r.run)).size} cold runs; ms; sorted by main-thread work = style + layout + script + parse, from the trace; Δ vs skip_link: style ${baseStyle.toFixed(0)}, script ${baseScript.toFixed(0)})\n\n`;
      md += "| page | main-thread work ms | FCP | TBT | longest | DOM | ctrl | actions | style ms | recalcs | style elements | layout ms | script ms | insert div: elements | insert kit markup: ms / elements | theme flip style ms | errors |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n";
      for (const r of rows) md += `| ${r.p} | ${f(r.task)} | ${fm(r.fcp)} | ${f(r.tbt)} | ${fm(r.longest)} | ${fm(r.dom)} | ${fm(r.ctl)} | ${fm(r.act)} | ${f(r.style, 1)} | ${fm(r.styleN)} | ${fm(r.els)} | ${f(r.layout, 1)} | ${f(r.script, 1)} | ${fm(r.ins)} | ${fm(r.kitMs, 1)} / ${fm(r.kit)} | ${f(r.theme, 1)} | ${r.errs}${r.fail ? ` (${r.fail} failed)` : ""} |\n`;
    }
    const ix = read(`${RESULTS}/interact-${profile}.json`);
    if (ix) {
      const by = new Map();
      for (const r of ix) for (const [label, v] of Object.entries(r.steps || {})) {
        const key = `${r.page} ${label}`; if (!by.has(key)) by.set(key, []); by.get(key).push(v);
      }
      const rows = [...by].map(([k, vs]) => {
        const ok = vs.filter((v) => !v.failed);
        const g = (key) => med(ok.map((v) => key.split(".").reduce((o, x) => o?.[x], v)));
        return { k, n: ok.length, fail: vs.length - ok.length, failMsg: vs.find((v) => v.failed)?.failed, proc: g("proc"), pres: g("pres"), delay: g("delay"), shown: g("shown"), settled: g("settled"), inp: g("inp"), tbt: g("tbt"), longest: g("longest"), style: g("work.styleMs"), els: g("work.styleEls"), layout: g("work.layoutMs"), script: g("work.scriptMs"), worst: ok.map((v) => v.worstEvent).filter(Boolean)[0] };
      }).sort((a, b) => (b.inp?.m ?? 0) - (a.inp?.m ?? 0) || (b.shown?.m ?? 0) - (a.shown?.m ?? 0));
      const errs = ix.reduce((s, r) => s + (r.errors || 0), 0);
      md += `\n### Interactions, ${profile} (median [range]; ms; sorted by INP then shown; ${errs} errors over ${ix.length} page runs)\n\n`;
      md += "| page step | INP | INP delay / proc / pres | shown | settled | TBT | longest | style ms | style elements | layout ms | script ms | n |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n";
      for (const r of rows) md += `| ${r.k} | ${f(r.inp)} | ${fm(r.delay)} / ${fm(r.proc)} / ${fm(r.pres)} | ${f(r.shown)} | ${fm(r.settled)} | ${fm(r.tbt)} | ${fm(r.longest)} | ${f(r.style, 1)} | ${fm(r.els)} | ${fm(r.layout, 1)} | ${fm(r.script, 1)} | ${r.n}${r.fail ? ` (${r.fail} failed: ${r.failMsg?.slice(0, 50)})` : ""} |\n`;
    }
    const st = read(`${RESULTS}/stress-${profile}.json`);
    if (st) {
      const units = [...new Set(st.map((r) => r.unit))];
      const ns = [...new Set(st.map((r) => r.n))].sort((a, b) => a - b);
      const lo = ns[0], hi = ns.at(-1);
      const rows = units.map((u) => {
        // A path: "a.b.c", or an array when a key has a dot (probe names such as "menu.open").
        const at = (n, k) => med(st.filter((r) => r.unit === u && r.n === n && !r.failed).map((r) => (Array.isArray(k) ? k : k.split(".")).reduce((o, x) => o?.[x], r)));
        const inst = (n) => at(n, "instances")?.m ?? n;
        const per = (k) => { const a = at(lo, k), b = at(hi, k); return a && b ? (b.m - a.m) / Math.max(1, inst(hi) - inst(lo)) : null; };
        const kind = UNITS[u]?.[3];
        const probe = Object.keys(st.find((r) => r.unit === u && r.probes)?.probes || {}).filter((k) => !["insert", "insertKit", "theme"].includes(k));
        const fails = st.filter((r) => r.unit === u && (r.failed || Object.values(r.probes || {}).some((v) => v.failed))).length;
        const sumAt = (n) => med(st.filter((r) => r.unit === u && r.n === n && !r.failed && r.work).map((r) => r.work.styleMs + r.work.layoutMs + r.work.scriptMs + r.work.parseMs));
        const task = sumAt(hi), taskLo = sumAt(lo);
        return { u, kind, inst: inst(hi), instLo: inst(lo), task, taskLo, perTask: task && taskLo ? (task.m - taskLo.m) / Math.max(1, inst(hi) - inst(lo)) : null, perStyle: per("work.styleMs"), perScript: per("work.scriptMs"), perLayout: per("work.layoutMs"), tbt: at(hi, "tbt"), ctl: at(hi, "controllers"), act: at(hi, "actions"),
          kitLo: at(lo, "probes.insertKit.work.styleMs"), kitHi: at(hi, "probes.insertKit.work.styleMs"), kitEls: at(hi, "probes.insertKit.work.styleEls"),
          insLo: at(lo, "probes.insert.work.styleMs"), insHi: at(hi, "probes.insert.work.styleMs"), insEls: at(hi, "probes.insert.work.styleEls"),
          themeLo: at(lo, "probes.theme.work.styleMs"), themeHi: at(hi, "probes.theme.work.styleMs"),
          ix: probe.map((k) => `${k} ${fm(at(lo, ["probes", k, "inp"]))}→${fm(at(hi, ["probes", k, "inp"]))} inp (proc ${fm(at(lo, ["probes", k, "proc"]))}→${fm(at(hi, ["probes", k, "proc"]))}), ${fm(at(lo, ["probes", k, "shown"]))}→${fm(at(hi, ["probes", k, "shown"]))} shown, ${fm(at(lo, ["probes", k, "work", "styleEls"]))}→${fm(at(hi, ["probes", k, "work", "styleEls"]))} el`).join("; "), fails };
      }).sort((a, b) => (b.perTask ?? 0) - (a.perTask ?? 0));
      md += `\n### Scaling, ${profile} (N copies of one example, bare page; medians of ${new Set(st.map((r) => r.run)).size} runs; per-instance = (N=${hi} − N=${lo}) / Δinstances, in µs)\n\n`;
      md += `| unit | instances @${hi} | load work ms @${lo}→@${hi} | µs/instance: work | style | script | layout | TBT @${hi} | ctrl @${hi} | actions @${hi} | insert div style ms @${lo}→@${hi} (elements @${hi}) | insert kit markup style ms @${lo}→@${hi} (elements @${hi}) | theme restyle ms @${lo}→@${hi} | interaction @${lo}→@${hi} | failures |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
      const us = (x) => (x == null ? "–" : (x * 1000).toFixed(0));
      for (const r of rows) md += `| ${r.u} | ${r.inst} | ${fm(r.taskLo)}→${fm(r.task)} | ${us(r.perTask)} | ${us(r.perStyle)} | ${us(r.perScript)} | ${us(r.perLayout)} | ${fm(r.tbt)} | ${fm(r.ctl)} | ${fm(r.act)} | ${fm(r.insLo, 1)}→${fm(r.insHi, 1)} (${fm(r.insEls)}) | ${fm(r.kitLo, 1)}→${fm(r.kitHi, 1)} (${fm(r.kitEls)}) | ${fm(r.themeLo, 1)}→${fm(r.themeHi, 1)} | ${r.ix || "–"} | ${r.fails} |\n`;
    }
  }
  const kit = read(`${RESULTS}/kit.json`);
  if (kit) {
    md += "\n### Kit weight: built CSS per component (bytes of rule text in the docs export's sheet)\n\n| component | bytes | rules | selectors | :has() |\n|---|---|---|---|---|\n";
    for (const [k, v] of Object.entries(kit.css).sort((a, b) => b[1].bytes - a[1].bytes)) md += `| ${k} | ${v.bytes} | ${v.rules} | ${v.selectors ?? "–"} | ${v.has ?? "–"} |\n`;
    md += "\n### Kit weight: controllers with their import closure (source bytes, gzip)\n\n| controller | modules | bytes | gzip |\n|---|---|---|---|\n";
    for (const [k, v] of Object.entries(kit.closure).sort((a, b) => b[1].bytes - a[1].bytes)) md += `| ${k.replace("lostcoords/ui/controllers/", "")} | ${v.modules} | ${v.bytes} | ${v.gzip} |\n`;
    md += "\n### Runtime wiring per stress unit (N=1 → N=60): controllers, element listeners, document/window listeners, observers\n\n| unit | controllers | element listeners | document/window listeners | observers |\n|---|---|---|---|---|\n";
    const sum = (o, pred) => Object.entries(o || {}).filter(([k]) => pred(k)).reduce((s, [, v]) => s + v, 0);
    for (const [u, v] of Object.entries(kit.units)) {
      const a = v[1], b = v[60];
      const c = (w) => Object.values(w.controllers).reduce((s, x) => s + x, 0);
      const el = (w) => sum(w.listeners, (k) => k.startsWith("element"));
      const dw = (w) => sum(w.listeners, (k) => /^(document|window|visualViewport|media) /.test(k));
      const ob = (w) => sum(w.observers, () => true);
      const growth = (w0, w1) => Object.entries(w1.listeners).filter(([k]) => /^(document|window|visualViewport|media) /.test(k) && (w1.listeners[k] || 0) > (w0.listeners[k] || 0)).map(([k, x]) => `${k} ${w0.listeners[k] || 0}→${x}`).join(", ");
      const obGrowth = Object.entries(b.observers).filter(([k, x]) => x > (a.observers[k] || 0)).map(([k, x]) => `${k} ${a.observers[k] || 0}→${x}`).join(", ");
      md += `| ${u} | ${c(a)}→${c(b)} | ${el(a)}→${el(b)} | ${dw(a)}→${dw(b)}${growth(a, b) ? ` (${growth(a, b)})` : ""} | ${ob(a)}→${ob(b)}${obGrowth ? ` (${obGrowth})` : ""} |\n`;
    }
  }
  fs.writeFileSync(out, md);
  console.log(`wrote ${out}`);
}

// A → B tables for results that have a side B: per page (load), step (interact) and unit@N (stress).
function abTables(readAll, med, f) {
  let md = "";
  const row = (label, a, b, d = 0) => {
    if (!a || !b) return "";
    const overlap = !(b.hi < a.lo || b.lo > a.hi);
    return `| ${label} | ${f(a, d)} | ${f(b, d)} | ${(b.m - a.m >= 0 ? "+" : "") + (b.m - a.m).toFixed(d)}${overlap ? " (ranges overlap)" : ""} |\n`;
  };
  for (const profile of profileNames) {
    for (const [mode, keyOf, metrics] of [
      ["load", (r) => [[r.page, r]], [["work ms", (r) => r.work && r.work.styleMs + r.work.layoutMs + r.work.scriptMs + r.work.parseMs], ["style ms", (r) => r.work?.styleMs], ["style elements", (r) => r.work?.styleEls], ["TBT", (r) => r.tbt], ["insertKit style ms", (r) => r.probes?.insertKit?.work?.styleMs], ["theme style ms", (r) => r.probes?.theme?.work?.styleMs]]],
      ["interact", (r) => Object.entries(r.steps || {}).map(([k, v]) => [`${r.page} ${k}`, v]), [["INP", (v) => v.inp], ["proc", (v) => v.proc], ["shown", (v) => v.shown], ["style ms", (v) => v.work?.styleMs], ["style elements", (v) => v.work?.styleEls]]],
      ["stress", (r) => [[`${r.unit}@${r.n}`, r], ...Object.entries(r.probes || {}).map(([k, v]) => [`${r.unit}@${r.n} ${k}`, v])], [["work ms", (r) => r.work && r.work.styleMs + r.work.layoutMs + r.work.scriptMs + r.work.parseMs], ["style ms", (r) => r.work?.styleMs], ["style elements", (r) => r.work?.styleEls], ["INP", (r) => r.inp], ["proc", (r) => r.proc]]],
    ]) {
      const d = readAll(`${RESULTS}/${mode}-${profile}.json`);
      if (!Array.isArray(d) || !d.some((r) => r.side === "B")) continue;
      const by = new Map();
      for (const r of d) { if (r.failed) continue; for (const [key, v] of keyOf(r)) { if (v?.failed) continue; const e = by.get(key) ?? { A: [], B: [] }; e[r.side].push(v); by.set(key, e); } }
      const pairs = Math.min(...[...by.values()].map((e) => Math.min(e.A.length, e.B.length)));
      const errs = (side) => d.filter((r) => r.side === side).reduce((s, r) => s + (r.errors || 0), 0);
      md += `\n### A → B, ${mode}, ${profile} (median [range], ${pairs} pairs; errors A ${errs("A")}, B ${errs("B")})\n\n| what | A | B | Δ |\n|---|---|---|---|\n`;
      for (const [key, e] of [...by].sort()) for (const [name, fn] of metrics) md += row(`${key} ${name}`, med(e.A.map(fn)), med(e.B.map(fn)), /ms/.test(name) ? 1 : 0);
    }
  }
  return md;
}

// Components: their docs page, their stress units and the interaction steps (on their page) that are theirs.
const COMPONENTS = [
  ["emoji picker", "emoji", ["emoji-picker"], /^emoji-/],
  ["dialog / sheet", "dialog", ["dialog"], /^dialog-/],
  ["search", "search", [], /^search-/],
  ["menu", "menu", ["menu"], /^menu-/],
  ["button (split, icon, menu trigger)", "button", ["button", "icon-button", "split-button"], /^menu-/],
  ["popover", "popover", ["popover"], /^popover-/],
  ["tooltip", "tooltip", ["tooltip", "toggle-icon"], /^tooltip/],
  ["tabs", "tabs", ["tabs"], /^tab-/],
  ["toggle group (segment)", "toggle_group", ["toggle-group"], /^(segment|choice)-/],
  ["nav list", "nav_list", ["nav-list"], /^nav-/],
  ["toc", "toc", [], /^toc-/],
  ["collapsible", "collapsible", ["collapsible"], /^collapsible-/],
  ["copy button", "copy_button", ["copy"], /^copy-/],
  ["toast", "toast", [], /^toast-/],
  ["toggle", "toggle", ["toggle-chip"], /^toggle-/],
  ["list group (rows, choices, row links)", "list_group", ["list-settings", "list-choice", "row-link"], /^(toggle|collapsible|choice|hover)-/],
  ["card", "card", ["card", "card-linked", "card-form"], /^(hover|type)-/],
  ["field / file drop", "field", ["field"], /^(toggle|choice|type)-/],
  ["input", "input", ["input"], /^type-/],
  ["textarea", "textarea", ["textarea"], /^type-/],
  ["select", "select", ["select"], /^select-/],
  ["checkbox", "checkbox", ["checkbox"], /^choice-/],
  ["radio", "radio", ["radio"], /^choice-/],
  ["switch", "switch", ["switch"], /^choice-/],
  ["avatar", "avatar", ["avatar"], null],
  ["badge", "badge", ["badge"], null],
  ["icon badge", "icon_badge", ["icon-badge"], null],
  ["alert", "alert", ["alert"], null],
  ["link", "link", ["link"], null],
  ["table", "table", ["table"], null],
  ["skeleton", "skeleton", ["skeleton"], null],
  ["empty state", "empty_state", ["empty-state"], null],
  ["description list", "description_list", ["description-list"], null],
  ["breadcrumb", "breadcrumb", ["breadcrumb"], null],
  ["pager", "pager", ["pager"], null],
  ["dock", "dock", [], /^(menu|nav)-/],
  ["app header", "app_header", [], /^nav-/],
  ["docs shell", "docs_shell", [], /^(nav|collapsible)-/],
  ["glass", "glass", [], null],
  ["spinner", "spinner", [], null],
];
// Measured steps that are not the component's cost (see ranking.md): left out of its interaction rank.
// Load costs that are not the component's: flagged in the ranking.
const LOAD_ARTIFACTS = {
  avatar: "its examples' Japanese initials (山田) pay the first-CJK-glyph font fallback in the page's first layout",
};
const ARTIFACTS = {
  "/components/collapsible collapsible-1.open": "the page's first 日本語 glyphs at that weight (font fallback), not the collapsible",
};

function componentRanking(read) {
  const med = (xs) => { const v = xs.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
  const n0 = (x, d = 0) => (x == null ? "–" : x.toFixed(d));
  let md = "";
  for (const profile of profileNames) {
    const load = read(`${RESULTS}/load-${profile}.json`) || [], ix = read(`${RESULTS}/interact-${profile}.json`) || [], st = read(`${RESULTS}/stress-${profile}.json`) || [];
    const work = (r) => (r.work ? r.work.styleMs + r.work.layoutMs + r.work.scriptMs + r.work.parseMs : NaN);
    const pageWork = (id) => med(load.filter((r) => r.page === `/components/${id}` && !r.failed).map(work));
    const baseline = pageWork("skip_link") ?? 0;
    const ns = [...new Set(st.map((r) => r.n))].sort((a, b) => a - b), lo = ns[0], hi = ns.at(-1);
    const unitAt = (u, n, f) => med(st.filter((r) => r.unit === u && r.n === n && !r.failed).map(f));
    const rows = COMPONENTS.map(([name, pageId, units, steps]) => {
      const abs = pageWork(pageId); 
      let per = null, perUnit = null, at180 = null;
      for (const u of units) {
        const a = unitAt(u, lo, work), b = unitAt(u, hi, work), ia = unitAt(u, lo, (r) => r.instances), ib = unitAt(u, hi, (r) => r.instances);
        if (a == null || b == null) continue;
        const x = ((b - a) / Math.max(1, ib - ia)) * 1000;
        if (per == null || x > per) { per = x; perUnit = u; at180 = b; }
      }
      let worst = null;
      if (steps) {
        const by = new Map();
        for (const r of ix.filter((r) => r.page === `/components/${pageId}`)) for (const [label, v] of Object.entries(r.steps || {})) {
          if (v.failed || !steps.test(label) || ARTIFACTS[`${r.page} ${label}`]) continue;
          if (!by.has(label)) by.set(label, []); by.get(label).push(v);
        }
        for (const [label, vs] of by) {
          const w = { label, inp: med(vs.map((v) => v.inp)), proc: med(vs.map((v) => v.proc)), shown: med(vs.map((v) => v.shown)), els: med(vs.map((v) => v.work?.styleEls)) };
          if (!worst || w.inp > worst.inp || (w.inp === worst.inp && w.proc > worst.proc)) worst = w;
        }
      }
      return { name, abs: abs == null ? null : abs - baseline, per, perUnit, at180, worst };
    });
    const flagged = COMPONENTS.filter((c) => LOAD_ARTIFACTS[c[1]]).map((c) => `† ${c[0]}: ${LOAD_ARTIFACTS[c[1]]}.`);
    const rank = (key) => { const sorted = rows.filter((r) => key(r) != null).sort((a, b) => key(b) - key(a)); return (r) => (key(r) == null ? null : sorted.indexOf(r) + 1); };
    const rAbs = rank((r) => r.abs), rPer = rank((r) => r.per), rIx = rank((r) => r.worst?.inp ?? null);
    for (const r of rows) { r.ranks = [rAbs(r), rPer(r), rIx(r)]; const got = r.ranks.filter((x) => x != null); r.best = Math.min(...got); r.mean = got.reduce((s, x) => s + x, 0) / got.length; }
    rows.sort((a, b) => a.best - b.best || a.mean - b.mean);
    md += `\n### Component ranking, ${profile} (medians; rank 1 = costliest; sorted by its best rank)\n\n`;
    md += `Absolute: its docs page's load work (style + layout + script + parse) minus skip_link's (${n0(baseline)} ms), so the examples on the page. Per instance: µs of load work per instance from the stress pages, N=${lo}→${hi} (the costliest of its units). Interaction: its worst step by INP on its page, with the handlers' share (proc) and the elements restyled.\n\n`;
    md += "| component | rank abs / per instance / interaction | absolute ms | µs per instance (unit) | load work ms @" + hi + " copies | worst interaction: INP (proc) / shown, elements |\n|---|---|---|---|---|---|\n";
    for (const r of rows) md += `| ${r.name}${LOAD_ARTIFACTS[COMPONENTS.find((c) => c[0] === r.name)[1]] ? " †" : ""} | ${r.ranks.map((x) => x ?? "–").join(" / ")} | ${n0(r.abs)} | ${n0(r.per)}${r.perUnit ? ` (${r.perUnit})` : ""} | ${n0(r.at180)} | ${r.worst ? `${r.worst.label}: ${n0(r.worst.inp)} (${n0(r.worst.proc)}) / ${n0(r.worst.shown)}, ${n0(r.worst.els)} el` : "–"} |\n`;
    md += `\n${flagged.join(" ")} Interaction steps left out as not the component's: ${Object.entries(ARTIFACTS).map(([k, v]) => `${k} (${v})`).join("; ")}.\n`;
  }
  return md;
}

const MODES = { load: modeLoad, interact: modeInteract, stress: modeStress, kit: modeKit, trace: modeTrace, report: modeReport };
if (!MODES[MODE] || (MODE !== "report" && !BASE)) {
  console.error("usage: node components.mjs <load|interact|stress|kit|trace|report> <base-url> [options] (see the header)");
  process.exit(2);
}
fs.mkdirSync("/tmp/lcui-perf/work", { recursive: true });
await MODES[MODE]();
