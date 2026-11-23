---
name: redesign
description: David's playbook for redesigning or giving a facelift to an existing web product with agents, built on the frontend-design skill. It covers references (his sibling projects, Karakeep, Mobbin, Wada palettes), three mockup directions built as real HTML with public product content and synthetic user data, a local screenshot gallery, a hybrid second round, a write-copy pass, and a staged build into the app. Use when David asks for a redesign, a facelift, "make it feel more modern", a new visual direction or UI mockups for a product.
---

# Redesign playbook

This is the process that worked for Shirabe in December 2026. There were two rounds of mockups: David dropped one direction, asked for the other two to be refined, and chose the hybrid. Then one agent rebuilt every page in that style. David reviews visually and reacts in a few words ("polish, not bold", "cleaner, but keep B's contrast"), so show him real screens early and often, and keep the prose short.

## 0. Intake

- Ask 2 to 4 questions with AskUserQuestion and record the answers in memory:
  - How far to go: polish or a bolder product feel?
  - What must stay recognisable (search position, layout muscle memory)?
  - Which products or sibling projects to borrow from?
  - Which locales and markets matter?
- Mockups come before any app code. They live in the scratchpad, outside the repo, so they never conflict with other agents working on the app. That means the design work can run in parallel with everything else.
- If the product uses David's UI gem (lostcoords-ui) and it's behind, upgrade it in the app as a separate stream first.

## 1. References (design agent, Opus at high effort)

- **The current app:** screenshot its key screens as they are now. Read the design-system doc and the CSS tokens.
- **David's sibling projects** named in the request: read their CSS and partials for the concrete pattern, such as WariWari's floating glass bar or sagyocafe's micro-interactions. Don't describe them from memory.
- **Karakeep** through `mcporter` (search: landing, pricing, design, ui, typography, plus the product's category):
  - David's notes on a bookmark are instructions. For example, reception.sh: "sections directly on the page, hierarchy through typography and spacing with few visible containers".
  - slideshow.sh is his top landing-page reference.
- **Mobbin** through `mcporter`, for app screens in the same category.
- **Palette:** Sanzo Wada combinations (colors.bible, which uses mattdesl's open dataset). Cite the combination numbers, and darken a colour where AA contrast needs it.
- **Apple HIG Materials / Liquid Glass:** translucency on navigation only (top bar, tab bar, sheets). Content stays solid.
- **Typography details:** jakub.kr, "Details That Make Interfaces Feel Better": balanced wraps, tabular numbers, concentric radii.

## 2. Round 1: three directions

- **Load the `frontend-design` skill first, and make every design agent load it too.** It sets the aesthetic bar: a deliberate direction instead of template defaults, committed typography, real hierarchy and purposeful motion. Each direction should be able to name the choices it made with it.
- **Screens.** Pick 5 or 6 screens that cover the product and use the same set for every direction:
  - the front door (home)
  - a list or search page
  - a detail page
  - pricing
  - the core paid loop (for example, review)
  - the signed-in dashboard
- **Files.** One folder per direction: `<key>/<screen>.html` plus a shared `style.css` and `app.js`. Plain static HTML with no build step, working from `file://`. Keys contain no `-`.
- **Use safe, accurate content:**
  - Use public product content and synthetic user data. Do not copy private database rows into mockups.
  - Take UI wording from the locale files, and prices and limits from config.
  - Label sample user data (streaks, heatmaps) as sample data.
  - Real data caught four factual errors in Shirabe's first round.
- **Directions that really differ:** for example, calm and neutral, bold colour blocks, editorial. Each one states its idea, palette, build cost and risk.
- **States to show:** dark mode, scrolled (so the floating bar shows), the paid and saved states, the revealed card, another currency, the phone sheet.
- **House rules:** follow the project's rules inside the mockups too (no gradients, cursor-pointer plus a hover on everything clickable), so the chosen direction ports cleanly.

## 3. Screenshots and the gallery

1. Write `shots.json` in the mockup root and run `node <skill>/scripts/shots.mjs shots.json` from a folder whose `node_modules` has Playwright.
   - Every page gets five shots: desktop, desktop-full, mobile at 2x, mobile-full, and dark-mobile.
   - Add extra states with `{"name", "screens"?, "eval"?, "click"?, "scrollY"?}`.
   - Any page error or failed request exits with status 1. Zero errors is the gate.
2. Write `gallery.json` (its schema is in the docstring of `scripts/build_gallery.py`) and run `python3 -I <skill>/scripts/build_gallery.py gallery.json`. That writes:
   - `index.html`: one tab per direction, a scrollable desktop frame, a phone frame, state thumbnails that open in a lightbox, and an "open clickable mockup" link for each screen.
   - `view.html`: the live mockup in desktop and phone iframes.
3. Look at the shots yourself before David does.
4. Keep the gallery local by default. With explicit approval, publish with `mcp__claude-artifacts__publish_files`. Read the guide's `pages` topic once per session.
   - Artifacts don't support query strings, so route with hashes only (`view.html#d-word`), which is what the templates do.
   - Keep external hosts to the font CDN.
   - Republish with `base_version`. Patch mode keeps the older rounds served. Keep round 1 as `round1.html`, with a link in the lede.

## 4. Round 2

- Drop what David rejected and refine what he liked. Add a hybrid that combines the specific traits he named.
- Recommend one direction and name its risk.
- Add any screen David's reaction showed was missing, such as the paid dashboard.

## 5. Copy pass

- Every visible string goes through the `write-copy` skill. David flags mockup copy that reads as AI-written immediately.
- Write one copy deck per locale and apply it to every direction.
- Review each locale with a fresh native-reader subagent that has a market persona, for example "25 to 35, in Mexico; flag anything that sounds like Spain".
- Check every claim against the code: no emails, languages or guarantees that don't exist. Drop slogans and triads. Don't write "we" for a one-person product. Keep prices on the pricing page only.
- List the open business questions for David (refunds, payment methods) instead of inventing answers.

## 6. Build into the app

1. Record the decision in memory: the direction, its palette and the mockup URL. The build agent loads `frontend-design` too, so pages the mockups never covered get the same care.
2. Copy the chosen folder, its assets, its shots and the copy decks into the build workspace's gitignored `tmp/`. The scratchpad can be wiped.
3. Hand the build to one agent in its own jj workspace, with its own bookmark.
   - If a cleanup is still in flight, stack the build on that work so deleted pages don't get restyled.
   - Never rewrite another agent's changes.
4. Build in order, one reviewable change per step:
   - the foundation (tokens, header, footer, buttons, colour blocks, dark mode)
   - the public pages
   - pricing
   - the signed-in app
   - account and authentication
5. Checkpoint early. After the foundation and two key pages, put real-app screenshots next to the mockup shots and show David.
6. Update the design-system doc as decisions land. Add changelog notes in every locale.
7. **Performance budget.** Blur, layered shadows and `view-transition-name` are slow in the GPU-less WebKit that CI runs.
   - At Shirabe, a transition name on the glass header cost 3.9s per navigation, and the facelift's shadows pushed the WebKit smoke test from 2.8s to about 4.5s against a 5s limit.
   - Keep blur on navigation only, and measure locally in Docker with Linux WebKit before pushing.
8. The integrator waits for an explicit "ready to integrate" message. An idle notification doesn't mean the work is done, and touching a stack while its agent is still working caused divergence. Then run the checks. Push to staging only with explicit approval.

## Orchestration

- Use one design agent for references, mockups, shots and copy, and one build agent for the app. Run other streams in parallel only where they touch different files.
- Brief every agent like a peer: its sources, the scope, what to skip, the checkpoints and the hand-off.
- Between rounds, send David the local gallery path or approved artifact link with three lines per direction: its idea, its palette and its risk.
