// Interaction harness for sagyocafe: what a visitor waits for after the page has loaded.
//
// Usage:
//   node interact.mjs <base-url> <runs> <out.json>                one server, <runs> cold runs
//   node interact.mjs <A-url> <B-url> <pairs> <out-prefix> --ab    A/B: alternates A and B per run
// Options (anywhere after the positionals):
//   --only a,b      run only these interactions (setup steps they need still run, unmeasured)
//   --loaf          print the scripts in the long animation frames of each interaction
//   --trace <dir>   write a Chrome trace of each measured step (<dir>/<side>-<run>-<step>.json);
//                   read one with interact-trace.mjs. Tracing slows the page: never report its numbers.
//   --cpu <dir>     write a JS CPU profile of each measured step (<dir>/<side>-<run>-<step>.cpuprofile)
//                   and print its heaviest functions, inclusive, from the app's and the gem's scripts
//   --inject <file> add this script to every page as an init script (in --ab mode, to B only), to
//                   try an idea on a server before building it: A and B can be the same URL
//   --rewrite <m.mjs>  pass each HTML response (pages and Turbo visits) through the module's default
//                   export, (html, url) => html (in --ab mode, on B only), to try a markup change
//   --selectors     with --trace, add Blink's selector stats (much slower again: for ranking selectors)
//   HARNESS_PROFILE=desktop   1440x900 at 2x CPU (default: iPhone 13 at 4x CPU), as harness.mjs.
//
// One run = one fresh browser context (cold cache) with harness.mjs's GPU, device, CPU and network
// settings. It loads `/`, waits for the pins and 3 s, then plays a fixed sequence, each step on
// the page the previous one left (as a visitor would), waiting for the page to go quiet between:
//   searchOpen    tap the search bar: the dropdown is open with its rows
//   searchType    type "sh" (120 ms apart): the suggestions for "sh" are in (server answer included)
//   filtersOpen   tap the filter button: the dialog is open;     filtersClose: its ✕, closed
//   drawerOpen    tap ☰: the drawer is open
//   sheetDrag     phone: drag the sheet's handle from peek to half (touch events): settled at half,
//                 timed from the finger's lift; frameP95 is the frames while it moves
//   panelFold     desktop: fold the panel: folded and its slide done;  panelUnfold: back
//   quickFilter   tap the PC作業 pill: Turbo has rendered the filtered map
//   backFilter    history.back(): the unfiltered map is back
//   cardTap       tap the first result card: the place's h1 is in the sheet
//   placeTab      tap the place's 写真 tab: marked current and its scroll finished
//   back          history.back() from the place: the map's list is back
//   pinTap        tap a pin in view: its place's h1 is in the sheet
//
// Per interaction:
//   shown     ms from the input event's own timestamp (first pointerdown/touchstart/keydown) to the
//             first animation frame after the one in which the result first holds, so that frame's
//             rendering is included. Back has no input event: it counts from the history.back() call.
//   inp       the longest Event Timing entry with an interactionId (pointer down/up, click, key;
//             durationThreshold 16, so 0 = under 16 ms or no interaction, as for Back): input to the
//             next paint, as INP counts it; with web-vitals' split of the entries painted in that
//             frame into delay (input to handlers), proc (handlers) and pres (handlers to paint).
//   tbt / longest   long tasks from the input to quiet (blocking = each task over 50 ms).
//   settled   Turbo visits only: to the frame after turbo:load, which Turbo fires once the visit's
//             view transition has finished (shown is the first frame after turbo:render).
//   tResponse, tRender, tRendered   a Turbo visit's phases from the input: response in
//             (turbo:before-fetch-response), render begun (before-render), rendered (render). On
//             desktop the mouse's hover prefetches the link, whose response can land last.
//   server    ms from request to first byte, for the fetch the interaction makes (suggestions,
//             Turbo visits), from Resource Timing.
// Errors: page errors, failed requests (aborted fetches are counted apart: a search aborts the
// last query's by design) and HTTP >= 400.
// Output: a line per run, then per interaction median [range], ranked by median `shown`.
// Before an A/B, warm both servers (interact-work/warm.sh <port>). Other agents share the machine:
// check `uptime` and rerun when the load jumps (numbers double at a load of 40 on 12 cores).
// Round 2's baseline (:4650, 7 cold runs): /tmp/sagyo-perf/interact-final-{phone2,desktop}-A.json.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/Users/davafons/workspace/sagyocafe/package.json");
const { chromium, devices } = require("playwright");

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const positional = args.filter((a, i) => !a.startsWith("--") && !["--only", "--trace", "--cpu", "--inject", "--rewrite"].includes(args[i - 1]));
const AB = flag("--ab");
const [baseA, baseB] = AB ? positional : [positional[0], null];
const runs = Number(AB ? positional[2] : positional[1]) || 5;
const out = AB ? positional[3] : positional[2];
const only = option("--only")?.split(",");
const LOAF = flag("--loaf");
const TRACE = option("--trace");
const CPU_DIR = option("--cpu");
const INJECT = option("--inject") ? fs.readFileSync(option("--inject"), "utf8") : null;
const REWRITE = option("--rewrite") ? (await import(fs.realpathSync(option("--rewrite")))).default : null;

const DESKTOP = process.env.HARNESS_PROFILE === "desktop";
const CPU = DESKTOP ? 2 : 4;
const NET = DESKTOP
  ? { offline: false, latency: 20, downloadThroughput: (40 * 1024 * 1024) / 8, uploadThroughput: (10 * 1024 * 1024) / 8 }
  : { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 };
const DEVICE = DESKTOP ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false } : devices["iPhone 13"];
const QUERY = "sh";
const FILTER = "laptop";

const observe = () => {
  const ix = (window.__ix = { events: [], tasks: [], loaf: [], inputs: [], loads: 0, lastTask: 0 });
  // The map's tiles fill the default 250 entries within seconds.
  performance.setResourceTimingBufferSize(100000);
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) ix.events.push({ name: e.name, start: e.startTime, dur: e.duration, ps: e.processingStart, pe: e.processingEnd, id: e.interactionId });
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) { ix.tasks.push([e.startTime, e.duration]); ix.lastTask = Math.max(ix.lastTask, e.startTime + e.duration); }
  }).observe({ type: "longtask", buffered: true });
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) ix.loaf.push({ start: e.startTime, dur: e.duration, block: e.blockingDuration, render: e.renderStart ? e.startTime + e.duration - e.renderStart : 0, style: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0, scripts: e.scripts.map((s) => ({ dur: s.duration, fsl: s.forcedStyleAndLayoutDuration, src: `${s.invoker} ${(s.sourceURL || "").split("/").pop().split("-")[0]}:${s.sourceFunctionName}` })) });
    }).observe({ type: "long-animation-frame", buffered: true });
  } catch {}
  for (const type of ["pointerdown", "touchstart", "mousedown", "keydown", "touchend"])
    window.addEventListener(type, (e) => ix.inputs.push([type, e.timeStamp]), { capture: true, passive: true });
  window.addEventListener("turbo:load", () => ix.loads++);
  // When each phase of a Turbo visit happened (the last of each), for the visits' breakdown.
  ix.turbo = {};
  for (const type of ["turbo:click", "turbo:visit", "turbo:before-fetch-request", "turbo:before-fetch-response", "turbo:before-render", "turbo:render", "turbo:load"])
    document.addEventListener(type, () => (ix.turbo[type.slice(6)] = performance.now()), { capture: true });
};

async function newPage(browser, inject, rewrite) {
  const context = await browser.newContext({ ...DEVICE });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", NET);
  await page.addInitScript(observe);
  if (inject) await page.addInitScript(inject);
  if (rewrite)
    await page.route((url) => !url.pathname.startsWith("/assets/") && !/\.(json|png|svg|ico|webmanifest)$/.test(url.pathname), async (route) => {
      const response = await route.fetch();
      if (!/text\/html/.test(response.headers()["content-type"] || "")) return route.fulfill({ response });
      route.fulfill({ response, body: rewrite(await response.text(), route.request().url()) });
    });
  const stats = { errors: [], failed: [], aborted: 0, bad: [] };
  page.on("pageerror", (e) => stats.errors.push(e.message));
  page.on("requestfailed", (r) => (/ABORTED/.test(r.failure()?.errorText) ? stats.aborted++ : stats.failed.push(`${r.failure()?.errorText} ${r.url()}`)));
  page.on("response", (r) => { if (r.status() >= 400) stats.bad.push(`${r.status()} ${r.url()}`); });
  return { context, page, cdp, stats };
}

// Quiet: no long task for 500 ms, at least `min` ms after the start, at most 5 s.
const quiet = (page, min = 400) => page.evaluate(async (min) => {
  const from = performance.now();
  while (performance.now() - from < 5000) {
    await new Promise((r) => setTimeout(r, 100));
    const now = performance.now();
    if (now - from >= min && now - Math.max(window.__ix.lastTask, from) >= 500) return;
  }
}, min);

const arm = (page) => page.evaluate(() => { window.__ix.inputs = []; return (window.__ix.mark = performance.now()); });

// Waits in the page, checking once per animation frame, for `predicate` (a function body that
// gets `arg`) to hold, and returns the time of the next frame: the frame in which it first held
// has painted by then, however long its rendering took.
const until = (page, predicate, arg, timeout = 15000) =>
  page.evaluate(([predicate, arg, timeout]) => new Promise((resolve, reject) => {
    const holds = new Function("arg", predicate);
    const from = performance.now();
    const check = () => {
      let ok = false;
      try { ok = holds(arg); } catch {}
      if (ok) return requestAnimationFrame(() => resolve(performance.now()));
      if (performance.now() - from > timeout) return reject(new Error(`timed out waiting for: ${predicate.slice(0, 120)}`));
      requestAnimationFrame(check);
    };
    check();
  }), [predicate, arg, timeout]);

async function collect(page, done, { serverMatch, from = "first" } = {}) {
  await quiet(page);
  return page.evaluate(([done, serverMatch, from]) => {
    const ix = window.__ix;
    const starts = ix.inputs.filter(([type]) => type !== "touchend");
    // `from: "release"` times a drag from the finger's lift instead of its press.
    const t0 = (from === "release" ? ix.inputs.findLast(([type]) => type === "touchend") : starts[0])?.[1] ?? ix.mark;
    const first = starts[0]?.[1] ?? ix.mark;
    const events = ix.events.filter((e) => e.start >= first - 1);
    // The longest entry of an interaction (pointerdown/up, click, key: those with an interactionId),
    // as INP counts; hover events (pointerover…) and a history.back() have none.
    const worst = events.filter((e) => e.id).reduce((w, e) => (!w || e.dur > w.dur ? e : w), null);
    // INP's split, as web-vitals makes it: every entry painted in the worst one's frame, from the
    // earliest input to the first handler, then the handlers, then to the paint.
    const end = worst ? worst.start + worst.dur : 0;
    const group = worst ? events.filter((e) => Math.abs(e.start + e.dur - end) <= 8) : [];
    const start = Math.min(...group.map((e) => e.start)), ps = Math.min(...group.map((e) => e.ps)), pe = Math.max(...group.map((e) => e.pe));
    const tasks = ix.tasks.filter(([s]) => s >= first - 1);
    const r = {
      shown: done - t0,
      inp: worst ? worst.dur : 0,
      inpEvent: worst?.name,
      delay: worst ? ps - start : 0,
      proc: worst ? pe - ps : 0,
      pres: worst ? end - pe : 0,
      tbt: tasks.reduce((s, [, d]) => s + Math.max(0, d - 50), 0),
      longest: Math.max(0, ...tasks.map(([, d]) => d)),
      loaf: ix.loaf.filter((f) => f.start + f.dur >= first).sort((a, b) => b.dur - a.dur).slice(0, 3),
    };
    // A Turbo visit's phases, each from the input: response in, render begun, rendered, loaded.
    const t = ix.turbo;
    if (t.visit >= t0 && t["before-fetch-response"] >= t0) Object.assign(r, { tResponse: t["before-fetch-response"] - t0, tRender: (t["before-render"] ?? NaN) - t0, tRendered: (t.render ?? NaN) - t0, tLoad: (t.load ?? NaN) - t0 });
    if (serverMatch) {
      const hit = performance.getEntriesByType("resource").filter((e) => e.startTime >= t0 - 1 && e.name.includes(serverMatch)).at(-1);
      if (hit) { r.server = hit.responseStart - hit.requestStart; r.fetch = hit.responseEnd - hit.startTime; }
    }
    return r;
  }, [done, serverMatch ?? null, from]);
}

const tap = (page, locator) => (DESKTOP ? locator.click() : locator.tap());
const tapAt = (page, { x, y }) => (DESKTOP ? page.mouse.click(x, y) : page.touchscreen.tap(x, y));
const visible = (page, selector) => page.locator(selector).locator("visible=true").first();

// Each step: [name, measured?, fn(page) → result]. Steps not in --only still run (unmeasured),
// so the page is where the next measured step expects it.
const STEPS = [
  ["searchOpen", async (page) => {
    await arm(page);
    await tap(page, visible(page, "[data-lc-search-target=trigger]"));
    const done = await until(page, `const d = document.querySelector("dialog.lc-search"); return d?.open && d.querySelector("[data-slot=search-result]")`);
    return collect(page, done);
  }],
  ["searchType", async (page) => {
    await arm(page);
    await page.keyboard.type(QUERY, { delay: 120 });
    const done = await until(page, `const d = document.querySelector("dialog.lc-search"); const p = d.querySelector("[data-lc-search-target=panel]");
      return d.querySelector("input").value === arg && !p.hasAttribute("aria-busy") &&
        performance.getEntriesByType("resource").some((e) => e.name.includes("/suggestions") && new URL(e.name).searchParams.get("q") === arg)`, QUERY);
    const r = await collect(page, done, { serverMatch: `q=${QUERY}` });
    // Escape in a filled search field clears it first; the second closes the search.
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    if (await page.evaluate(() => document.querySelector("dialog.lc-search")?.open)) await page.keyboard.press("Escape");
    await until(page, `return !document.querySelector("dialog.lc-search")?.open`);
    await quiet(page);
    return r;
  }],
  ["filtersOpen", async (page) => {
    await arm(page);
    await tap(page, visible(page, "[aria-controls=map-filters-dialog]"));
    const done = await until(page, `return document.getElementById("map-filters-dialog")?.open`);
    return collect(page, done);
  }],
  ["filtersClose", async (page) => {
    await arm(page);
    await tap(page, visible(page, "#map-filters-dialog [data-slot=dialog-dismiss]"));
    const done = await until(page, `return !document.getElementById("map-filters-dialog")?.open`);
    return collect(page, done);
  }],
  ["drawerOpen", async (page) => {
    await arm(page);
    await tap(page, visible(page, "[aria-controls=map-drawer]"));
    const done = await until(page, `return document.getElementById("map-drawer")?.open`);
    const r = await collect(page, done);
    await page.keyboard.press("Escape");
    await until(page, `return !document.getElementById("map-drawer")?.open`);
    await quiet(page);
    return r;
  }],
  ["sheetDrag", async (page, cdp) => {
    if (DESKTOP) return null;
    // From the handle's middle, up by the distance from peek to half, in 12 moves 16 ms apart.
    const { x, y, distance } = await page.evaluate(() => {
      const sheet = document.getElementById("map-sheet");
      const height = (name) => { const p = document.createElement("div"); p.style.cssText = `position:absolute;visibility:hidden;block-size:var(${name})`; sheet.append(p); const h = p.getBoundingClientRect().height; p.remove(); return h; };
      const b = sheet.querySelector("[data-snap-sheet-target=handle]").getBoundingClientRect();
      window.__ix.frames = [];
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, distance: height("--snap-sheet-half") - height("--snap-sheet-peek") };
    });
    await arm(page);
    await page.evaluate(() => { let last = performance.now(); const tick = (t) => { window.__ix.frames.push(t - last); last = t; if (!window.__ix.stopFrames) requestAnimationFrame(tick); }; window.__ix.stopFrames = false; requestAnimationFrame(tick); });
    const touch = (type, py) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: py }] });
    await touch("touchStart", y);
    for (let i = 1; i <= 12; i++) { await touch("touchMove", y - (distance * i) / 12); await page.waitForTimeout(16); }
    await touch("touchEnd");
    const done = await until(page, `const s = document.getElementById("map-sheet"); return s.dataset.snap === "half" && s.getAnimations().length === 0`);
    const r = await collect(page, done, { from: "release" });
    Object.assign(r, await page.evaluate(() => { window.__ix.stopFrames = true; const f = [...window.__ix.frames].sort((a, b) => a - b); return { frameP95: f[Math.floor(f.length * 0.95)], frameMax: f.at(-1), snap: document.getElementById("map-sheet").dataset.snap }; }));
    return r;
  }],
  ["panelFold", async (page) => {
    if (!DESKTOP) return null;
    await arm(page);
    await tap(page, visible(page, "[data-map-panel-target=toggle]"));
    const done = await until(page, `const p = document.getElementById("map-panel"); return p.hasAttribute("data-collapsed") && document.getElementById("map-sheet").parentElement.getAnimations().length === 0`);
    return collect(page, done);
  }],
  ["panelUnfold", async (page) => {
    if (!DESKTOP) return null;
    await arm(page);
    await tap(page, visible(page, "[data-map-panel-target=toggle]"));
    const done = await until(page, `const p = document.getElementById("map-panel"); return !p.hasAttribute("data-collapsed") && document.getElementById("map-sheet").parentElement.getAnimations().length === 0`);
    return collect(page, done);
  }],
  ["quickFilter", (page) => visit(page, async () => { await arm(page); await tap(page, visible(page, `[data-slot=quick-filter][data-filter=${FILTER}]`)); },
    `return new URLSearchParams(location.search).getAll("f").join(",").includes(arg) && document.querySelector("#map-results")`, FILTER, `f=${FILTER}`)],
  ["backFilter", async (page) => back(page, `return !location.search.includes(arg) && document.querySelector("#map-sheet [id^=place_]")`, FILTER)],
  ["cardTap", (page) => visit(page, async () => { await arm(page); await tap(page, visible(page, "#map-results [id^=place_] a[href*='/places/']")); },
    `return location.pathname.includes("/places/") && document.querySelector("#map-sheet h1")`, null, "/places/")],
  ["placeTab", async (page) => {
    await arm(page);
    await tap(page, visible(page, "[data-section-tabs-target=link][href='#place-photos']"));
    const done = await until(page, `const link = document.querySelector("[data-section-tabs-target=link][href='#place-photos']");
      const body = document.querySelector("[data-slot=snap-sheet-body]"); const sheet = document.getElementById("map-sheet");
      const top = (body.scrollHeight > body.clientHeight + 1 ? body : sheet).scrollTop;
      const still = window.__ix.lastTop === top; window.__ix.lastTop = top;
      return link.getAttribute("aria-current") === "location" && still && top > 0 && sheet.getAnimations().length === 0`);
    return collect(page, done);
  }],
  ["back", async (page) => back(page, `return !location.pathname.includes("/places/") && document.querySelector("#map-sheet [id^=place_]") && !document.querySelector("#map-sheet h1[id]")`)],
  ["pinTap", async (page) => {
    // A pin whose middle is its own (not under the sheet, the bar or another pin).
    const point = await page.evaluate(() => {
      for (const pin of document.querySelectorAll("[data-slot=map-pin]")) {
        const b = pin.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
        if (b.width && pin.contains(document.elementFromPoint(x, y))) return { x, y };
      }
    });
    if (!point) throw new Error("no pin in view");
    return visit(page, async () => { await arm(page); await tapAt(page, point); },
      `return location.pathname.includes("/places/") && document.querySelector("#map-sheet h1")`, null, "/places/");
  }],
];
const NAMES = STEPS.map(([n]) => n).filter((n) => (DESKTOP ? n !== "sheetDrag" : !n.startsWith("panel")));

// A Turbo visit: shown at the first frame after turbo:render (the new page is in the document and
// its view transition starts drawing it), settled at the first frame after turbo:load, which Turbo
// fires once the transition has finished.
async function visit(page, act, predicate, arg, serverMatch) {
  const loads = await page.evaluate(() => window.__ix.loads);
  await act();
  const done = await until(page, `if (!(window.__ix.turbo.render >= window.__ix.mark)) return false; return (function(arg){${predicate}})(arg)`, arg);
  const settled = await until(page, `return window.__ix.loads > arg`, loads);
  const r = await collect(page, done, { serverMatch });
  r.settled = settled - (done - r.shown);
  return r;
}

const back = (page, predicate, arg) =>
  visit(page, () => page.evaluate(() => { window.__ix.inputs = []; window.__ix.turbo = {}; window.__ix.mark = performance.now(); history.back(); }), predicate, arg);

async function sample(browser, base, i, side = "A") {
  const bSide = !AB || side === "B";
  const { context, page, cdp, stats } = await newPage(browser, bSide ? INJECT : null, bSide ? REWRITE : null);
  const r = { run: i, base };
  await page.goto(base + "/", { waitUntil: "load", timeout: 60000 });
  await page.waitForSelector("#map-sheet [id^=place_]", { timeout: 30000 });
  await page.waitForSelector('[data-slot="map-pin-root"], [data-slot="map-cluster-root"]', { timeout: 30000 });
  await page.waitForTimeout(3000);
  await quiet(page);
  for (const [name, fn] of STEPS) {
    if (!NAMES.includes(name)) continue;
    const traced = TRACE && (!only || only.includes(name));
    const profiled = CPU_DIR && (!only || only.includes(name));
    if (profiled) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 100 }); await cdp.send("Profiler.start"); }
    if (traced) await browser.startTracing(page, { path: `${TRACE}/${side}-${i}-${name}.json`, categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink.user_timing", "loading", "v8.execute", "disabled-by-default-devtools.timeline.stack", ...(flag("--selectors") ? ["disabled-by-default-blink.debug"] : [])] });
    try {
      const result = await fn(page, cdp);
      if (result && (!only || only.includes(name))) r[name] = result;
    } catch (e) {
      r[name] = { failed: e.message.split("\n")[0] };
      // Close whatever the step left open, so the next step starts from the map.
      await page.keyboard.press("Escape").catch(() => {});
      await page.keyboard.press("Escape").catch(() => {});
      await quiet(page).catch(() => {});
    }
    if (traced) await browser.stopTracing();
    if (profiled) {
      const { profile } = await cdp.send("Profiler.stop");
      fs.writeFileSync(`${CPU_DIR}/${side}-${i}-${name}.cpuprofile`, JSON.stringify(profile));
      console.log(`   ${name} JS, inclusive ms (self ms):\n${heaviest(profile)}`);
    }
  }
  r.errors = stats.errors.length + stats.failed.length + stats.bad.length;
  r.aborted = stats.aborted;
  r.errorList = [...stats.errors, ...stats.failed, ...stats.bad].slice(0, 10);
  await context.close();
  return r;
}

// The functions a profile spent most time in, counting their callees (forced style and layout
// show up in the function that forced them), from the app's and the gem's scripts (not Stimulus or Turbo).
function heaviest(profile, top = 14) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const total = new Map(), self = new Map();
  const key = (f) => `${f.functionName || "(anon)"} ${f.url.split("/").pop().split("?")[0].replace(/-[0-9a-f]{8}\.js$/, "")}:${f.lineNumber + 1}`;
  profile.samples.forEach((id, i) => {
    const dt = (profile.timeDeltas[i] || 0) / 1000;
    const seen = new Set();
    for (let at = id, depth = 0; at && depth < 200; at = parent.get(at), depth++) {
      const f = byId.get(at).callFrame;
      // The app's and the gem's code: Stimulus and Turbo only ever call it.
      if (!f.url.includes("/assets/") || /\/(stimulus|turbo)[.-]/.test(f.url)) continue;
      const k = key(f);
      if (depth === 0) self.set(k, (self.get(k) || 0) + dt);
      if (seen.has(k)) continue;
      seen.add(k); total.set(k, (total.get(k) || 0) + dt);
    }
  });
  return [...total].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `      ${v.toFixed(1).padStart(6)} (${(self.get(k) || 0).toFixed(1)})  ${k}`).join("\n");
}

const fmt = (v) => (typeof v === "number" ? (v | 0).toString() : "-");
function line(r) {
  const parts = NAMES.filter((n) => r[n]).map((n) => (r[n].failed ? `${n} FAILED` : `${n} ${fmt(r[n].shown)}/${fmt(r[n].inp)}`));
  return `run ${r.run}: ${parts.join(" · ")} · errs ${r.errors}${r.errorList.length ? `\n   ${r.errorList.join("\n   ")}` : ""}`;
}
function printLoaf(r) {
  for (const n of NAMES) for (const f of r[n]?.loaf || []) console.log(`   ${n} loaf ${f.dur | 0} ms (render ${f.render | 0}, style+layout+paint ${f.style | 0}): ${f.scripts.sort((a, b) => b.dur - a.dur).slice(0, 3).map((s) => `${s.src} ${s.dur | 0}${s.fsl ? ` (forced ${s.fsl | 0})` : ""}`).join(" · ")}`);
}

const KEYS = ["shown", "settled", "inp", "delay", "proc", "pres", "tbt", "longest", "server", "tResponse", "tRender", "tRendered", "frameP95"];
const stat = (rs, name, k) => {
  const v = rs.map((r) => r[name]?.[k]).filter((x) => typeof x === "number").sort((a, b) => a - b);
  return v.length ? { m: v[Math.floor(v.length / 2)], lo: v[0], hi: v.at(-1), n: v.length } : null;
};
const f = (s) => (s ? `${s.m.toFixed(0)} [${s.lo.toFixed(0)}–${s.hi.toFixed(0)}]` : "-");

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const results = { A: [], B: [] };
for (let i = 0; i < runs; i++) {
  const order = !AB ? [["A", baseA]] : i % 2 ? [["B", baseB], ["A", baseA]] : [["A", baseA], ["B", baseB]];
  for (const [side, base] of order) {
    try {
      const r = await sample(browser, base, i, side);
      results[side].push(r);
      console.log(`${AB ? `${side} ` : ""}${line(r)}`);
      if (LOAF) printLoaf(r);
    } catch (e) {
      console.log(`${AB ? `${side} ` : ""}run ${i}: FAILED ${e.message.split("\n")[0]}`);
      results[side].push({ run: i, base, failedRun: e.message });
    }
  }
}
await browser.close();

const measured = NAMES.filter((n) => !only || only.includes(n));
if (!AB) {
  const rs = results.A;
  console.log(`\n${DESKTOP ? "desktop" : "phone"}: median [range] over ${rs.length} runs (ms; inp 0 = under 16), ranked by shown`);
  console.log(`${"interaction".padEnd(13)} ${KEYS.map((k) => k.padEnd(16)).join("")}`);
  const ranked = measured.sort((a, b) => (stat(rs, b, "shown")?.m ?? 0) - (stat(rs, a, "shown")?.m ?? 0));
  for (const n of ranked) console.log(`${n.padEnd(13)} ${KEYS.map((k) => f(stat(rs, n, k)).padEnd(16)).join("")}`);
  console.log(`errors ${rs.reduce((s, r) => s + (r.errors ?? 1), 0)}, aborted fetches ${rs.reduce((s, r) => s + (r.aborted ?? 0), 0)}, failed steps ${rs.reduce((s, r) => s + measured.filter((n) => r[n]?.failed).length, 0)}`);
  fs.writeFileSync(out, JSON.stringify(rs, null, 2));
} else {
  console.log(`\n${DESKTOP ? "desktop" : "phone"} A/B: median [range], ${runs} pairs (ms; inp 0 = under 16)`);
  for (const n of measured) {
    for (const k of ["shown", "settled", "inp", "tbt", "longest", "server", "frameP95"]) {
      const x = stat(results.A, n, k), y = stat(results.B, n, k);
      if (!x || !y) continue;
      const overlap = !(y.hi < x.lo || y.lo > x.hi);
      console.log(`${n.padEnd(13)} ${k.padEnd(9)} ${f(x).padEnd(18)} → ${f(y).padEnd(18)} ${(y.m - x.m >= 0 ? "+" : "") + (y.m - x.m).toFixed(0)} ms${overlap ? " (ranges overlap)" : ""}`);
    }
  }
  const errs = (rs) => rs.reduce((s, r) => s + (r.errors ?? 1), 0);
  const failedSteps = (rs) => rs.reduce((s, r) => s + measured.filter((n) => r[n]?.failed).length, 0);
  console.log(`errors A ${errs(results.A)}, B ${errs(results.B)}; failed steps A ${failedSteps(results.A)}, B ${failedSteps(results.B)}`);
  fs.writeFileSync(`${out}-A.json`, JSON.stringify(results.A, null, 2));
  fs.writeFileSync(`${out}-B.json`, JSON.stringify(results.B, null, 2));
}
