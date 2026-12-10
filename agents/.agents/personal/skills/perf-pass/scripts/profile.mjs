// One profiled cold load of a page (plus, for "/", a place visit) on the harness's phone profile.
// Prints main-thread time by trace event (style, layout, script, parse...) and the top JS
// functions by self time with their script. Profiling slows the page: use it to find where time
// goes, never to report a number. Usage (from the app's root): node profile.mjs <base-url> [path] [out-prefix]
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(`${process.cwd()}/package.json`);
const { chromium, devices } = require("playwright");
const [base, path = "/", prefix = "/tmp/perf-profile"] = process.argv.slice(2);

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ ...devices["iPhone 13"] });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
await browser.startTracing(page, { path: `${prefix}.trace.json`, categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "blink.user_timing"] });
await cdp.send("Profiler.start");
await page.goto(base + path, { waitUntil: "load" });
await page.waitForTimeout(4000);
// PERF_VISIT: a path to Turbo-visit after the load, profiled too.
if (process.env.PERF_VISIT) {
  await page.evaluate((p) => window.Turbo.visit(p), process.env.PERF_VISIT);
  await page.waitForTimeout(3000);
}
const { profile } = await cdp.send("Profiler.stop");
await browser.stopTracing();
fs.writeFileSync(`${prefix}.cpuprofile`, JSON.stringify(profile));
await browser.close();

// Self time per function from the sampled profile.
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
const dt = profile.timeDeltas;
profile.samples.forEach((id, i) => {
  const n = byId.get(id); const f = n.callFrame;
  const key = `${f.functionName || "(anon)"}  ${f.url.replace(base, "").split("?")[0].slice(-60)}:${f.lineNumber}`;
  self.set(key, (self.get(key) || 0) + (dt[i] || 0) / 1000);
});
const byUrl = new Map();
for (const [k, v] of self) { const u = k.split("  ")[1]?.split(":")[0] || ""; byUrl.set(u, (byUrl.get(u) || 0) + v); }
console.log("JS self time by script (ms):");
[...byUrl].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([u, v]) => console.log(`  ${v.toFixed(0).padStart(6)}  ${u || "(native/program/gc)"}`));
console.log("Top functions by self time (ms):");
[...self].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(`  ${v.toFixed(0).padStart(6)}  ${k}`));

// Main-thread time by trace event name (top-level only, on the renderer main thread).
const trace = JSON.parse(fs.readFileSync(`${prefix}.trace.json`, "utf8"));
const events = trace.traceEvents || trace;
const main = events.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
const totals = new Map();
for (const e of events) {
  if (e.ph !== "X" || !main || e.pid !== main.pid || e.tid !== main.tid || !e.dur) continue;
  totals.set(e.name, (totals.get(e.name) || 0) + e.dur / 1000);
}
console.log("Main thread by event (ms, nested events overlap their parents):");
[...totals].sort((a, b) => b[1] - a[1]).slice(0, 18).forEach(([k, v]) => console.log(`  ${v.toFixed(0).padStart(6)}  ${k}`));
