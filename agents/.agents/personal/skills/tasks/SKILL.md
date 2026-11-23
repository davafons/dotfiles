---
name: tasks
description: "Capture, organize, and complete David's actionable work as #task lines in his Obsidian vault. Use for ordinary tasks; coordinate with Calendar when a task has a time."
---

# Tasks

Tasks live in the Obsidian vault (`$OBSIDIAN_VAULT`, else `~/Documents/Archivum`) as
`#task` checkbox lines inside the note they belong to. The vault's `How I Work.md`
is the full system description; read it when a placement is unclear. Fizzy and
Quest Log are retired (2026-11-30): never create cards or quests.

## Format

```
- [ ] Short imperative title #task #<brand-tag> ⏳ YYYY-MM-DD 📅 YYYY-MM-DD
    - details, links, context (plain sub-bullets)
    - [ ] sub-step (plain checkbox without #task; not tracked on its own)
```

- `#task` makes it a task (the Tasks plugin's global filter). Checkboxes without it are plain lists.
- `⏳` scheduled = the day David plans to do it (this is how it reaches Today). `📅` due = a real deadline. Omit both when undated.
- `#someday` = parked, kept out of Today. `#waiting` = blocked on someone else.
- Brand/product tags: `#davafons #canarioenjapon #imaginate #lostcoords #wariwari #shirabe #yuke #xtend #focus-jev #nadeshiko`. Life tasks need no tag; the note gives context.
- Complete: change `- [ ]` to `- [x]` and append ` ✅ YYYY-MM-DD` (JST). Never delete a task to complete it.

## Where a task goes

Put it under `## Next` (active, about 7 max) or `## Later` (parked) in the owning note,
creating the section right after the note's intro if it doesn't exist:

- A product tracked in vostro (wariwari: project `lostcoords/WARI`) → a vostro issue (`vostro issue add` from its repo; assign David's own with `vostro issue update KEY --assignee davafons`), never a vault `#task`. Its brand note only links to the board.
- Other brand or product work → that brand/product note in `02 🎯 Areas/07 🏷️ Brands/` (for example `LOST COORDS/Shirabe/Shirabe.md`).
- A finite project → its note in `01 📝 Projects/`.
- Life, health, money, people, homelab → the area hub (`Life.md`, `Health.md`, `Finance.md`, `People.md`, `Homelab.md`…).
- Engineering detail inside one repo not in vostro → that repo's `TODO.md`, not the vault. Only a weekly goal for the product goes in the vault.
- Unclear → append the item to `Inbox.md` and tell David, or ask. Never put the same task in two places.

## Workflow

1. Search before writing: `rg -n "#task" "$VAULT" -g '*.md' | rg -i '<keywords>'`. If a matching open task exists, update it instead of adding another.
2. Read the target note's surrounding context, edit in place, preserve frontmatter and formatting, then reread the changed lines and report the note path.
3. Natural requests by commitment:
   - "Add groceries to my list" → a task in `Life.md` (or the shopping list note if one exists).
   - "I have to do X today" → a task with `⏳` today; if it's just a timed errand, a calendar event is enough.
   - Appointments, meetups, workouts, meals, chores, simple reminders → calendar only (see `calendar`).
   - Routines → calendar `Routines`/`Training`; their steps live in the routine note as plain checkboxes.
   - Time-limited wishes that should guide free-time plans ("Lisa wants to see Christmas illuminations this year") → a bullet in the vault's `02 🎯 Areas/04 🎯 Goals/Season.md` with who and the window, not a task.
   - Substantive, multi-step, or follow-up work → one task with sub-steps, not many tiny tasks.
4. A task with a time: add `⏳ date` to the task and hand off to `calendar` for the block. Put the note's name in the event description. A time block never replaces the task.
5. "What's on today/this week?" → read open `#task` lines (or `Today.md`'s queries): `⏳`/`📅` on or before today, then the next 7 days, then `#waiting`. Exclude `#someday` unless asked.

`Today.md` is a generated view (Tasks plugin queries). Don't write tasks into it.
