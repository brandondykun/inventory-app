# Add Items to a Location — Design

- **Date:** 2026-07-07
- **Status:** Approved (design); pending implementation plan
- **Feature area:** `src/features/inventory`

## Summary

Build a screen that lets a user stock a location with inventory. Reached from the
**"Add an item"** button on `LocationDetailEmpty` (and, later, the populated
location detail). The screen supports adding many items in one sitting, one at a
time, each committed immediately as a stock adjustment. It can also create a new
catalog item (and a new unit of measure) inline when the thing being stocked
isn't in the catalog yet.

## Background: the data model

Three distinct concepts on the API (`api/apps/inventory`), and the screen touches
all three:

| Concept | Model | Meaning |
|---------|-------|---------|
| Catalog definition | `Item` | The "what" — e.g. "Gauze 4x4". Org-wide, not tied to a location or quantity. |
| Believed on-hand | `StockLot` (read-only via API) | Quantity of one item, in one location, for one expiration lot. Keyed by `(unit, item, expiration_date, lot_number)`. |
| Ledger entry | `StockAdjustment` (append-only) | A single add/remove. Posting one upserts the matching `StockLot`. |

A single item can have multiple stock lots in one location — one per distinct
`(expiration_date, lot_number)`.

**You never write a `StockLot` directly.** The screen POSTs a `StockAdjustment`
(always `adjustment_type: "add"`), and the server materializes or updates the
`StockLot` as a side effect. So a single "Add" results in up to three writes:

| Situation | Writes |
|-----------|--------|
| Brand-new item, never stocked here | `POST item` → `POST adjustment` → server creates the StockLot |
| Existing item, first time in this location | `POST adjustment` → server creates a new StockLot |
| Existing item already stocked here (same expiry/lot) | `POST adjustment` → server bumps the existing StockLot |

`ParTemplate` (the "should-be" ideal list) is **unrelated** and **not required** —
users can stock a location with zero par templates.

## Decisions

- **Flow shape (option 3):** add one item at a time, but stay on the screen. After
  a successful Add, the form resets and a running "added this session" list grows;
  a **Done** button returns to the location. Fast repeat entry, one clean form, and
  it matches the append-only ledger (one adjustment per Add).
- **Inline create-item sheet fields:** `name` (required), `default unit of measure`,
  `tracks expiration` toggle. Nothing else. SKU, description, tracks-serial,
  expiration-warning-days, and parent/kit are deferred to a future full "edit item"
  screen — they aren't needed while stocking a shelf.
- **Expiration date:** shown only when the selected item tracks expiration, and
  **required** in that case (enforced in Zod, mirroring the server). Hidden and sent
  as null otherwise.
- **Lot number:** deferred. Defaults to blank server-side. May return later behind
  an "advanced" disclosure.
- **Date picker:** mobile-only first iteration via `@react-native-community/datetimepicker`
  (new dependency). Guarded so **web renders a disabled placeholder instead of
  crashing**; full cross-platform web support is a separate later task.
- **Unit of measure:** prefilled on the stocking form from the chosen item's default;
  editable. Required only when the item has no default (matches the server rule).

## API contract (verified)

### Create item — `POST /api/organizations/{orgId}/items/`
Body fields used by the inline sheet: `name` (required), `default_unit_of_measure`
(uuid | null), `tracks_expiration` (bool). Server rejects a UoM that doesn't belong
to the org. Returns the created item (with `id`, `tracks_expiration`,
`default_unit_of_measure`).

### List / search items — `GET /api/organizations/{orgId}/items/`
Paginated (page-number, `page`/`page_size`, `max_page_size` 100). Used to populate
the item picker. **Requires a backend change:** `ItemListCreateView` gains a
`?search=` query param that case-insensitively matches `name` or `sku`, so the
picker searches server-side and scrolls through hundreds of items via
`useInfiniteQuery` rather than capping at one page. Existing `parent` /
`tracks_expiration` filters are unchanged.

### Units of measure — `GET|POST /api/organizations/{orgId}/units-of-measure/`
List for the UoM picker; POST `{ name, abbreviation? }` for inline create.

### Create stock adjustment — `POST /api/organizations/{orgId}/units/{unitId}/adjustments/`
The screen's core write. Request body:

| Field | Required | Notes |
|-------|----------|-------|
| `item` | yes | uuid of the catalog item |
| `adjustment_type` | yes | always `"add"` from this screen |
| `quantity` | yes | decimal, server rejects `<= 0` |
| `unit_of_measure` | no* | uuid; server defaults from the item's default UoM when omitted, 400s if the item has no default and none is sent. We send it explicitly. |
| `expiration_date` | conditional | required when `item.tracks_expiration` (server-enforced); rejected when the item does not track expiration |
| `lot_number` | no | deferred; omitted |
| `reason` | no | omitted |

`unit` and `created_by` are set server-side from the URL + auth. Posting is atomic:
it applies the adjustment, upserts the StockLot, and re-evaluates low-quantity
alerts.

## Frontend architecture

### Navigation
Flat route, matching the existing `locations/create-subdivision` convention (params,
not nested folders):

- Route re-export: `src/app/(protected)/(tab1)/locations/add-items.tsx`
- Registered in `(tab1)/_layout.tsx`: `<Stack.Screen name="locations/add-items" options={{ title: "Add items" }} />`
- Screen impl: `src/features/inventory/screens/AddItemsScreen.tsx`, reads
  `id` + `name` from `useLocalSearchParams`.
- `LocationDetailScreen.tsx`: replace `onAddItems={comingSoon(...)}` with
  `router.push({ pathname: "/locations/add-items", params: { id, name } })`.

### Data layer (`src/features/inventory/`)

| File | Additions |
|------|-----------|
| `types.ts` | `Item`, `UnitOfMeasure`, `StockAdjustment`, plus `CreateItemRequest`, `CreateUnitOfMeasureRequest`, `CreateStockAdjustmentRequest` |
| `api.ts` | `fetchItems(orgId, { search, page })`, `createItem(orgId, body)`, `fetchUnitsOfMeasure(orgId)`, `createUnitOfMeasure(orgId, body)`, `createStockAdjustment(orgId, unitId, body)` |
| `queries.ts` | `useItemsQuery` (infinite + search), `useUnitsOfMeasureQuery`; new keys `items(orgId, search)`, `unitsOfMeasure(orgId)` |
| `mutations.ts` | `useCreateItemMutation`, `useCreateUnitOfMeasureMutation`, `useCreateStockAdjustmentMutation` (invalidate the location `overview` + item/UoM lists on success) |
| `schemas.ts` | `createItemSchema` (name, defaultUom, tracksExpiration), `stockAdjustmentSchema` (item, quantity, uom, conditional expirationDate) |

### Components

- **`AddItemsScreen`** — owns the "added this session" running list and the form;
  orchestrates picker/sheet refs (mirrors `CreateLocationScreen` +
  `UnitTypePicker`/`CreateUnitTypeSheet`).
- **`AddItemForm`** — item picker field → quantity + UoM row → conditional
  expiration field → `Add` / `Done`. On successful Add: prepend to the session list,
  reset, keep focus for the next entry.
- **`ItemPicker`** + **`CreateItemSheet`** — bottom-sheet searchable item list with
  an inline "+ Create item" affordance opening the 3-field sheet.
- **`UomPicker`** + **`CreateUomSheet`** — same pattern; UoM prefills from the
  chosen item's default, editable.
- **`ExpirationDateField`** — wraps `@react-native-community/datetimepicker`, shown
  only when the selected item tracks expiration; web-guarded (disabled placeholder).

## UX flow (option 3)

1. User taps "Add an item" on an empty location → navigates to Add items.
2. Item field: pick from the searchable list, or "+ Create item" (name + default
   UoM + tracks-expiration) → new item is auto-selected.
3. Quantity + UoM (UoM prefilled from the item's default; editable; UoM picker also
   supports inline create).
4. If the item tracks expiration, a required expiration-date field appears.
5. **Add** → POSTs the adjustment (and the item first, if newly created). On
   success: the item joins the "added this session" list, the form resets, focus
   returns to the item field.
6. Repeat as needed. **Done** returns to the location detail, which refetches and
   now shows the stocked items.

## Error handling & edge cases

- **Empty catalog first-run:** the item picker's empty state's primary action *is*
  "+ Create item" — never a dead end.
- **Item with no default UoM:** the stocking form's UoM field becomes required
  (Zod), matching the server's 400.
- **Partial failure:** each Add is one atomic POST; a failure shows an inline error
  and leaves the form intact to retry — no half-saved batch to reconcile.
- **Invalidation:** each successful Add invalidates the location `overview` so the
  count/rows are fresh when the user hits Done.
- **Web + date picker:** the expiration field is guarded so the web build renders a
  disabled placeholder rather than crashing on the native-only module.

## Testing

- Zod unit tests: conditional expiration (required iff tracks-expiration), quantity
  `> 0`, UoM required when the item has no default.
- Form test: selecting an expiration-tracked item reveals and requires the date
  field; selecting a non-tracking item hides it.
- Mutation test: successful Add invalidates the location overview.

## Out of scope / deferred

- Editing or removing already-added stock from this screen (corrections are separate
  adjustments per the ledger model).
- Lot number, SKU, description, tracks-serial, warning-days, parent/kit at
  create-time.
- Full cross-platform (web) date picker — separate task.
- Remove/reduce adjustments (`adjustment_type: "remove"`) — this screen only adds.
