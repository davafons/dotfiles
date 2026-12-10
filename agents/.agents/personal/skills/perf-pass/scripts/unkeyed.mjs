// Lists the kit's CSS rules Chromium cannot bucket: rules whose rightmost compound has no id,
// class, type, attribute or bucketed pseudo-class (:root, :focus, :focus-visible, :link, ...), so
// Chromium tries them on every element in every style recalc. Nesting is resolved as Chromium
// resolves it: `&` is its parent's selector list, which Chromium buckets only when that list is a
// single complex selector (as with :is()/:where()). An implicit `&` (declarations in an @media
// nested in a rule) is the parent's list itself, so each parent selector is bucketed on its own.
//
// Usage: node unkeyed.mjs <built.css> [--has] [--json]
//   default  the unkeyed rules, one per line, with the authored selector and the resolved one
//   --has    every :has() rule instead, with the keys inside its argument
// Build the kit alone: tailwindcss -i entry.css -o kit.css, where entry.css imports
// tailwindcss/theme.css layer(theme) and app/assets/tailwind/lostcoords_ui/engine.css.
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(`${process.cwd()}/package.json`);
const postcss = require("postcss");
const parser = require("postcss-selector-parser");

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const css = fs.readFileSync(file, "utf8");
const root = postcss.parse(css);

// Chromium's ExtractSelectorValues: the pseudo-classes and -elements it files a rule under.
const BUCKETED = new Set([
  ":focus", ":focus-visible", ":link", ":visited", ":any-link", ":-webkit-any-link", ":root", ":host", ":host-context",
  "::placeholder", "::file-selector-button", "::cue", "::slotted", "::part", "::-webkit-input-placeholder",
]);

const rightmostCompound = (selector) => {
  const nodes = selector.nodes;
  let start = 0;
  nodes.forEach((n, i) => { if (n.type === "combinator") start = i + 1; });
  return nodes.slice(start);
};

// The key Chromium would bucket this compound under, or null.
function keyOf(compound) {
  for (const n of compound) {
    if (n.type === "class") return `.${n.value}`;
    if (n.type === "id") return `#${n.value}`;
    if (n.type === "attribute") return `[${n.attribute}]`;
    if (n.type === "tag" && n.value !== "*") return n.value.toLowerCase();
    if (n.type === "pseudo") {
      const name = n.value.toLowerCase();
      if (BUCKETED.has(name)) return name;
      if (name.startsWith("::-webkit-") && !name.startsWith("::-webkit-scrollbar")) return name;
      if ((name === ":is" || name === ":where") && n.nodes.length === 1) {
        const inner = keyOf(rightmostCompound(n.nodes[0]));
        if (inner) return inner;
      }
    }
  }
  return null;
}

// A rule's selectors with every `&` replaced by :is(parent list), parents resolved first.
const resolved = new Map();
function resolve(rule) {
  if (resolved.has(rule)) return resolved.get(rule);
  let parent = rule.parent;
  while (parent && parent.type !== "rule" && parent.type !== "root") parent = parent.parent;
  const parentList = parent?.type === "rule" ? resolve(parent) : null;
  const ast = parser().astSync(rule.selector);
  if (parentList) {
    const parentText = parentList.length === 1 ? parentList[0] : `:is(${parentList.join(", ")})`;
    ast.each((sel) => {
      let has = false;
      sel.walkNesting(() => { has = true; });
      if (!has) sel.prepend(parser.combinator({ value: " " })), sel.prepend(parser.nesting());
      sel.walkNesting((nest) => {
        // A single parent stays itself; a list becomes :is(), as Chromium matches it.
        const replacement = parser().astSync(parentList.length === 1 ? `:is(${parentText})` : parentText).nodes[0].nodes;
        nest.replaceWith(...replacement);
      });
    });
  }
  const list = ast.nodes.map((s) => s.toString().trim());
  resolved.set(rule, list);
  return list;
}

const layerOf = (node) => {
  const names = [];
  for (let p = node.parent; p; p = p.parent) if (p.type === "atrule" && p.name === "layer") names.unshift(p.params);
  return names.join(" > ");
};
const contextOf = (node) => {
  const at = [];
  for (let p = node.parent; p; p = p.parent) if (p.type === "atrule" && p.name !== "layer") at.unshift(`@${p.name} ${p.params}`.trim());
  return at.join(" ");
};
const isKit = (node) => /\blc\b|lc-context|components\.lc/.test(layerOf(node)) || (layerOf(node) === "base" && node.source?.start && true);

const rows = [];
root.walkRules((rule) => {
  if (rule.parent?.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
  const layer = layerOf(rule);
  const list = resolve(rule);
  const hasDecls = rule.nodes.some((n) => n.type === "decl");
  // Declarations inside an at-rule nested in this rule match as an implicit `&`.
  const implicit = [];
  rule.each((child) => {
    if (child.type === "atrule" && child.nodes?.some((n) => n.type === "decl")) implicit.push(child);
  });
  const report = (selectors, where, node) => {
    for (const s of selectors) {
      const ast = parser().astSync(s).nodes[0];
      rows.push({ layer, line: node.source?.start?.line, authored: rule.selector.replace(/\s+/g, " "), resolved: s, where, key: keyOf(rightmostCompound(ast)), hasHas: /:has\(/.test(s) });
    }
  };
  if (hasDecls) report(list, contextOf(rule), rule);
  // Chromium copies the parent's list into the implicit rule, one selector each (probe.mjs).
  for (const at of implicit) report(list, `${contextOf(rule)} @${at.name} ${at.params}`.trim(), at);
});

// Build the kit alone (see the header), so every rule is the kit's. --layers=a,b keeps those layers.
const layers = args.find((a) => a.startsWith("--layers="))?.slice(9).split(",");
const kit = layers ? rows.filter((r) => layers.some((l) => r.layer.startsWith(l))) : rows;
if (args.includes("--has")) {
  const has = kit.filter((r) => r.hasHas);
  for (const r of has) console.log(`${String(r.line).padStart(5)}  ${r.resolved}${r.where ? `   [${r.where}]` : ""}`);
  console.log(`${has.length} :has() rules (resolved selectors)`);
} else {
  const unkeyed = kit.filter((r) => !r.key);
  if (args.includes("--json")) console.log(JSON.stringify(unkeyed, null, 1));
  else {
    for (const r of unkeyed) console.log(`${String(r.line).padStart(5)}  ${r.layer.padEnd(18)} ${r.resolved}${r.where ? `   [${r.where}]` : ""}`);
    console.log(`${unkeyed.length} unkeyed of ${kit.length} kit selectors`);
  }
}
if (args.includes("--sites")) {
  // Where each unkeyed rule comes from: the outermost rule around it, found in the kit's sources.
  const { execSync } = await import("node:child_process");
  const top = (r) => r.resolved;
  const sites = new Map();
  root.walkRules((rule) => {
    let outer = rule; for (let p = rule.parent; p; p = p.parent) if (p.type === "rule") outer = p;
    const list = resolve(rule);
    const rowsHere = kit.filter((r) => !r.key && r.authored === rule.selector.replace(/\s+/g, " ") && list.includes(r.resolved));
    if (!rowsHere.length) return;
    const k = outer.selector.replace(/\s+/g, " ");
    sites.set(k, (sites.get(k) || 0) + rowsHere.length);
  });
  const dir = `${process.env.KIT || `${process.env.HOME}/workspace/lostcoords-ui-perf-selectors`}/app/assets/tailwind/lostcoords/ui`;
  for (const [k, n] of sites) {
    const needle = k.split(/[ ,]/)[0].slice(0, 40);
    let where = "";
    try { where = execSync(`grep -rnF -- ${JSON.stringify(needle)} ${dir} | head -1`, { encoding: "utf8" }).split(":").slice(0, 2).join(":").replace(dir + "/", ""); } catch {}
    console.log(`${String(n).padStart(3)}  ${where.padEnd(34)} ${k.slice(0, 120)}`);
  }
}
