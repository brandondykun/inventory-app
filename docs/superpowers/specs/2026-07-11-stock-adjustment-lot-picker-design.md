# Stock Adjustment Lot Picker — Design

## Goal
Wire up the **Add 1** and **Use 1** buttons on the Item Details screen
(`ItemDetailScreen` / `OnHandCard`) so they record stock adjustments against the
`POST /api/organizations/{orgId}/units/{unitId}/adjustments/` endpoint, with
proper loading and error states, and the on-hand number updating on success.

An item's stock in a location is stored as one or more **StockLots** keyed by
`(expiration_date, lot_number)`. The Item Details screen shows the on-hand
**summed across all lots** — it is not a single-lot view. So an adjustment must
target a specific lot: a `remove` names the lot it draws from, and an `add`
either tops up an existing lot or creates a new one. For **expiration-tracked**
items this requires choosing a lot, so those buttons open a picker sheet.
**Non-tracked** items have exactly one implicit lot and adjust in one tap.

## Backend
**No API change required.** Everything needed already exists:
- `GET /…/units/{unitId}/stock-lots/?item={itemId}` — paginated `StockLot` list
  (`id`, `item`, `quantity`, `unit_of_measure`, `expiration_date`, `lot_number`,
  timestamps).
- `POST /…/units/{unitId}/adjustments/` already accepts `adjustment_type`
  (`add`/`remove`), `quantity`, optional `unit_of_measure` (falls back to the
  item's `default_unit_of_measure`), `expiration_date`, and `lot_number`. Server
  rules: `add` on a tracked item requires `expiration_date`; `remove` must match
  an existing lot and cannot exceed its quantity.

## Scope
- Remove the second button row (**Use 2**, **Restock +50**) entirely. Only
  **Use 1** and **Add 1** remain.
- Wire Use 1 / Add 1 for both non-tracked (direct) and tracked (via sheet) items.
- Lots are identified by **expiration date only**; `lot_number` is passed through
  from existing lots but never set by the user (blank on new lots).

### Out of scope (later)
- Custom-amount quick buttons for non-tracked items.
- Surfacing/editing `lot_number` in the UI.
- Web date entry for creating a new lot (see Web below).

## Interaction flow
- **Non-tracked item:** Use 1 / Add 1 fire immediately — one adjustment of
  quantity `1` (`remove` / `add`), no lot fields. `Use 1` is disabled when
  `on_hand ≤ 0`. Per-button spinner while pending; failure → error toast.
- **Tracked item:** Use 1 / Add 1 open a `StockAdjustSheet` in mode `use` / `add`
  instead of firing. `Use 1` disabled when `on_hand ≤ 0`.

## Data layer
- **`types.ts`**: add a `StockLot` interface. Update `CreateStockAdjustmentRequest`
  to widen `adjustment_type` to `"add" | "remove"`, make `unit_of_measure`
  optional (server falls back to the item default), and add optional
  `lot_number?: string` (to target an exact lot on remove/top-up).
- **`api.ts`**: `fetchItemStockLots(orgId, unitId, itemId) → Paginated<StockLot>`
  (`GET stock-lots/?item={itemId}`). An item has few lots, so page one suffices.
- **`queries.ts`**: add `inventoryKeys.stockLots(orgId, unitId, itemId)` and
  `useItemStockLotsQuery(...)`, enabled only when all ids are known **and** the
  item is expiration-tracked.
- **`mutations.ts`**: extend `useCreateStockAdjustmentMutation`'s `onSuccess` to
  also invalidate the **stock-lots** and **item-adjustments** key prefixes (so the
  sheet's lot list and the Recent-activity feed refresh), in addition to the
  existing overview-tree invalidation.

## Components

### `StockAdjustSheet` (`features/inventory/components/StockAdjustSheet.tsx`)
Props: `{ mode: "add" | "use"; orgId; unitId; item; initialQuantity?: string }`
plus a forwarded `BottomSheetRef`. Built on the app's `BottomSheet` (scrollable).

- Fetches lots via `useItemStockLotsQuery`; spinner while pending, `getErrorMessage`
  inline on error.
- **Lot list:** one selectable row per lot — expiration date (or "No date"),
  quantity on hand + uom abbreviation. Sorted earliest-expiration first.
- **use mode:** select-only; **earliest-expiring lot preselected (FEFO)**. Empty
  list → "No stock to use", confirm disabled.
- **add mode:** same list (tap to top up) **plus a "New lot" row** that reveals the
  existing `ExpirationDateField`.
- **Quantity:** numeric `TextInput`, defaults to `initialQuantity ?? "1"`, editable.
- **Confirm** (`Button` with `loading`) builds the payload and calls the shared
  `useCreateStockAdjustmentMutation`:
  - *use:* `{ item, adjustment_type:"remove", quantity, unit_of_measure:
    lot.unit_of_measure, expiration_date: lot.expiration_date, lot_number:
    lot.lot_number }`
  - *add → existing lot:* same with `adjustment_type:"add"` and the lot's
    date/lot_number/uom.
  - *add → new lot:* `adjustment_type:"add"`, `expiration_date` = picked date,
    `lot_number` omitted (blank), `unit_of_measure` = the item's uom.
- On success: dismiss the sheet (the on-hand number refreshes via invalidation).
  On error: inline error text; sheet stays open.

### `OnHandCard` / `ItemDetailScreen` integration
- Pass `orgId` + `unitId` into `OnHandCard`.
- Remove the second button row and the `noop` stub.
- Hold one `StockAdjustSheet` instance driven by a `mode` state set on tap.
- Use 1 / Add 1 handlers: if `item.tracks_expiration` → set mode + `present()`;
  else fire `useCreateStockAdjustmentMutation` directly with quantity `1`.
- Direct (non-tracked) path: per-button spinner via
  `mutation.variables?.adjustment_type`; disable both while pending; errors →
  error toast (no inline room on the card).

## Helpers (pure, unit-tested)
- `buildLotAdjustmentPayload(...)` — pure function producing the
  `CreateStockAdjustmentRequest` for each branch (use / add-existing / add-new),
  selecting the right uom, date, and lot_number. Mirrors the existing
  `adjustment-payload.ts` / `buildAdjustmentPayload` pattern.
- A small Zod schema (in `schemas.ts`, app forms convention) validating: quantity
  is a number `> 0`; add-new-lot requires a date; use requires a selected lot. A
  soft client check warns when a `use` quantity exceeds the selected lot's
  on-hand (the backend enforces this too).

## Cross-cutting
- Styling via semantic Tailwind classes / `useThemeColors`; light + dark. Follows
  theming, web-styling, data-fetching, forms, and nomenclature skills.
- **Web:** use-mode and existing-lot top-up work on web. New-lot creation is inert
  on web — `ExpirationDateField` renders a disabled "available in the mobile app"
  note there — consistent with the current Add-items limitation. No new
  web-specific work.

## Testing
- Unit tests (Jest, `src/features/inventory/__tests__`) for
  `buildLotAdjustmentPayload`: use targets the selected lot; add-existing uses the
  lot's date/uom/lot_number; add-new uses the picked date, item uom, and blank
  lot_number; FEFO selection picks the earliest expiration; quantity validation
  rejects zero/negative/non-numeric.
- No new backend tests (no API change).
- Screen verified by running the app: non-tracked one-tap add/use updates the
  number; tracked add/use opens the sheet, picks/creates a lot, and updates on
  success; error and loading states render.
