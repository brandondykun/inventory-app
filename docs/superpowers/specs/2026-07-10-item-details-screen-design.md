# Item Details Screen — Design

## Goal
A modal screen showing one item's stock **in one location**: header, on-hand vs
par, a details block, action buttons (rendered but not wired), and a Recent
activity feed. Opened by tapping an item row inside a location. Uses the mockup as
a visual guide, adapted to the app's design tokens.

## Scope (first step)
- Fetch and **display** only. Action buttons (Use 1 / Add 1 / Use 2 / Restock +50)
  are rendered with the correct look but **inert** (no-op handlers).
- Degrades gracefully around two pending backend additions (see backend brief
  `2026-07-10-item-details-backend-brief.md`): author name on activity, and
  per-item `last_counted_at`.

## Navigation
- New route: `src/app/(protected)/(tab1)/locations/items/[itemId].tsx` (thin
  re-export of the feature screen), registered in the tab1 `Stack`
  (`src/app/(protected)/(tab1)/_layout.tsx`) with `presentation: "modal"`.
- `ItemRow` becomes pressable; press pushes
  `/locations/items/{itemId}` with param `unitId` (the location currently shown).
  Sub-items in a `KitRow` navigate the same way (same unit).

## Data flow
- **Core item fields** (name, description, on-hand, par, min, UoM, expiration,
  below-min/below-par): read from the existing `useUnitOverviewQuery(orgId,
  unitId)` — a cache hit from the location screen — then located in the tree by a
  pure helper `findOverviewItem(children, items, itemId)`. Refetches if cache cold.
- **Recent activity**: new `fetchItemAdjustments(orgId, unitId, itemId)` →
  `GET /units/{unitId}/adjustments/?item={itemId}`, exposed via
  `inventoryKeys.itemAdjustments(...)` + `useItemAdjustmentsQuery(...)`. Renders the
  most recent entries (action, quantity, reason, date). Author name shown only once
  `created_by_detail` ships.

## Screen sections
1. **Header** — item name + description. (No category label — no such field.)
2. **On-hand card** — large on-hand + UoM, a `Par N` chip, a progress bar
   (on-hand / par, clamped), and a status line derived from `below_min`/`below_par`:
   below-min → `error`, below-par → `warning` ("N below par — restock
   recommended"), else at/above par in a calm tone.
3. **Actions** — Use 1 / Add 1 (primary) / Use 2 / Restock +50 via themed `Button`,
   inert for now.
4. **Details** — Par level, Location (unit name). "Last counted" row appears only
   when `last_counted_at` is present.
5. **Recent activity** — fetched adjustments with loading / empty / error states.

## Helpers (pure, unit-tested)
- `findOverviewItem(children, items, id): OverviewItem | null` — recursive tree
  search (items may nest via `children`).
- On-hand status label/tone/delta from `on_hand`, `par`, `below_min`, `below_par`.

## Cross-cutting
- Styling via semantic Tailwind classes / `useThemeColors`; light + dark; web-safe
  (no native-only APIs). Follows theming, web-styling, data-fetching, nomenclature
  skills.

## Testing
- Unit tests for `findOverviewItem` and the status/delta logic in
  `src/features/inventory/__tests__`.
- Screen verified by running the app (modal open, populated + empty activity).
