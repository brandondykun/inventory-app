# Item Catalog Management Screen — Design

**Date:** 2026-07-21
**Route:** `/item-catalog` (tab2)
**Status:** Approved, ready for implementation plan

## Goal

Turn the placeholder `(protected)/(tab2)/item-catalog.tsx` into the **definitive
manager for an organization's items** ("Catalog"): a paginated, searchable list
of every item in the org, where items can be created, edited, and deleted, plus
an info sheet explaining the screen.

## Scope

In scope:
- Fetch and display **all** org items in a paginated FlashList (infinite scroll).
- **Server-side search** (debounced) over the list.
- **Create** an item (reuse the existing minimal `CreateItemSheet`, plan-gated).
- **Edit** an item via a full-screen modal screen (fuller field set).
- **Delete** an item, with correct handling of the in-use (409) case.
- An **info** bottom sheet explaining the screen's functionality.

Out of scope (deferred):
- Editing `tracks_serial` and `parent` (kit grouping) — the two advanced item
  fields. The edit form exposes the "core + expiry warning" set (see below).
- Converting create into a full screen (create stays the existing bottom sheet).
- Bulk actions, sorting, or column/filter controls.

## Backend contract (already available)

Detail endpoint: `/api/organizations/{org_id}/items/{id}/`

| Action | Method | Success |
| --- | --- | --- |
| Retrieve | GET | 200 + item |
| Edit (partial) | PATCH | 200 + item |
| Delete | DELETE | 204 (empty body) |

- Auth: standard JWT (Bearer on mobile, HttpOnly cookie on web); any org member
  may edit/delete (no role gate in v1).
- Editable fields (all optional on PATCH): `name` (required, non-empty, ≤255),
  `description` (may be ""), `sku` (may be "", ≤100), `default_unit_of_measure`
  (UUID in same org, or null), `tracks_expiration` (bool), `tracks_serial`
  (bool), `expiration_warning_days` (int ≥0 or null → null = org default),
  `parent` (UUID in same org, or null).
- Read-only: `id`, `created_at`, `updated_at`.
- **Errors that matter to the UI:**
  - `400` per-field validation `{ "field": ["msg"] }` → map onto form fields.
  - `409` on delete when the item is still referenced (par lines, stock, …):
    `{ "detail": "Cannot delete: this record is still referenced by other
    records … Remove those references first." }` → surface this `detail`
    specifically, **not** as a generic error. Updates never hit the plan cap.
  - `404` foreign/absent item; `403` non-member.

## What's reused vs. new

**Reused as-is:**
- `useItemsQuery(orgId, search)` — infinite, paginated, server-side search.
- `useCreateItemMutation` + `CreateItemSheet` (create flow, plan-gated).
- `useUnitsOfMeasureQuery(orgId)` — resolve default-unit abbreviations.
- `useActiveOrganization()`, `useSubscriptionGate()` (`guard("items", …)`).
- `BottomSheet`, `TextInput`, `Switch`, `SelectableOption`, `Button`, `Text`.
- `getErrorMessage` (already returns a 409's `detail` string cleanly).
- `ModalCloseButton` (+ `useModalDismiss`) for the modal header close.
- FlashList + debounced-search patterns from `InventoryScreen` / `ItemPicker`.

**New:**
- API: `fetchItem`, `updateItem`, `deleteItem`.
- Types: `UpdateItemRequest`.
- Queries: `useItemQuery`; keys `inventoryKeys.item`.
- Mutations: `useUpdateItemMutation`, `useDeleteItemMutation`.
- Schema + helper: `editItemSchema`, `buildUpdateItemPayload`.
- Screens: `ItemCatalogScreen`, `EditItemScreen`.
- Components: `CatalogItemRow`, `CatalogInfoSheet`.

## File layout

Route folder conversion (public URL `/item-catalog` unchanged, so the
`OrganizationScreen` "Manage items" link keeps working):

```
app/(protected)/(tab2)/
  _layout.tsx                     # register item-catalog/[itemId] as fullScreenModal
  item-catalog/
    index.tsx                     # re-exports ItemCatalogScreen (list)
    [itemId].tsx                  # re-exports EditItemScreen (edit modal)
```

(The current `item-catalog.tsx` file is replaced by `item-catalog/index.tsx`.)

Feature layer:

```
features/inventory/
  api.ts                          # + fetchItem, updateItem, deleteItem
  types.ts                        # + UpdateItemRequest
  queries.ts                      # + useItemQuery, inventoryKeys.item
  mutations.ts                    # + useUpdateItemMutation, useDeleteItemMutation
  schemas.ts                      # + editItemSchema
  item-payload.ts                 # + buildUpdateItemPayload (new file)
  screens/
    ItemCatalogScreen.tsx
    EditItemScreen.tsx
  components/
    CatalogItemRow.tsx
    CatalogInfoSheet.tsx
  __tests__/
    schemas.test.ts               # + editItemSchema cases
    item-payload.test.ts          # buildUpdateItemPayload cases
```

## Component & data flow

### `ItemCatalogScreen` (list)

- `orgId` from `useActiveOrganization`.
- Local `search` state → debounced 250ms → `debounced` → `useItemsQuery(orgId,
  debounced)` (server-side search; each term caches separately).
- `useUnitsOfMeasureQuery(orgId)` → `Map<uomId, UomRef>` for row default-unit
  abbreviations.
- Flatten `data.pages.flatMap(p => p.results)`; `count` from `pages[0].count`.
- Bounded `max-w-2xl self-center` **FlashList** (mirrors `InventoryScreen`):
  - **ListHeaderComponent** — a *stable element* (not inline component) holding
    the search `TextInput` (Search icon) + a result count, so the field keeps
    focus across keystrokes.
  - **renderItem** → `CatalogItemRow`; `onPress` → `router.push(\`/item-catalog/${item.id}\`)`.
  - **ListEmptyComponent** — pending spinner (`isPending && orgId`), error +
    retry (`getErrorMessage`), or empty copy ("No items yet — create your first"
    vs "No items match your search" when searching).
  - **ListFooterComponent** — `isFetchingNextPage` spinner.
  - `onEndReached` → `fetchNextPage()` when `hasNextPage && !isFetchingNextPage`.
  - `maintainVisibleContentPosition={{ disabled: true }}` (same reasoning as
    `InventoryScreen`: top-anchored list, paginates at the bottom).
- **Header actions** — set via `<Stack.Screen options={{ title: "Catalog",
  headerRight }} />` rendered from within the screen (so the buttons reach the
  sheet refs / gate):
  - **Info** button (lucide `Info`) → present `CatalogInfoSheet`.
  - **Create** button (`AddItemIcon`) → `guard("items", () =>
    createSheetRef.current?.present())`.
- Sheets rendered at screen root: reused `CreateItemSheet` and `CatalogInfoSheet`
  (both ref-controlled). Creating an item invalidates the items lists (existing
  mutation behavior), so the new item appears without extra wiring.

### `CatalogItemRow`

Props: `item: Item`, `uomLabel?: string`, `onPress`.

- Layout mirrors the existing `ItemRow` visual language: a 40px rounded
  `bg-primary-soft` tile with `ItemIcon` (primary), name (semibold body).
- Subtitle line: SKU (caption) when present, and an `ExpiringIcon` + "Expiry"
  caption when `tracks_expiration`.
- Right side: default-unit abbreviation (`uomLabel`) as a muted caption when the
  item has one.
- Pressable with `active:opacity-70`; **no swipe gestures** (web-safe). Rows
  separated by a thin hairline (reuse/emulate `LocationListSeparator`).

### `EditItemScreen` (fullScreenModal)

- Registered in tab2 `_layout` with `presentation: "fullScreenModal"` (matches
  `ItemDetailScreen`; avoids page-sheet swipe/scroll coupling). Header: `title
  "Edit item"`, `headerLeft: ModalCloseButton`, `headerRight`: a **Save** button.
- Reads `itemId` via `useLocalSearchParams`.
- **Item data:** `useItemQuery(orgId, itemId)` (GET retrieve), with `initialData`
  seeded from the cached items pages so the form paints instantly; the fetch
  reconciles in the background. Pending-without-seed → spinner; error → message +
  retry.
- **Form:** React Hook Form + Zod (`editItemSchema`), `defaultValues` from the
  loaded item (reset when data arrives). Fields:
  - **name** — `TextInput`, required.
  - **SKU** — `TextInput`, optional.
  - **description** — multiline `TextInput`, optional.
  - **default unit** — `SelectableOption` list of org UoMs, tap-to-toggle to
    clear (nullable), matching `CreateItemSheet`.
  - **tracks-expiration** — `Switch`.
  - **expiration warning days** — numeric `TextInput`, shown **only when**
    tracks-expiration is on; blank = "use org default" (→ null).
- **Save** → `buildUpdateItemPayload(values)` → `useUpdateItemMutation`
  (PATCH). On success: toast "Item updated" + dismiss. On **400**: map field
  errors onto the form via `setError` (per-field), falling back to an inline
  message for non-field errors.
- **Delete** — a destructive "Delete item" text button at the bottom of the
  form. Tapping expands an **inline confirm** row ("Delete this item? This can't
  be undone." + Cancel / Delete) — no `Alert.alert` (web-safe). Confirm →
  `useDeleteItemMutation` (DELETE):
  - **204** → toast "Item deleted" + dismiss.
  - **409** → show the server's `detail` inline and keep the screen open (the
    user must remove references first).

### `CatalogInfoSheet`

- `BottomSheet` titled "About the Catalog", accented with `CatalogIcon`.
- Copy explains: the Catalog is every item the org tracks; search to find one;
  tap an item to edit it; use **+** to add a new item; items currently in use
  (on a par template or holding stock) can't be deleted until their references
  are removed.

## Data layer additions

`api.ts`:

```ts
fetchItem(orgId, itemId): Promise<Item>              // GET  detail
updateItem(orgId, itemId, payload): Promise<Item>    // PATCH detail
deleteItem(orgId, itemId): Promise<void>             // DELETE detail (204)
```

`types.ts`:

```ts
interface UpdateItemRequest {
  name?: string;
  sku?: string;
  description?: string;
  default_unit_of_measure?: string | null;
  tracks_expiration?: boolean;
  expiration_warning_days?: number | null;
}
```

`queries.ts`:

- `inventoryKeys.item(orgId, itemId)`.
- `useItemQuery(orgId, itemId)` — enabled when both ids known; `initialData`
  pulled from the cached items pages when present.

`mutations.ts`:

- `useUpdateItemMutation(orgId)` — PATCH; `onSuccess`: `setQueryData` for
  `inventoryKeys.item(orgId, id)` with the returned item, and invalidate the
  items prefix `[...inventoryKeys.all, "items", orgId]`. (No subscription
  invalidation — edits don't move the plan count.)
- `useDeleteItemMutation(orgId)` — DELETE; `onSuccess`: invalidate the items
  prefix **and** `organizationKeys.subscription(orgId)` (the item count drops).

## Schema & payload helper

`editItemSchema` (Zod):

- `name`: trimmed, min 1 ("Item name is required"), max 255.
- `sku`: trimmed, max 100, optional/"".
- `description`: trimmed, optional/"".
- `defaultUom`: string (UUID or "").
- `tracksExpiration`: boolean.
- `expirationWarningDays`: string; "" allowed (→ null); when set must be a
  non-negative integer.

`buildUpdateItemPayload(values): UpdateItemRequest` — maps form values to the
wire payload: `defaultUom "" → null`; `expirationWarningDays "" → null` else
`Number(...)`; `sku`/`description` pass through (incl. ""). Sends the managed
field set via PATCH.

## Error handling summary

- **List:** pending / error+retry / empty states in `ListEmptyComponent`.
- **Edit save:** 400 field errors → `setError` per field; other errors → inline
  message via `getErrorMessage`.
- **Delete:** 409 → inline `detail` message, screen stays open; other errors →
  inline message; 204 → toast + dismiss.

## Cross-platform (web) notes

- No swipe-to-delete or swipe gestures; tap-to-edit + inline confirm only.
- No `Alert.alert` (not web-safe) — inline confirm row instead.
- Bounded list width (`max-w-2xl self-center`) so web isn't a full-width column.
- `fullScreenModal` + header X (`ModalCloseButton`) works on web and native.

## Testing

- `editItemSchema` unit tests (extend `schemas.test.ts`): name required;
  sku/description optional; `expirationWarningDays` "" allowed, negatives and
  non-integers rejected.
- `buildUpdateItemPayload` unit tests: `"" → null` for default unit and warning
  days; numeric parse; "" description/sku preserved.
- Manual E2E and final merge handled by the maintainer.
