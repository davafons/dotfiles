---
name: perf-pass
description: David's playbook for making a Rails 8 / Hotwire / Importmap / Tailwind app (sagyocafe, wariwari, shirabe, anything on lostcoords-ui) faster on phones and desktops. A checklist of causes found in sagyocafe and lostcoords-ui in December 2026, each with how to detect it and the fix, plus the measuring scripts (production-mode server, cold-load and interaction harnesses, interleaved A/B, unkeyed-selector scan). Use when a site "feels slow", for a performance pass or profiling round, or before reporting a speedup.
---

# Performance pass

sagyocafe went from 291 to 57 ms of blocked main thread on a phone load, its taps got 30–60%
faster, and lostcoords-ui 0.21 cut whole-page restyles by about 43%. Almost every cost was one of
the causes below, and the apps share the stack, so check each one before profiling from scratch.

## Measure first, and measure the right thing

- **Production mode only.** `scripts/prod-server.sh <checkout> <port>` runs a checkout with
  precompiled assets, eager loading and Thruster, on a snapshot of the dev database. A dev server
  measures unbundled assets and the profiler badge.
- **GPU on.** Headless Chromium draws WebGL in software (SwiftShader) unless launched with
  `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. In sagyocafe that doubled TBT and made
  MapLibre's frames the longest tasks. The harness refuses software WebGL.
- **Both widths.** Phone: iPhone 13 at 4x CPU, 10 Mbit/s, 40 ms. Desktop
  (`HARNESS_PROFILE=desktop`): 1440x900 at 2x CPU. Fix the cause at every width; a phone-only
  patch (`max-lg:`) needs a reason.
- **Interleaved A/B, cold contexts, at least 5 pairs**, with median and range and an error count
  (`scripts/ab.mjs`). The machine is shared: only interleaved runs count. Start both servers
  fresh and warm each with 15 requests per page first: a long-running server is faster than a new
  one, which biases the comparison.
- **Mark inside the page.** Playwright's polling backs off to 500 ms and can't run while a canvas
  renders, so "when did X appear" needs a MutationObserver in the page (`PERF_MARK`).
- **Measure interactions, not only loads.** "Feels slow" was mostly taps: Turbo visits, Back,
  dialogs. Time input to the frame after the result shows, and INP from Event Timing entries
  (`durationThreshold: 16`). `examples/sagyocafe-interact.mjs` is a full interaction harness to
  copy: filter pills, pin and card taps, Back, search, filters, drawer, sheet drag.
- **Name the limiter before fixing.** `scripts/profile.mjs` gives JS self time by script and
  function and main-thread time by trace event. A function that reads layout or computed style
  owns the recalc it forces. Don't trust a "busiest window" heuristic for the longest task: it
  blamed MapLibre's glyphs for a restyle that a probe element caused.
- Vet every number with the `benchmark-checklist` skill before reporting it.

## Checklist: causes found, how to find them, the fix

### Style recalculation

1. **`:has()` anchored at `html`, `:root` or `body`.** Chromium keeps one union invalidation set
   for every `:has()` on the page, so `body:has(#sheet[data-snap=peek]) …` restyled about 430
   elements whenever any node changed anywhere (a map pin, a tab marked current).
   Find: `grep -rnE '(html|body|:root):has' app/assets`, or `scripts/unkeyed.mjs <built.css> --has`.
   Fix: an attribute a controller sets on the shell (`data-sheet-snap`), or a sibling selector
   (`#panel:not([data-collapsed]) ~ *`). sagyocafe phone TBT −19%, scroll 30 → 60 fps.
2. **Unkeyed rules.** A rule whose rightmost compound has no class, id, element type or attribute
   (`:is(a, button)`, `:where(...) > *`, `[x] *`) is tried on every element in every restyle.
   lostcoords-ui had 150; removing them cut whole-page restyles about 43% and made mutations 50–100x
   cheaper. Find: `node scripts/unkeyed.mjs <built.css>` (run from a folder with postcss and
   postcss-selector-parser installed). Fix: plain selector lists instead of `:is()`, a class on the
   styled element, then a test that fails on a new one (lostcoords-ui `test/stylesheet_test.rb`,
   sagyocafe's `unkeyed_selector_violations` in `bin/house-rules`, which skips the kit's layers).
   The app's own CSS has them too: sagyocafe had 25 plus a root `:has()` (base copies of
   `:is(h1…)`, `[data-theme-switching] *`, `divide-y`, `#panel ~ *`); keying them cut whole-page
   recalcs 4–11% and selector match attempts 12–19%. `[x] *` that only matters briefly (a theme
   switch) can live in a stylesheet the script adds and removes around it.
3. **Tailwind group variants on big containers.** `group-data-collapsed/panel:` compiles to
   `:is(:where(.group)[data-collapsed] *)`, which restyled all 2,600 list elements on each fold.
   Use `in-data-collapsed:` on the element itself.
4. **Rewriting an attribute to the same value.** Turbo re-sets `<html lang>` on every visit, and
   Chromium restyles the whole page even when the value is unchanged. Guard writes: set only when
   different (sagyocafe's view_transitions.js). The same goes for `tabIndex` in roving focus:
   lostcoords-ui's `rove` wrote 3,846 per move in the emoji grid, now 2.
5. **Inherited custom properties that change.** A `--snap-sheet-rest` changing on the sheet
   restyled everything inside it. Register it with `@property { inherits: false }` and pass it on
   explicitly where needed.
6. **Off-screen content.** `content-visibility: auto` with `contain-intrinsic-size` on list items
   and catalog sections, at every width. On desktop, 2,100 of 2,500 elements every restyle touched
   were off-screen cards.
7. **Probe elements.** Appending a measuring `<span>` to `<html>` to resolve a colour triggered every
   root `:has()`. Read the value from `getComputedStyle(document.documentElement)` and draw it onto a
   1px canvas instead.

### Forced layout in scripts

8. **Reads after writes.** `place()` (menus, popovers) ran 11 style recalcs and 8 layouts per click.
   Do every read (`getBoundingClientRect`, `offsetHeight`, `getComputedStyle`) before the first
   write, and compute derived numbers instead of measuring again. Now 1 and 1.
9. **Measuring on scroll.** A table of contents read every section's rect per scroll frame. Use
   IntersectionObservers and measure only when one fires.
10. **Measuring what isn't shown.** View-transition naming measured titles inside off-screen
    `content-visibility` cards, forcing their layout (a 150 ms first call). Skip a child when its
    named parent is off screen. Name only what takes part in a transition.

### Per-instance wiring

11. **A Stimulus controller per repeated component.** Every controller costs its actions plus 3
    MutationObservers. 60 cards with 3 tooltips = 180 controllers and 720 actions, rebuilt on every
    visit and Back. Delegate: one document listener per event type, with state in a WeakMap keyed by
    the element. lostcoords-ui 0.21 does this for tooltips, copy buttons, collapsibles and the
    dialog's click listener; sagyocafe's Back went 243 → 192 ms. Count controllers with
    `document.querySelectorAll('[data-controller]').length` on a list page.
12. **Content rendered several times.** The copy button rendered idle, copied and error states,
    each with its own SVG: 720 buttons were 10,800 elements. Render one and switch on `data-state`.
13. **Too much HTML.** sagyocafe's home rendered 60 result cards (490 KB raw, 2,946 nodes). It now
    renders 20 and lazy-loads the rest in a `turbo-frame loading: :lazy` (TTFB 106 → 53 ms, DOM −54%).
    Trap: `turbo-frame` computes to `display: contents`, so a lazy frame never loads without
    `class: "block"`. Make Back to an item past the cut load the rest first.

### Loading

14. **Module waterfalls.** Importmap preloads only pins marked `preload: true`, and the kit's
    `pin_all_from` can override the app's flags, so deep imports arrive one round trip after
    another. sagyocafe now preloads the whole static graph of `application.js`, read from the
    sources (`ApplicationHelper#module_graph`, cached by digested URL), and Stimulus starts about
    300 ms sooner. A hand-kept preload list drifts: derive it, and test it.
15. **Heavy libraries late.** Start MapLibre's module and style fetch at first paint (a nonce'd
    inline `modulepreload` after FCP), not when its controller connects. Preloads in the `<head>`
    competed with CSS and fonts and delayed paint.
16. **Main-thread work in one block.** MapLibre drew CJK label glyphs in one 85 ms task. Pace it in
    steps of about 12 ms (sagyocafe wraps the private glyph manager, with a test that fails if
    MapLibre's API moves).
17. **Before blaming fonts, block them.** With every woff2 blocked, sagyocafe's FCP didn't move:
    its paint waited on render-blocking CSS plus one style/layout pass over the DOM. Laying out
    Japanese text in a new weight the first time costs 150–200 ms on a phone whatever the app does.

## Also learned

- **Deploys:** Kamal fills `.kamal/secrets` with `$(...)` and ignores a failing command, so an
  expired `aws sso login` deployed every secret empty and the new container failed its health
  check. Run `bin/verify-secrets` from a `pre-connect` hook (sagyocafe `.kamal/hooks/pre-connect`).
- **`bin/lint` that stops at the first failure** hides every later linter. Run each step in a
  subshell with its own `set -e`, outside `if`/`||` (which turn errexit off), and fail at the end
  naming the failed steps (sagyocafe `bin/lint`).
- **Linux WebKit headless stalls frames for seconds** (Playwright #33057, closed as not planned). A
  closing overlay that waits for `transitionend` can hang; end it on a timer too (lostcoords-ui
  0.21.1 `top_layer.js`). Run WebKit specs in the Playwright Docker image to reproduce CI.
- **Another session can move `main` while you work.** Before a push, check that `main` is the
  commit you based on and stop otherwise; a refused `jj bookmark set` followed by a push sends
  someone else's change.

## Where the projects stand (2026-12-10)

- **sagyocafe:** everything above is done, on lostcoords-ui 0.21.1.
- **wariwari:** lostcoords-ui 0.18.8, two root `:has()` rules in its CSS, a hand-kept importmap
  preload list, and a `bin/lint` that stops at the first failure. Its `pre-connect` hook already
  stops a deploy with missing secrets, from a hand-kept list of names in `pre-deploy`; sagyocafe's
  reads `.kamal/secrets` itself, so the list can't drift. Upgrade the kit first, then go down the
  checklist.
- **shirabe:** lostcoords-ui 0.20.0, three root `:has()` rules, `javascript_importmap_tags` with
  13 preload pins, the same `bin/lint`, and only Kamal's sample hooks. Its December facelift notes
  (`redesign` skill) say blur, layered shadows and `view-transition-name` are slow in CI's WebKit.

## Scripts

Run from the app's root, where `node_modules` has Playwright.

- `scripts/prod-server.sh <checkout> <port> [<checkout-with-the-dev-db>]`: production-mode server.
  `PERF_ENV="NAME=value …"` adds the app's switches; production's `config.hosts` must allow
  localhost.
- `scripts/harness.mjs <url> <runs> <out.json>`: cold loads. Configure with `PERF_PATH`,
  `PERF_READY`, `PERF_MARK`, `PERF_VISIT`, `PERF_VISIT_READY` and `PERF_SCROLLER` (see its header).
- `scripts/ab.mjs <A-url> <B-url> <pairs> <out-prefix>`: alternates the harness on A and B and
  prints median, range and change. Honours the same variables and `HARNESS_PROFILE`.
- `scripts/profile.mjs <url> [path] [prefix]`: one profiled load. Find the limiter; never report it.
- `scripts/unkeyed.mjs <built.css> [--has] [--json]`: unkeyed rules, or every `:has()` with its keys.
- `examples/sagyocafe-interact.mjs`: interaction harness (input to shown, INP, TBT, `--ab`).
- `examples/lostcoords-ui-components.mjs`: every kit page, interaction and N-copy stress unit
  (load, interact, scaling, `--ab`, `report`), against the kit's static docs export.
