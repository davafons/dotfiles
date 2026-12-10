// A/B the harness: alternates one cold sample of A, then one of B, for N pairs, so warmup and
// machine load favour neither side. Prints median [range] per side and the change.
// Usage: node ab.mjs <base-url-A> <base-url-B> <pairs> <out-prefix>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const [a, b, pairsArg = "5", prefix = "/tmp/perf-ab"] = process.argv.slice(2);
const harness = new URL("./harness.mjs", import.meta.url).pathname;
const runs = { A: [], B: [] };
for (let i = 0; i < Number(pairsArg); i++) {
  for (const [side, url] of i % 2 ? [["B", b], ["A", a]] : [["A", a], ["B", b]]) {
    const out = `${prefix}-${side}-${i}.json`;
    const log = execFileSync("node", [harness, url, "1", out], { encoding: "utf8" });
    process.stdout.write(`${side} ${log.split("\n").find((l) => l.startsWith("run ")) || log}\n`);
    runs[side].push(...JSON.parse(fs.readFileSync(out, "utf8")));
  }
}
const keys = ["ttfb", "fcp", "lcp", "pins", "tbt", "longest", "placeVisit", "placeTbt", "scroll.p95", "loadBytes", "loadRequests", "htmlBytes", "domNodes"];
const get = (r, k) => k.split(".").reduce((o, p) => o?.[p], r);
const med = (side, k) => { const v = runs[side].map((r) => get(r, k)).filter((x) => typeof x === "number").sort((x, y) => x - y); return v.length ? { m: v[Math.floor(v.length / 2)], lo: v[0], hi: v.at(-1) } : null; };
const errs = (side) => runs[side].reduce((s, r) => s + (r.errors || 0) + (typeof r.failed === "number" ? r.failed : 1) + (r.bad || 0), 0);
console.log(`\n${"metric".padEnd(12)} ${"A median [range]".padEnd(24)} ${"B median [range]".padEnd(24)} change`);
for (const k of keys) {
  const x = med("A", k), y = med("B", k);
  if (!x || !y) continue;
  const f = (s) => `${s.m.toFixed(0)} [${s.lo.toFixed(0)}–${s.hi.toFixed(0)}]`;
  const overlap = !(y.hi < x.lo || y.lo > x.hi);
  console.log(`${k.padEnd(12)} ${f(x).padEnd(24)} ${f(y).padEnd(24)} ${(((y.m - x.m) / (x.m || 1)) * 100).toFixed(0)}%${overlap ? " (ranges overlap)" : ""}`);
}
console.log(`errors+failed+bad: A ${errs("A")}, B ${errs("B")}; samples A ${runs.A.length}, B ${runs.B.length}`);
