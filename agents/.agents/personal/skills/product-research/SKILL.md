---
name: product-research
description: David's playbook for researching a new product or project idea before building it — existing competitors (local language first), comparison pages and a feature matrix, search demand and SEO direction, and the name and domain. Use when David starts a new project idea, asks "does something like this exist?", wants competitors compared, keyword or SEO research for a new site, or name/domain ideas.
---

# Product research playbook

The order and tools that worked for wariwari (`~/workspace/wariwari-seo`) and the work café map (`~/workspace/workcafe-research`, see its `HISTORY.md`). Copy those two repos' layouts and scripts rather than starting from scratch.

## Folder layout (one local jj repo per project, `~/workspace/<name>-research` until there's a name)

```
README.md        what we know, decisions, open questions, folder map (kept current; fix in place)
TODO.md          open work, whose turn (David / Claude), Done with dates
HISTORY.md       what was researched, where, with which tools, and lessons
research/
  competitors.md         the list: local market first (leaders, long tail, dead, adjacent), then global
  competitors/sites.tsv  one row per site (id, name, url, market, tier, kind, status)
  competitors/meta.tsv   homepage titles + descriptions (scripts/competitor_meta.py)
  compare/<name>.md      one page per competitor that matters
  notes-<date>/          raw research notes with sources
product/feature-matrix.md  features × competitors, decision per row: Must / Edge / Later / Skip
seo/             README, plan.md, keywords-<date>.md, keywords.csv, learnings, data/
brand/           names.md, name-candidates.tsv, domains.tsv
scripts/         the collectors below
```

## Phases (in this order)

1. **Does it exist?** WebSearch in English **and the market's language** (Japanese queries found most of the real competitors). Check David's own repos for something reusable.
2. **Competitor landscape.** Use the `deep-research` skill with parallel researchers split by angle (local dedicated services, global tools, big platforms, official/chain data sources, adjacent and paid alternatives). **Also run SERP checks for the main searches at this stage**: search results surfaced competitors the research agents missed.
3. **Competitor list → comparison pages → feature matrix.** David wants this format, not a narrative report. Each compare page covers: who they are and their numbers, a feature table against us, where they win, where we win, what to copy, and whether a comparison page is worth it for SEO. The matrix uses ✓ / ~ / ✗ / ?, and "?" is honest when something is unverified.
4. **Learnings from earlier projects.** Read `~/workspace/wariwari-seo` (README rules, SEO Wins guides in `research/seo-wins/`, scripts) and `~/workspace/seo-skills`. Write `seo/learnings-from-<project>.md`.
5. **Search demand** (free first):
   - Google autocomplete for seeds × kana and places × terms. The most useful free source.
   - Google Trends via David's Brave, for wording choice, the 5-year trend, seasons and regions.
   - Google Keyword Planner via Brave for volume ranges. **Never create a campaign.**
   - SERPs via Brave for who ranks.
6. **SEO direction:** `seo/plan.md` (page types, URLs, primary search per page, quality gate for programmatic pages, templates, structured data, launch order) and `seo/keywords.csv` (wariwari's columns).
7. **Name and domain:**
   - Brainstorm from the search wording and the core user moment. Include English and mixed names, and score each for international readability as well as local fit. David wants a full list (50+) in tables, not just 3 finalists.
   - Check .jp with JPRS whois, .com with RDAP, App Store clashes with the iTunes Search API, and **Google-search every shortlisted name** (it found two more competitors).
   - Check the trademark (J-PlatPat) and social handles last.
8. **Look and feel:** collect references (David's Karakeep design lists, a new Karakeep list for the project, map- or category-leading products, X), then generate mockups for the main screens in 3–4 directions with the **Codex CLI** (`codex exec` has `image_generation`; pass the desktop image with `-i` as the style reference for the other screens, and put the prompt before `-i` or end `-i` with `-o`, because `-i` takes several files). Use Codex, not ChatGPT in the browser. Example: `~/workspace/workcafe-research/scripts/mockup_gen.sh`.
9. **Then features/MVP**, decided from the matrix (what competitors have and lack).

Record each decision in README "Decisions" and TODO "Done" with its date.

## Tools and commands

| Job | How |
| --- | --- |
| Homepage metadata | `python3 -I scripts/competitor_meta.py` |
| Autocomplete | `python3 -I scripts/autocomplete.py seeds\|stations` (endpoint `suggestqueries.google.com/complete/search?client=firefox&hl=ja&gl=jp&q=…`) |
| Trends | `scripts/trends.sh <name> 'today 5-y' 'a,b,c'`: `document.body.innerText` holds the data tables |
| Keyword Planner | The authorized Google Ads account. Use "Get search volume and forecasts" and paste up to ~1,000 keywords. The CSV menu doesn't open from automation, so scrape the grid with `scripts/keyword-planner-scrape.js` one page of 100 at a time |
| SERPs | `OUT=<file> scripts/serp.sh "<q>" …`. Results are personalised to David's location; recheck from a neutral location for decisions |
| Domains | `whois -h whois.jprs.jp x.jp` ("No match!!" = free); `python3 -I scripts/rdap_check.py name …` for .com; .app via `pubapi.registry.google/rdap/domain/<x>.app` with 4 s between lookups (faster gets 429) |
| App Store clashes | `https://itunes.apple.com/search?term=…&country=jp&entity=software` |
| Browser | Load the `browser` skill. Use a separate `--activity` per flow, re-attach before each step, and save snapshots with `snapshot --filename=<scratchpad>/x.md` |
| Paid, only if needed | DataForSEO: one call with every keyword (wariwari wasted $0.81 on 9 calls). ラッコキーワード paid month for exact Japanese volumes |

Reference scripts: `~/workspace/workcafe-research/scripts/`.

## Known pitfalls

- Bing Webmaster keyword research has almost no Japanese data.
- Reddit is unreachable from the search and fetch tools. TikTok pages need the browser.
- The web-fetch agent can't read JS-rendered listings. Use the browser or the site's sitemap.
- macOS `sort -u` / `uniq` mangle Japanese text, so count in Python.
- Keyword Planner gives ranges and merges close variants. Use Trends to order terms within a range.
- Competitor counts and dates are often inconsistent (plugmap: 295 vs 315 places). Quote them as claims.
- Generic Japanese words make poor brands when they have two readings (作業場) or a strong other meaning (ネバ → natto).
