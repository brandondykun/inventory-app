# Member Titles Management — Design

**Date:** 2026-08-01
**Route:** `src/app/(protected)/(tab2)/titles.tsx` (new)
**Entry point:** a "Titles" row in the Organization screen's Plan usage section

## Goal

Give an organization a manager for its **titles** — org-defined descriptive
labels a member can hold (e.g. "EMT", "Paramedic"). Any member can open the
screen and search; admins can create, rename, and delete. The Organization
screen's Plan usage section gains a Titles row showing used / allowed for the
org's plan, and it navigates to the new manager.

A title is purely descriptive: it carries **no permissions** and is unrelated to
`Membership.role`.

## What already exists (reused, not rebuilt)

- `usePermissions().canManageTitles()` — admin-or-above check, already written
  and tested (`src/features/organizations/permissions.ts`, `hooks.ts`).
- `useSubscriptionGate().guard(resource, …)` — routes an at-cap user to the
  full-screen upgrade gate instead of letting them hit a 400.
- `usageRow(subscription, resource)` + `PlanUsageRow` — the used / cap row,
  including the `∞` cap label and at-limit warning tone.
- List-screen pattern: `UnitTypesManagerScreen` (FlashList + `StickySearchBar` +
  `useSearchBarScrollFade` + `usePullToRefresh`, header-right `+`).
- Sheet patterns: `CreateUnitTypeSheet` (RHF + Zod in a `BottomSheet`) and
  `EditUnitTypeSheet` (edit + in-sheet two-step delete confirm, web-safe — no
  `Alert.alert`).
- Error mapping: `getErrorMessage` / `getFieldErrors` (`src/lib/api-error.ts`).
- The subscription endpoint **already returns** `limits.titles` and
  `usage.titles` — confirmed; no backend work is needed for this feature.

## Backend endpoints (from the API summary)

Base: `/api/organizations/{org_id}/titles/` (trailing slashes required).
Titles are unique per-org case-insensitively and ordered by name.

- **List** `GET …/` — `?search=` (case-insensitive substring on name), `?page=`,
  `?page_size=` (default 25, max 100). Paginated. Any org member.
- **Create** `POST …/` — `{ name }` → 201 `{ id, name }`. Admin only.
- **Update** `PATCH …/{id}/` — `{ name }` → 200. Admin only. Only `name` is
  writable.
- **Delete** `DELETE …/{id}/` → 204. Admin only. The M2M cascade removes the
  title from every member who held it — there is **no 409**, so unlike unit
  types and units of measure, delete never fails on references.

Error cases the UI must surface:

- **400 duplicate name** (create/update) — unique per org, case-insensitive.
- **400 plan cap** on create — also fires when billing has lapsed.
- **403** — non-admin attempting a write.

The plan cap is deliberately **not** applied to update or delete, so an org over
its limit can still rename and prune. The UI must therefore gate only *create*
on the plan, never edit or delete.

## Decisions

- **Search:** server-side `?search=`, debounced ~250ms, term in the query key so
  each term caches independently. Matches both sibling managers.
- **No infinite scroll:** request `page_size: 100` like `fetchUnitTypes` /
  `fetchUnitsOfMeasure`. Titles are plan-capped, so one page covers every org.
- **Read is open to all members.** The row and the screen render for everyone;
  only the write affordances are gated. This mirrors the API's own split
  (`IsOrgMember` to read, `IsOrgAdmin` to write).
- **Non-admins get an info button, not a missing button.** The header's right
  slot always holds something: `+` for admins, an `Info` icon for members that
  opens a sheet explaining titles are admin-managed. A silently absent button
  reads as a bug; an explanation reads as a rule.
- **Non-admin rows are not pressable.** Tapping does nothing rather than opening
  a read-only sheet — the header info button is the single place that explains
  the restriction, so there's one answer to "why can't I edit this?" instead of
  two.
- **Placement:** the Titles row is the **second** row of Plan usage, directly
  under Team members (both are people-shaped), not a section of its own — it is
  an ordinary counted resource with its own cap, exactly like the other four.

## Changes by file

### `src/features/organizations/types.ts`

- `MemberTitle { id: string; name: string }` — the full API shape; the list
  response carries every field, so no retrieve-one call is needed.
- `CreateMemberTitleRequest { name: string }` and
  `UpdateMemberTitleRequest { name?: string }`.
- Add `"titles"` to **`CountedResource`**. This single union change is what
  lights up `limits.titles` / `usage.titles` across `usageRow`,
  `canAddResource`, `isAtLimit`, and `remaining` — and it forces the gate-copy
  entry below, because `subscription-gate-copy.ts` keys a
  `Record<CountedResource, …>` (a missing key is a type error, not a runtime
  surprise).

### `src/features/organizations/api.ts`

- `fetchTitles(orgId, search = "")` — `GET …/titles/` with
  `{ page_size: 100, ...(search ? { search } : {}) }`.
- `createTitle(orgId, payload)` — `POST …/titles/` → `MemberTitle`.
- `updateTitle(orgId, id, payload)` — `PATCH …/titles/{id}/` → `MemberTitle`.
- `deleteTitle(orgId, id)` — `DELETE …/titles/{id}/` → `void`.

### `src/features/organizations/queries.ts`

- `organizationKeys.titles(orgId, search = "")` →
  `["organizations", "titles", orgId, search]`.
- `useTitlesQuery(orgId, search = "")` — idle until `orgId` is known, matching
  the other org queries.

### `src/features/organizations/mutations.ts`

- `useCreateTitleMutation(orgId)` — invalidates the titles key **by prefix** (all
  search variants) **and** `organizationKeys.subscription(orgId)`, since a new
  title moves org-wide usage and the Plan usage row must not go stale.
- `useUpdateTitleMutation(orgId)` — invalidates titles by prefix only. A rename
  is usage-neutral, so the subscription is left alone (same reasoning as
  `useUpdateUnitTypeMutation`).
- `useDeleteTitleMutation(orgId)` — invalidates titles by prefix **and** the
  subscription (usage drops).

### `src/features/organizations/schemas.ts`

- `titleSchema` — `name: z.string().trim().min(1, "Name is required").max(100)`.
  Shared by the create and edit sheets; uniqueness is the API's to enforce.

### `src/features/organizations/components/CreateTitleSheet.tsx` (new)

`BottomSheet` + RHF/Zod, one `name` field, imperative `present()` ref. On
success: dismiss, success toast, and the query invalidation refreshes the list.
On 400, `getFieldErrors` maps `name` back onto the field; anything unmapped
(including the plan-cap `non_field_errors` and a 403) renders inline via
`getErrorMessage`.

### `src/features/organizations/components/EditTitleSheet.tsx` (new)

Modeled on `EditUnitTypeSheet`, minus the description field: `present(title)`
pre-fills the name, Save PATCHes, and a bottom **Delete** button swaps the sheet
content in place to a Cancel / Delete confirm. The confirm copy states the
consequence plainly — deleting removes the title from every member who holds it.
Delete errors render inline in the confirm step. No `Alert.alert` (web-safe).

### `src/features/organizations/components/TitlePermissionsInfoSheet.tsx` (new)

A read-only `BottomSheet` shown to non-admins from the header's `Info` button:
titles are managed by admins — only an organization admin can add, edit, or
delete them; you can view and search them here.

### `src/features/organizations/screens/TitlesManagerScreen.tsx` (new)

Mirrors `UnitTypesManagerScreen`:

- Centered `max-w-2xl` column, `StickySearchBar` (with `useSearchBarScrollFade`)
  above a `FlashList`, `usePullToRefresh`, `maintainVisibleContentPosition`
  disabled so the list stays pinned to the top after a create re-sorts it.
- Row: the title name (single line). Pressable → edit sheet **only** for admins.
- List header: result count, hidden while the list is empty.
- Empty / loading / error states, search-aware: "No titles match your search."
  vs. "No titles yet — tap + to add your first." for admins and "No titles yet."
  for members (who have no `+` to tap).
- Header-right: admin → `+` calling
  `guard("titles", () => createSheetRef.current?.present())`; member → `Info`
  opening the info sheet. While the role is still resolving,
  `canManageTitles()` denies by default, so neither button renders for that beat
  — deliberately, per the convention recorded in `permissions.ts`.

### `src/app/(protected)/(tab2)/titles.tsx` (new)

Thin route file rendering `<TitlesManagerScreen />`.

### `src/features/organizations/components/PlanUsageSection.tsx`

- New `RowConfig` entry `{ key: "titles", resource: "titles", label: "Titles",
  subtitle: "Tap to manage", Icon: TitleIcon }`, inserted second (after Team
  members).
- New `onManageTitles` prop wired into `onPressByKey`.

### `src/features/organizations/screens/OrganizationScreen.tsx`

Pass `onManageTitles={() => router.push("/titles")}`.

### `src/components/icons.ts` + `.ai/skills/nomenclature/SKILL.md`

- `TitleIcon: AppIcon = IdCard` (organization/plan block, beside `MembersIcon`).
- Nomenclature skill: a **Title** row in the terminology table ("an org-defined
  descriptive label a member can hold; carries no permissions, unrelated to
  role"; lowercase in prose) and `TitleIcon` in the icon table — added in the
  same change, per that skill's own rule.
- The header's `Info` glyph is **not** registered. The registry holds domain
  concepts; generic UI glyphs are imported from lucide directly at the call site
  (as `UnitTypesManagerScreen` does with `Plus`, and the sheets with `X` /
  `Trash2`).

### `src/app/subscription-gate.tsx`

Add `"titles"` to the hand-maintained `COUNTED_RESOURCES` array (line 18). It is
typed `CountedResource[]`, not a `Record`, so the compiler will **not** flag the
omission — and without it `isCountedResource("titles")` returns false and the
gate rejects its own param.

### `src/features/organizations/subscription-gate-copy.ts`

`titles` entry: "Title limit reached" / "You've reached the number of titles
your plan allows. Upgrade to add more."

## Error handling summary

| Case | Surface |
| --- | --- |
| 400 duplicate name (create/edit) | field error on `name` via `getFieldErrors` |
| 400 plan cap (create) | inline in the create sheet via `getErrorMessage`; normally unreachable because `guard("titles", …)` intercepts first — it's the backstop for a stale subscription cache or lapsed billing |
| 403 non-admin write | inline in the sheet; normally unreachable (the affordance is hidden) |
| Delete failure | inline in the confirm step |
| Network / other | inline via `getErrorMessage`; the list's error state has Try again |

## Testing

Pure-logic Jest tests only, matching the repo's existing convention (there are
no component tests in this codebase):

- `titleSchema` — required, trims, rejects > 100 chars.
- `usageRow(subscription, "titles")` — used / cap / `atLimit` / `capLabel`,
  including the unlimited (`null`) case, added to the existing
  `plan-usage.test.ts`.
- `resolveGateCopy("titles")` returns the titles copy.

`canManageTitles` is already covered by `permissions.test.ts`. Manual E2E and
the final merge are the user's, per standing workflow.

## Out of scope (YAGNI)

- **Assigning titles to members** (`PUT …/members/{user_id}/titles/`) —
  explicitly deferred. The members screen is still a "coming soon" stub, so
  there is no member list to hang assignment off. When it lands, this manager's
  data layer (types, query key, list) is what it will consume.
- Full pagination UI — titles are plan-capped; one page of 100 covers every org.
- A retrieve-one call — the list response carries every field.
- Showing which members hold a title — the list endpoint doesn't return counts,
  and nothing in this feature needs them.
