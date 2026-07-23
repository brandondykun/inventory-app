# Delete location from LocationDetailScreen — Design

**Date:** 2026-07-23
**Status:** Approved

## Goal

Let a user delete a location (an `InventoryUnit`) from its detail screen
(`LocationDetailScreen`), via a header overflow menu that opens a bottom sheet,
with a two-step confirm that explains the permanent, cascading effect before the
delete runs.

## Background

- The delete endpoint already exists: `InventoryUnitDetailView` is a DRF
  `RetrieveUpdateDestroyAPIView` with the default `perform_destroy` (plain
  `instance.delete()`) — no 409 guard. Deletion cascades through Django's
  `on_delete=CASCADE` graph off `InventoryUnit`. **No backend change needed.**
- Cascade sources confirmed in `../api/apps/inventory/models.py`:
  - `InventoryUnit.parent` (self) → all descendant sub-locations, recursively
  - `ParTemplate.unit` (OneToOne) → the unit's par template → its lines
  - `ParTemplateItem.scope_unit` → any par lines scoped to this unit
  - `StockLot.unit` → current stock on hand
  - `StockAdjustment.unit` → adjustment history
  - `InventorySubmission.unit` → count submissions → items → lots
  - `Alert.unit` → this unit's alerts
  - **Not** deleted: catalog `Item`s (org-level), unit types.
- Precedent for a web-safe, no-`Alert.alert` two-step confirm:
  `EditItemScreen.tsx`.
- `overview.parent` (from `useUnitOverviewQuery`) is available for cache
  invalidation and is `string | null`.
- The app has no kebab/overflow icon yet; `LocationDetailScreen` currently has no
  custom `headerRight` and uses a `FAB.Group` for its create actions.

## Components

### 1. Icon — `src/components/icons.ts`
Add `OverflowMenuIcon: AppIcon = MoreVertical` so header iconography stays
centralized alongside the other app icons.

### 2. Header menu button — `LocationDetailScreen`
Add `headerRight` to the existing `<Stack.Screen>`: a `Pressable` rendering
`OverflowMenuIcon` colored `colors.textMain`, `accessibilityRole="button"`,
`accessibilityLabel="Location options"`, `hitSlop={8}`, `active:opacity-60`.
Only rendered once `overview` is loaded (nothing to act on before then). Pressing
it presents the actions sheet via a `BottomSheetRef`.

### 3. `LocationActionsSheet` — new component in `src/features/inventory/components/`
A themed `BottomSheet` (imperative `ref`) that is a **stateful two-step sheet**
driven by internal `confirming` state:

- **Step 1 (menu):** a single destructive row — `Trash2` icon + "Delete
  location" text in `colors.danger`. Structured to allow more rows later, but
  only delete for now (YAGNI).
- **Step 2 (confirm):** swaps content in place — warning heading "Delete this
  location?", the cascade explanation copy (below), and `Cancel` / `Delete`
  (danger, `loading`) buttons. `Cancel` returns to step 1. Dismissing the sheet
  (backdrop tap / handle) resets to step 1 so it reopens clean.

Props: `ref`, `orgId`, `unitId`, `parent` (`string | null`), and an `onDeleted`
callback. The sheet **owns the delete mutation** (self-contained, like the
existing create sheets) and calls `onDeleted()` on success; the screen uses that
to navigate back. Delete errors render inline in the sheet (mirrors
`EditItemScreen`'s `deleteError`).

## Cascade warning copy (Step 2 body)

> **This can't be undone.** Deleting this location also permanently deletes
> everything inside it: all sub-locations, current stock on hand, count history
> and submissions, its par template and par lines, and any alerts. *(Catalog
> items themselves are not deleted.)*

## Data / API layer

### `api.ts`
```ts
export async function deleteInventoryUnit(orgId: string, unitId: string): Promise<void>
// DELETE /api/organizations/{orgId}/units/{unitId}/
```
Mirror the shape/error handling of the existing `deleteItem`.

### `mutations.ts` — `useDeleteInventoryUnitMutation(orgId)`
`mutationFn: (unitId) => deleteInventoryUnit(orgId, unitId)`. On success:
- invalidate `inventoryKeys.units(orgId)` (the inventory list),
- if the deleted unit had a `parent`, invalidate
  `inventoryKeys.overview(orgId, parent)` (parent detail refreshes its child
  cards + subtree counts),
- if it was top-level (`parent == null`), invalidate
  `organizationKeys.subscription(orgId)` — mirrors
  `useCreateInventoryUnitMutation`'s entitlement handling (a location moves
  org-wide usage).

The mutation needs the `parent` value to branch invalidation; pass it through
the mutate variables (e.g. `{ unitId, parent }`) so `onSuccess` can read it.

## Navigation & feedback

On delete success: dismiss the sheet and call `router.back()`. That lands on the
parent location's detail (or the inventory list for a top-level location), which
refetches from the invalidations above. **No success toast** — this is a pushed
route, not a modal, and has no toast outlet; navigating back + the refreshed list
is the confirmation. Wiring toast infrastructure into a non-modal screen is out
of scope.

## Error handling

- Delete failure: surface `getErrorMessage(error)` inline in the sheet (keep the
  sheet open on the confirm step so the user sees it). No 409 is expected from
  the backend (unconditional cascade), but inline error covers network/5xx.

## Out of scope / YAGNI

- No rename/edit or other menu actions — delete only.
- No success toast.
- No backend changes.

## Files touched

- `src/components/icons.ts` — add `OverflowMenuIcon`.
- `src/features/inventory/api.ts` — add `deleteInventoryUnit`.
- `src/features/inventory/mutations.ts` — add `useDeleteInventoryUnitMutation`.
- `src/features/inventory/components/LocationActionsSheet.tsx` — new.
- `src/features/inventory/screens/LocationDetailScreen.tsx` — header button +
  sheet wiring.
