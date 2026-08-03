# CLAUDE.md

Project guidance for Claude Code. The canonical rules and skills live in `.ai/`
and are shared with Cursor via symlinks: skills at `.claude/skills` and
`.cursor/skills` → `../.ai/skills`, and rules at `.cursor/rules` → `../.ai/rules`.
Edit files under `.ai/`; both tools see them.

@AGENTS.md

## Always-on rules

@.ai/rules/repo-overview.mdc

## Skills (load on demand)

Detailed, task-scoped guides live under `.ai/skills/` and are auto-discovered as
on-demand Agent Skills by **both** Claude Code (`.claude/skills/` → `.ai/skills/`)
and Cursor (`.cursor/skills/` → `.ai/skills/`). The agent loads one by its
`description` when a task matches; you can also invoke a skill manually with `/`.

Both tools build their own skill listing from each `SKILL.md`'s frontmatter, so
this file deliberately does not restate them — run `ls .ai/skills/` for the set.

_Add more by creating `.ai/skills/<name>/SKILL.md` with `name` and `description`
frontmatter._
