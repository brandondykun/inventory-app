# Location card status summary — design

**Date:** 2026-07-10
**Status:** Approved (design)
**Touches:** `src/features/inventory` (frontend) + a backend brief for `../api` (not implemented here)

## Goal

On the Inventory landing screen (`InventoryScreen`), each `LocationCard` today
shows only the location name and its unit-type label. Enrich each card so it also
shows, at a glance:

- **A total item count** in the subtitle, next to the unit type.
- **A status footer** with one or more badges summarizing par/expiration health:
  - `N below par` (warning)
  - `N expiring` (danger)
  - `At par` (success) — when a template exists and nothing is below par or expiring
  - `No par template` (muted) — when the location has no par template yet

Reference mockup: Medic 1 shows **both** "2 below par" and "1 expiring"; Medic 2
shows "At par"; Rescue 4 shows "2 below par"; Station 7 shows "1 expiring".

## Decisions (confirmed)

- **Count scope: whole subtree.** The item count and the below-par/expiring
  counts roll up the location *and every nested sub-unit*, matching the detail
  screen's existing `subtree_item_count` / `subtree_below_par_count` so the card
  numbers equal what the user sees after tapping in.
- **Expiring count is distinct items.** "1 expiring" means one item has at least
  one lot expiring soon, not one lot. This reads naturally next to the
  inherently per-item "below par" count and avoids inflated numbers when a single
  item has several near-dated lots.
- **Below-par and expiring badges can coexist**; "At par" and "No par template"
  are each shown alone.
- **Subtitle format** renders the *actual* unit's values —
  `{unitTypeName} · {item_count} items` (e.g. the real type label and real
  count), falling back to `"Location"` when the type is unknown and omitting the
  count segment entirely when `item_count` is absent.

## Approach

**Backend adds roll-up fields to the units *list* serializer; the frontend
renders them with graceful degradation.**

The rich data (`subtree_item_count`, `subtree_below_par_count`,
`nearest_expiration`, and the `Alert` model's active `LOW_QUANTITY` /
`EXPIRING_SOON` rows) already exists server-side but is only exposed on the
per-unit `overview` endpoint. The flat units list (`InventoryUnitSerializer`)
exposes none of it — and does not even serialize `par_template`, so
"no par template" is not derivable from the list today either.

Rejected alternatives:

- **Frontend fans out `overview` per card** — 25 units per page = 25
  subtree-aggregating requests, janky loading, wasteful. The list is the right
  home for summary rows.
- **New dedicated summaries endpoint** — more backend surface than needed; the
  list already returns exactly these rows.

## Backend contract (handed off as a brief — implemented by the backend agent)

Add four read-only fields to each unit returned by `GET /units/`, each rolling
up the unit's **own subtree**:

| Field | Type | Meaning |
|---|---|---|
| `item_count` | integer | Same semantics as overview's `subtree_item_count`. |
| `below_par_count` | integer | Count of active `LOW_QUANTITY` alerts across the subtree (distinct items below par). Should equal overview's `subtree_below_par_count`. |
| `expiring_soon_count` | integer | Count of **distinct items** with ≥1 active `EXPIRING_SOON` alert across the subtree (collapse multiple lots of the same item to 1). |
| `has_par_template` | boolean | Whether the top-level (root) unit owns a par template. |

Notes for the backend agent:

- These reuse the existing `Alert` model so card counts stay consistent with the
  alerting system and the overview endpoint.
- Performance matters: the list is paginated (25/page) and these must not become
  N+1. Use annotations / prefetch as appropriate — the exact technique is the
  backend agent's call.
- Fields are additive and read-only; no request/write changes.

## Frontend changes (implemented in this repo)

### 1. Types — `src/features/inventory/types.ts`

Add the four fields to `InventoryUnit` as **optional**:

```ts
item_count?: number;
below_par_count?: number;
expiring_soon_count?: number;
has_par_template?: boolean;
```

Optional so the frontend renders correctly whether or not the backend has
deployed yet (graceful degradation).

### 2. New UI component — `StatusBadge`

A small presentational tinted pill: icon + short label, with a `tone` prop
(`warning` | `danger` | `success` | `muted`). Mirrors the existing
`TriangleAlert` + `tone="warning"` treatment in `SubUnitCard`. Colors come from
theme tokens (`text-warning` / `text-error` / `text-success` / `text-text-muted`)
— no hardcoded hex. The badge background is a subtle tint of its status color.

- **Implementation note:** there are no `-soft` background tokens for status
  colors today (only `primary.soft`). Prefer an opacity-modified fill
  (e.g. `bg-warning/10`) if it renders correctly on web + native; otherwise add
  `warning-soft` / `error-soft` / `success-soft` tokens following the `theming`
  skill's "add a new token" steps. Verify on web per the `web-styling` skill.

Location: `src/components/ui/StatusBadge.tsx` (generic UI) — it has no
inventory-specific logic, so it lives with the shared UI primitives.

### 3. `LocationCard` — `src/features/inventory/components/LocationCard.tsx`

- Extend `LocationCardProps` with the four optional fields.
- **Subtitle:** `{unitTypeName ?? "Location"}` and, when `item_count` is defined,
  append ` · {item_count} items` (singular "item" when the count is 1).
- **Footer row:** a wrapped flex row of `StatusBadge`s, computed by this state
  machine (only rendered when the status fields are present):
  1. `has_par_template === false` → single **muted** "No par template" badge
     (`ClipboardList` icon, per the `nomenclature` skill).
  2. else, build a list:
     - `below_par_count > 0` → **warning** "`N` below par" (`TriangleAlert`).
     - `expiring_soon_count > 0` → **danger** "`N` expiring" (`Clock`).
  3. if the template exists and both counts are 0 → single **success**
     "At par" badge (`CircleCheck`).
- **Graceful pre-deploy:** when the status fields are all `undefined`, render no
  footer (and no count) — the card looks exactly as it does today.

Icons match the mockup: `TriangleAlert` (below par, already used in
`SubUnitCard`), `Clock` (expiring), `CircleCheck` (at par), `ClipboardList`
(no template).

### 4. `InventoryScreen` — `src/features/inventory/screens/InventoryScreen.tsx`

Pass the four new fields from each `item` straight through to `LocationCard` in
`renderItem`. No other changes.

## Edge cases

- **No template, has items:** shows "No par template" (muted). The item count
  still renders in the subtitle if present.
- **Template exists, empty subtree:** `below_par_count` and `expiring_soon_count`
  are 0 → "At par". (A template with nothing stocked reads as at-par, which is
  acceptable; no special "empty" state.)
- **Backend not yet deployed:** fields undefined → card renders as today (name +
  type only), no crash.
- **Search filtering** is unaffected — it already only matches name/type.

## Testing

- Update/extend `LocationCard` rendering tests (if present under
  `src/features/inventory/__tests__`) to cover each badge state: below-par only,
  expiring only, both, at-par, no-template, and the graceful no-fields case.
- Verify the subtitle count pluralization (1 item vs N items) and omission when
  absent.
- Verify on web per the `web-styling` skill (badge tint, wrapping row).

## Out of scope

- Backend implementation (handed off via brief).
- Any change to the `overview`/detail screen.
- Tapping a badge to filter/drill into the specific alerts.
