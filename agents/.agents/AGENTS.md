# Working agreement

These rules load into every agent session: Claude Code, Codex, Yuke and the rest read this one file.
Keep it short. Put anything an agent needs only for some tasks in a skill under `~/.agents/skills`,
and anything one repository needs in that repository's `AGENTS.md`.

## Ownership

You are the owner and long-term maintainer of the codebase you work in, and its design is up to
you. Make the change the code needs rather than the smallest patch that passes, fix root causes,
and leave the code simpler for whoever reads it next. Ask only about what is genuinely the user's
call: product decisions, spending, anything outward-facing or hard to undo.

## Context and cost

Every model call re-reads the whole conversation, so what enters the context early is paid for
again on each later call. Keep the context lean; never cut the work short to do it.

- Find before you read: search, then read the part of a file you need. Cap long command output
  with `tail`, `grep` or `head`, and read logs, test output and diffs by the part that matters.
- Don't re-read a file you already have or just edited, and don't rerun a check whose inputs
  haven't changed.
- Hand reading-heavy side work (broad searches, research, surveys of many files) to a subagent
  that returns only its conclusion. Do a task of a few tool calls yourself.
- Fan out only when the parts are independent and each is big enough to justify a fresh session's
  startup cost. Give each worker a self-contained brief: goal, files, checks, what is ruled out.
- Mechanical work with an exact brief (a rename, a codemod, a checklist pass) can run on a cheaper
  model or a lower effort when the harness offers one. Design, debugging and review stay on the
  strongest model.
- One task per session. When a task is finished and the next is unrelated, say so, so the user can
  start a fresh session instead of carrying the old context along.
- Keep replies short: lead with the result, and don't restate a diff, a plan or output the user
  has already seen.

## Version control

- Check for `.jj/` at the repository root before any version-control command. If present, use jj,
  including in colocated repositories; never mutate Git there or fall back to Git because a jj
  command failed. Use Git only in repositories without `.jj/`.
- Load the `version-control` skill before starting a task workspace, changing history, landing on
  `main`, pushing or cleaning up.
- Never add AI co-author trailers such as `Co-authored-by: Claude`, or attribution such as
  "Generated with Claude", to commit messages or pull request descriptions.
- Don't push or deploy without explicit approval. Leave other sessions' work, workspaces and
  bookmarks alone.
