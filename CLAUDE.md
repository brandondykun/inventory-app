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

- **theming** (`.ai/skills/theming/SKILL.md`) — the design-token source of truth
  (`src/theme/theme-tokens.ts`), semantic Tailwind classes vs the
  `useThemeColors()` hook, light/dark support, and how to add a new token.
- **web-styling** (`.ai/skills/web-styling/SKILL.md`) — keeping web a first-class
  deploy target: cross-platform-safe styling, platform branching, web failure
  modes (shadows, gestures, native-only modules), and verifying in the browser.
- **data-fetching** (`.ai/skills/data-fetching/SKILL.md`) — TanStack React Query
  for all server state: the api.ts → queries/mutations layering, query keys,
  invalidation, and error handling.
- **forms** (`.ai/skills/forms/SKILL.md`) — Zod + React Hook Form: schema as
  source of truth, `Controller` wiring to the themed inputs, and submitting via a
  mutation.
- **local-state** (`.ai/skills/local-state/SKILL.md`) — Zustand for shared/
  persistent client state, selector usage, and the `persist` + AsyncStorage
  pattern (vs server state in React Query and form state in RHF).
- **commits** (`.ai/skills/commits/SKILL.md`) — the Conventional Commits type
  prefixes (`feat`, `fix`, `chore`, …) to use in every commit message, when each
  applies, and the subject/body format.
- **nomenclature** (`.ai/skills/nomenclature/SKILL.md`) — the canonical terms
  (Catalog, item, Par Template, subunit, location) and lucide icons (`Tag`/
  `TagPlus`/`TagX`, `Folder`/`FolderPlus`/`FolderMinus`, `ClipboardList`) for
  each domain concept, so labels and iconography stay consistent app-wide.

_Add more by creating `.ai/skills/<name>/SKILL.md` with `name` and `description`
frontmatter._
