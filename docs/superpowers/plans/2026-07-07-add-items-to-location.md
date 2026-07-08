# Add Items to a Location — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an "Add items" screen, reachable from a location's "Add an item" button, that stocks a location by adding one item at a time (picking or inline-creating the catalog item) and posting a stock adjustment per add, staying on-screen for fast repeat entry.

**Architecture:** Extend the existing `src/features/inventory` vertical (api → queries → mutations → schemas → components → screens), mirroring the established `UnitTypePicker` + `CreateUnitTypeSheet` picker-with-inline-create pattern for both items and units of measure. Pure validation/payload logic is factored into Zod schemas and small builder functions covered by Jest unit tests; UI is verified by TypeScript, lint, and manual runs.

**Tech Stack:** Expo SDK 56 + expo-router, React Native, TanStack React Query, React Hook Form + Zod, NativeWind, `@gorhom/bottom-sheet`, `@react-native-community/datetimepicker` (new), `jest-expo` (new, dev).

## Global Constraints

- **Expo SDK 56.** Before writing code that touches an Expo/RN API, consult `https://docs.expo.dev/versions/v56.0.0/`. Install native deps with `npx expo install <pkg>` (never a bare npm pin) so the SDK-compatible version is chosen.
- **Path alias:** `@/*` → `./src/*` (from `tsconfig.json`).
- **Server state** goes through React Query in `api.ts`/`queries.ts`/`mutations.ts` — never `useEffect`+`useState` fetching (data-fetching skill).
- **Forms** use React Hook Form + Zod via `@hookform/resolvers/zod`, wired with `Controller` to the themed inputs (forms skill).
- **Styling** uses semantic NativeWind classes / `useThemeColors()` — no raw hex (theming skill). App ships to web AND native (web-styling skill), EXCEPT the date picker, which is mobile-only this iteration and MUST be web-guarded so the web build does not crash.
- **Stock adjustments from this screen are always `adjustment_type: "add"`.**
- **Item search is server-side + paginated.** Task 0 adds a `?search=` param to `ItemListCreateView` (case-insensitive `name`/`sku` match). The item picker searches server-side and pages through results with `useInfiniteQuery` — never a single-page cap (per the data-fetching skill: paginated endpoints use `useInfiniteQuery`, never single-page-and-map). Units of measure stay a single large page (`page_size: 100`) — they're few per org, matching the existing `unit-types` precedent.
- **This plan spans two repos.** Task 0 is in the Django API (`/Users/brandon/repos/inventory-app/api`, run with `pytest`); Tasks 1–11 are in the Expo app (`/Users/brandon/repos/inventory-app/app`). Task 0 must land before the item picker can be exercised end-to-end (Task 11 manual verification).
- **Commits:** Conventional Commits prefix (`feat`/`fix`/`chore`/…). Do NOT add a `Co-Authored-By: Claude` trailer.
- **Per-task verification:** every non-test task ends by running `npx tsc --noEmit` and `npx expo lint` and confirming both pass; test tasks also run `npm test`.

---

### Task 0: Backend — item name/SKU search

Adds server-side `?search=` to the item list endpoint so the picker can search and page through hundreds of items. Lives in the **API repo** (`/Users/brandon/repos/inventory-app/api`), TDD with pytest.

**Files:**
- Modify: `apps/inventory/views.py` (import + `ItemListCreateView.get_queryset`)
- Test: `apps/inventory/tests/test_items_api.py` (append)

**Interfaces:**
- Produces: `GET /api/organizations/{orgId}/items/?search=<q>` filters the org-scoped queryset to items whose `name` or `sku` contains `<q>` (case-insensitive). `parent` / `tracks_expiration` filters unchanged.

- [ ] **Step 1: Write the failing test**

Append to `apps/inventory/tests/test_items_api.py`:

```python
@pytest.mark.django_db
def test_search_matches_name_or_sku(client_for):
    org = OrganizationFactory()
    Item.objects.create(organization=org, name="Gauze 4x4", sku="GZ-44")
    Item.objects.create(organization=org, name="Saline 1L", sku="SAL-1")
    Item.objects.create(organization=org, name="Bandage", sku="BND")
    c = client_for(org.owner)

    by_name = c.get(items_url(org), {"search": "gauze"})
    assert [r["name"] for r in by_name.data["results"]] == ["Gauze 4x4"]

    by_sku = c.get(items_url(org), {"search": "sal-1"})
    assert [r["name"] for r in by_sku.data["results"]] == ["Saline 1L"]

    no_match = c.get(items_url(org), {"search": "zzz"})
    assert no_match.data["results"] == []
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `uv run pytest apps/inventory/tests/test_items_api.py -k search -q`
Expected: FAIL — search is ignored, so `by_name`/`by_sku` return all three items.

- [ ] **Step 3: Add the `Q` import**

In `apps/inventory/views.py`, change line 10:

```python
from django.db.models import ProtectedError, Q
```

- [ ] **Step 4: Filter on search in the queryset**

In `ItemListCreateView.get_queryset`, add the search filter just before `return qs`:

```python
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(sku__icontains=search))
        return qs
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `uv run pytest apps/inventory/tests/test_items_api.py -q`
Expected: PASS (the new test and the existing item tests all green).

- [ ] **Step 6: Commit (in the API repo)**

```bash
cd /Users/brandon/repos/inventory-app/api
git add apps/inventory/views.py apps/inventory/tests/test_items_api.py
git commit -m "feat: add name/sku search to item list endpoint"
```

---

### Task 1: Jest harness + stock-adjustment schema

Stands up the test runner (folded in here because this is the first task that needs it) and TDDs the highest-risk pure logic: the conditional expiration rule.

**Files:**
- Modify: `package.json` (add devDeps, `test` script, `jest` config)
- Create: `src/features/inventory/schemas.ts` is MODIFIED (append), `src/features/inventory/__tests__/schemas.test.ts`

**Interfaces:**
- Produces: `stockAdjustmentSchema` (Zod schema) and `type StockAdjustmentInput = { item: string; quantity: string; unitOfMeasure: string; tracksExpiration: boolean; expirationDate: Date | null }`, exported from `src/features/inventory/schemas.ts`.

- [ ] **Step 1: Install the test toolchain**

Run: `npx expo install jest-expo jest @types/jest --dev`
Expected: the three packages appear under `devDependencies` in `package.json`.

- [ ] **Step 2: Add the Jest config + script to `package.json`**

Add a `test` script and a `jest` block (the `moduleNameMapper` makes the `@/*` alias resolve in tests):

```json
{
  "scripts": {
    "test": "jest"
  },
  "jest": {
    "preset": "jest-expo",
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1"
    },
    "testMatch": ["**/__tests__/**/*.test.ts"]
  }
}
```

(Merge `"test": "jest"` into the existing `scripts` object; do not remove the current scripts.)

- [ ] **Step 3: Write the failing test**

Create `src/features/inventory/__tests__/schemas.test.ts`:

```ts
import { stockAdjustmentSchema } from "../schemas";

const base = {
  item: "item-1",
  quantity: "12",
  unitOfMeasure: "uom-1",
  tracksExpiration: false,
  expirationDate: null as Date | null,
};

describe("stockAdjustmentSchema", () => {
  it("accepts a valid non-expiration add", () => {
    expect(stockAdjustmentSchema.safeParse(base).success).toBe(true);
  });

  it("requires an expiration date when the item tracks expiration", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      tracksExpiration: true,
      expirationDate: null,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["expirationDate"]);
    }
  });

  it("accepts an expiration-tracked add with a date", () => {
    const result = stockAdjustmentSchema.safeParse({
      ...base,
      tracksExpiration: true,
      expirationDate: new Date(2026, 5, 1),
    });
    expect(result.success).toBe(true);
  });

  it.each(["0", "-1", "abc", ""])("rejects quantity %p", (quantity) => {
    expect(stockAdjustmentSchema.safeParse({ ...base, quantity }).success).toBe(
      false,
    );
  });

  it("rejects a missing item", () => {
    expect(
      stockAdjustmentSchema.safeParse({ ...base, item: "" }).success,
    ).toBe(false);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm test -- schemas`
Expected: FAIL — `stockAdjustmentSchema` is not exported yet (import error / undefined).

- [ ] **Step 5: Implement the schema**

Append to `src/features/inventory/schemas.ts`:

```ts
/**
 * Stock-adjustment (stocking) form. `quantity` is a decimal string parsed to a
 * positive number; `unitOfMeasure` is always required in the form (it is
 * pre-filled from the item's default when the item has one). `tracksExpiration`
 * is derived from the selected item, not user-entered; when true an
 * `expirationDate` is required — mirroring the API's server-side rule.
 */
export const stockAdjustmentSchema = z
  .object({
    item: z.string().min(1, "Select an item"),
    quantity: z
      .string()
      .trim()
      .min(1, "Enter a quantity")
      .refine((v) => {
        const n = Number(v);
        return Number.isFinite(n) && n > 0;
      }, "Quantity must be greater than zero"),
    unitOfMeasure: z.string().min(1, "Select a unit"),
    tracksExpiration: z.boolean(),
    expirationDate: z.date().nullable(),
  })
  .superRefine((val, ctx) => {
    if (val.tracksExpiration && !val.expirationDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expirationDate"],
        message: "Expiration date is required for this item",
      });
    }
  });

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm test -- schemas`
Expected: PASS (all cases green).

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json src/features/inventory/schemas.ts src/features/inventory/__tests__/schemas.test.ts
git commit -m "test: add jest harness and stock-adjustment schema"
```

---

### Task 2: Data contracts, create schemas, and payload builders

Adds the wire types and the remaining pure logic (create-item/create-uom schemas + the functions that turn form values into request bodies), all TDD.

**Files:**
- Modify: `src/features/inventory/types.ts` (append), `src/features/inventory/schemas.ts` (append)
- Create: `src/features/inventory/adjustment-payload.ts`, `src/features/inventory/__tests__/adjustment-payload.test.ts`
- Modify: `src/features/inventory/__tests__/schemas.test.ts` (append create-schema cases)

**Interfaces:**
- Consumes: `StockAdjustmentInput` (Task 1).
- Produces:
  - Types in `types.ts`: `UnitOfMeasure`, `Item`, `StockAdjustment`, `CreateItemRequest`, `CreateUnitOfMeasureRequest`, `CreateStockAdjustmentRequest` (exact shapes below).
  - `createItemSchema` + `type CreateItemInput = { name: string; defaultUom: string; tracksExpiration: boolean }`.
  - `createUomSchema` + `type CreateUomInput = { name: string; abbreviation?: string }`.
  - `toIsoDateString(date: Date): string`, `buildAdjustmentPayload(input: StockAdjustmentInput): CreateStockAdjustmentRequest`, `buildItemPayload(input: CreateItemInput): CreateItemRequest`.

- [ ] **Step 1: Add the wire types**

Append to `src/features/inventory/types.ts`:

```ts
/** A unit of measure — how an item's quantity is counted (each, box, bag…). */
export interface UnitOfMeasure {
  id: string; // UUID
  name: string;
  abbreviation: string;
}

/** A catalog item ("the what"). FKs are serialized as UUIDs, not nested. */
export interface Item {
  id: string; // UUID
  name: string;
  description: string;
  sku: string;
  default_unit_of_measure: string | null; // UnitOfMeasure UUID
  tracks_expiration: boolean;
  tracks_serial: boolean;
  expiration_warning_days: number | null;
  parent: string | null; // parent Item UUID (kit/container)
  created_at: string;
  updated_at: string;
}

/** A stock-adjustment ledger entry as returned by the API. */
export interface StockAdjustment {
  id: string;
  item: string;
  unit_of_measure: string;
  adjustment_type: "add" | "remove";
  quantity: string; // DRF decimal string
  expiration_date: string | null; // ISO date
  lot_number: string;
  reason: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Payload for creating a catalog item (writable fields used by this flow). */
export interface CreateItemRequest {
  name: string;
  tracks_expiration: boolean;
  default_unit_of_measure?: string; // omitted when none chosen
}

/** Payload for creating a unit of measure. */
export interface CreateUnitOfMeasureRequest {
  name: string;
  abbreviation?: string;
}

/** Payload for adding stock. `adjustment_type` is always "add" from this screen. */
export interface CreateStockAdjustmentRequest {
  item: string;
  adjustment_type: "add";
  quantity: string; // decimal string
  unit_of_measure: string;
  expiration_date?: string; // ISO date; omitted unless the item tracks expiration
}
```

- [ ] **Step 2: Write the failing create-schema tests**

Append to `src/features/inventory/__tests__/schemas.test.ts`:

```ts
import { createItemSchema, createUomSchema } from "../schemas";

describe("createItemSchema", () => {
  it("accepts a name-only item", () => {
    expect(
      createItemSchema.safeParse({
        name: "Gauze 4x4",
        defaultUom: "",
        tracksExpiration: false,
      }).success,
    ).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(
      createItemSchema.safeParse({
        name: "  ",
        defaultUom: "",
        tracksExpiration: false,
      }).success,
    ).toBe(false);
  });
});

describe("createUomSchema", () => {
  it("accepts a name with optional abbreviation", () => {
    expect(createUomSchema.safeParse({ name: "Each", abbreviation: "ea" }).success).toBe(true);
    expect(createUomSchema.safeParse({ name: "Box" }).success).toBe(true);
  });

  it("rejects an empty name", () => {
    expect(createUomSchema.safeParse({ name: "" }).success).toBe(false);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npm test -- schemas`
Expected: FAIL — `createItemSchema` / `createUomSchema` not exported.

- [ ] **Step 4: Implement the create schemas**

Append to `src/features/inventory/schemas.ts`:

```ts
/**
 * Inline create-item form (used while stocking). Minimal by design: name,
 * an optional default unit of measure (a `UnitOfMeasure` UUID, or "" for none),
 * and whether the item tracks expiration. SKU/description/serial/parent are
 * deferred to a future full item editor.
 */
export const createItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(255),
  defaultUom: z.string(), // UUID or ""
  tracksExpiration: z.boolean(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;

/**
 * Inline create-unit-of-measure form. `name` is required (model caps it at 50);
 * `abbreviation` is optional (model caps it at 10).
 */
export const createUomSchema = z.object({
  name: z.string().trim().min(1, "Unit name is required").max(50),
  abbreviation: z.string().trim().max(10).optional(),
});

export type CreateUomInput = z.infer<typeof createUomSchema>;
```

- [ ] **Step 5: Write the failing payload-builder tests**

Create `src/features/inventory/__tests__/adjustment-payload.test.ts`:

```ts
import {
  buildAdjustmentPayload,
  buildItemPayload,
  toIsoDateString,
} from "../adjustment-payload";

describe("toIsoDateString", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(toIsoDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toIsoDateString(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("buildAdjustmentPayload", () => {
  const base = {
    item: "item-1",
    quantity: " 12 ",
    unitOfMeasure: "uom-1",
    tracksExpiration: false,
    expirationDate: null as Date | null,
  };

  it("builds an add payload without expiration when the item does not track it", () => {
    expect(buildAdjustmentPayload(base)).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "12",
      unit_of_measure: "uom-1",
    });
  });

  it("includes expiration_date when tracked", () => {
    expect(
      buildAdjustmentPayload({
        ...base,
        tracksExpiration: true,
        expirationDate: new Date(2026, 5, 1),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "12",
      unit_of_measure: "uom-1",
      expiration_date: "2026-06-01",
    });
  });
});

describe("buildItemPayload", () => {
  it("omits default_unit_of_measure when none chosen", () => {
    expect(
      buildItemPayload({ name: " Gauze ", defaultUom: "", tracksExpiration: true }),
    ).toEqual({ name: "Gauze", tracks_expiration: true });
  });

  it("includes default_unit_of_measure when chosen", () => {
    expect(
      buildItemPayload({ name: "Gauze", defaultUom: "uom-1", tracksExpiration: false }),
    ).toEqual({ name: "Gauze", tracks_expiration: false, default_unit_of_measure: "uom-1" });
  });
});
```

- [ ] **Step 6: Run to verify failure**

Run: `npm test -- adjustment-payload`
Expected: FAIL — module `../adjustment-payload` not found.

- [ ] **Step 7: Implement the builders**

Create `src/features/inventory/adjustment-payload.ts`:

```ts
import type { CreateItemInput, StockAdjustmentInput } from "./schemas";
import type { CreateItemRequest, CreateStockAdjustmentRequest } from "./types";

/** Local calendar date as `YYYY-MM-DD` (what DRF's DateField expects). */
export function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Turn validated stocking-form values into an "add" stock-adjustment body. */
export function buildAdjustmentPayload(
  input: StockAdjustmentInput,
): CreateStockAdjustmentRequest {
  return {
    item: input.item,
    adjustment_type: "add",
    quantity: input.quantity.trim(),
    unit_of_measure: input.unitOfMeasure,
    ...(input.tracksExpiration && input.expirationDate
      ? { expiration_date: toIsoDateString(input.expirationDate) }
      : {}),
  };
}

/** Turn validated create-item values into an item-creation body. */
export function buildItemPayload(input: CreateItemInput): CreateItemRequest {
  return {
    name: input.name.trim(),
    tracks_expiration: input.tracksExpiration,
    ...(input.defaultUom ? { default_unit_of_measure: input.defaultUom } : {}),
  };
}
```

- [ ] **Step 8: Run all tests + typecheck**

Run: `npm test` then `npx tsc --noEmit`
Expected: all tests PASS; no type errors.

- [ ] **Step 9: Commit**

```bash
git add src/features/inventory/types.ts src/features/inventory/schemas.ts src/features/inventory/adjustment-payload.ts src/features/inventory/__tests__
git commit -m "feat: add item/uom/adjustment types, schemas, and payload builders"
```

---

### Task 3: API functions

Thin HTTP wrappers (no unit tests — verified by `tsc`), matching `api.ts` conventions.

**Files:**
- Modify: `src/features/inventory/api.ts`

**Interfaces:**
- Consumes: `Item`, `UnitOfMeasure`, `StockAdjustment`, `CreateItemRequest`, `CreateUnitOfMeasureRequest`, `CreateStockAdjustmentRequest` (Task 2); `Paginated` from `@/features/organizations/types`.
- Produces: `fetchItems(orgId, page, search): Promise<Paginated<Item>>`, `createItem(orgId, payload): Promise<Item>`, `fetchUnitsOfMeasure(orgId): Promise<Paginated<UnitOfMeasure>>`, `createUnitOfMeasure(orgId, payload): Promise<UnitOfMeasure>`, `createStockAdjustment(orgId, unitId, payload): Promise<StockAdjustment>`.

- [ ] **Step 1: Extend the type import**

In `src/features/inventory/api.ts`, add the new names to the existing `./types` import block:

```ts
import type {
  CreateInventoryUnitRequest,
  CreateItemRequest,
  CreateStockAdjustmentRequest,
  CreateUnitOfMeasureRequest,
  CreateUnitTypeRequest,
  InventoryUnit,
  Item,
  StockAdjustment,
  UnitLevel,
  UnitOfMeasure,
  UnitOverview,
  UnitType,
} from "./types";
```

- [ ] **Step 2: Append the API functions**

Append to `src/features/inventory/api.ts`:

```ts
/** Page size for the searchable, infinite item picker. */
export const ITEMS_PAGE_SIZE = 25;

/** One page of an organization's catalog items, optionally filtered by a
 *  server-side `search` (case-insensitive name/sku match). */
export async function fetchItems(
  orgId: string,
  page: number,
  search: string,
): Promise<Paginated<Item>> {
  const { data } = await apiClient.get<Paginated<Item>>(
    `/api/organizations/${orgId}/items/`,
    {
      params: {
        page,
        page_size: ITEMS_PAGE_SIZE,
        ...(search ? { search } : {}),
      },
    },
  );
  return data;
}

/** Create a catalog item (POSTs to `ItemListCreateView`). */
export async function createItem(
  orgId: string,
  payload: CreateItemRequest,
): Promise<Item> {
  const { data } = await apiClient.post<Item>(
    `/api/organizations/${orgId}/items/`,
    payload,
  );
  return data;
}

/** An organization's units of measure (few per org — a single large page). */
export async function fetchUnitsOfMeasure(
  orgId: string,
): Promise<Paginated<UnitOfMeasure>> {
  const { data } = await apiClient.get<Paginated<UnitOfMeasure>>(
    `/api/organizations/${orgId}/units-of-measure/`,
    { params: { page_size: 100 } },
  );
  return data;
}

/** Create a unit of measure. */
export async function createUnitOfMeasure(
  orgId: string,
  payload: CreateUnitOfMeasureRequest,
): Promise<UnitOfMeasure> {
  const { data } = await apiClient.post<UnitOfMeasure>(
    `/api/organizations/${orgId}/units-of-measure/`,
    payload,
  );
  return data;
}

/** Add stock to a unit. Applies atomically server-side (upserts the StockLot). */
export async function createStockAdjustment(
  orgId: string,
  unitId: string,
  payload: CreateStockAdjustmentRequest,
): Promise<StockAdjustment> {
  const { data } = await apiClient.post<StockAdjustment>(
    `/api/organizations/${orgId}/units/${unitId}/adjustments/`,
    payload,
  );
  return data;
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/api.ts
git commit -m "feat: add item, unit-of-measure, and stock-adjustment API calls"
```

---

### Task 4: Query keys + queries

**Files:**
- Modify: `src/features/inventory/queries.ts`

**Interfaces:**
- Consumes: `fetchItems`, `fetchUnitsOfMeasure` (Task 3).
- Produces: `inventoryKeys.items(orgId, search)`, `inventoryKeys.unitsOfMeasure(orgId)`; `useItemsQuery(orgId, search)` (infinite), `useUnitsOfMeasureQuery(orgId)`.

- [ ] **Step 1: Extend the API import + query keys**

In `src/features/inventory/queries.ts`, update the `./api` import:

```ts
import {
  fetchInventoryUnits,
  fetchItems,
  fetchUnitOverview,
  fetchUnitTypes,
  fetchUnitsOfMeasure,
} from "./api";
```

Add two keys inside the `inventoryKeys` object (after `overview`). The items key
includes the search term so each query caches separately:

```ts
  items: (orgId: string, search: string) =>
    [...inventoryKeys.all, "items", orgId, search] as const,
  unitsOfMeasure: (orgId: string) =>
    [...inventoryKeys.all, "units-of-measure", orgId] as const,
```

- [ ] **Step 2: Append the query hooks**

Append to `src/features/inventory/queries.ts`:

```ts
/** An organization's catalog items, searched server-side and paged for infinite
 *  scroll. `search` ("" for all) is part of the key so each term caches apart. */
export function useItemsQuery(orgId: string | undefined, search: string) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.items(orgId ?? "", search),
    queryFn: ({ pageParam }) =>
      fetchItems(orgId as string, pageParam, search),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    enabled: !!orgId,
  });
}

/** An organization's units of measure. */
export function useUnitsOfMeasureQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: inventoryKeys.unitsOfMeasure(orgId ?? ""),
    queryFn: () => fetchUnitsOfMeasure(orgId as string),
    enabled: !!orgId,
  });
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/queries.ts
git commit -m "feat: add item and unit-of-measure queries"
```

---

### Task 5: Mutations

**Files:**
- Modify: `src/features/inventory/mutations.ts`

**Interfaces:**
- Consumes: `createItem`, `createUnitOfMeasure`, `createStockAdjustment` (Task 3); `inventoryKeys` (Task 4).
- Produces: `useCreateItemMutation(orgId)`, `useCreateUnitOfMeasureMutation(orgId)`, `useCreateStockAdjustmentMutation(orgId, unitId)`.

- [ ] **Step 1: Extend imports**

In `src/features/inventory/mutations.ts`, update the `./api` and `./types` imports:

```ts
import {
  createInventoryUnit,
  createItem,
  createStockAdjustment,
  createUnitOfMeasure,
  createUnitType,
} from "./api";
import { inventoryKeys } from "./queries";
import type {
  CreateInventoryUnitRequest,
  CreateItemRequest,
  CreateStockAdjustmentRequest,
  CreateUnitOfMeasureRequest,
  CreateUnitTypeRequest,
  UnitOfMeasure,
  UnitType,
} from "./types";
```

- [ ] **Step 2: Append the mutations**

Append to `src/features/inventory/mutations.ts`:

```ts
/**
 * Create a catalog item. The inline create-item sheet hands the created item
 * straight back to the form (which auto-selects it), so there's no need to prime
 * the cache — just invalidate every item-search query (all search terms) by
 * prefix so the picker's lists refetch and include the new item.
 */
export function useCreateItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateItemRequest) =>
      createItem(orgId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
    },
  });
}

/** Create a unit of measure; same cache-insert-then-invalidate pattern as items. */
export function useCreateUnitOfMeasureMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUnitOfMeasureRequest) =>
      createUnitOfMeasure(orgId as string, payload),
    onSuccess: (created) => {
      const key = inventoryKeys.unitsOfMeasure(orgId ?? "");
      queryClient.setQueryData<Paginated<UnitOfMeasure>>(key, (prev) =>
        prev
          ? { ...prev, count: prev.count + 1, results: [created, ...prev.results] }
          : prev,
      );
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

/**
 * Add stock to a unit. On success invalidate that unit's overview so the
 * location-detail screen shows the new/updated item and counts when the user
 * returns. Idle until both an org id and unit id are known.
 */
export function useCreateStockAdjustmentMutation(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStockAdjustmentRequest) =>
      createStockAdjustment(orgId as string, unitId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.overview(orgId ?? "", unitId ?? ""),
      });
    },
  });
}
```

(The `Paginated` import already exists at the top of `mutations.ts`.)

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/mutations.ts
git commit -m "feat: add item, unit-of-measure, and stock-adjustment mutations"
```

---

### Task 6: UoM picker + inline create sheet

Mirrors `UnitTypePicker` + `CreateUnitTypeSheet` exactly, for units of measure.

**Files:**
- Create: `src/features/inventory/components/UomPicker.tsx`, `src/features/inventory/components/CreateUomSheet.tsx`

**Interfaces:**
- Consumes: `useCreateUnitOfMeasureMutation` (Task 5); `createUomSchema`, `CreateUomInput` (Task 2); `UnitOfMeasure` (Task 2).
- Produces:
  - `UomPicker` props `{ value: string; onChange: (uomId: string) => void; unitsOfMeasure: UnitOfMeasure[]; isPending: boolean; isError: boolean; error?: string; onCreateUom: () => void }`.
  - `CreateUomSheet` + `interface CreateUomSheetRef { present: () => void }`, props `{ ref?: Ref<CreateUomSheetRef>; orgId: string | undefined; onCreated: (uom: UnitOfMeasure) => void }`.

- [ ] **Step 1: Create `UomPicker.tsx`**

```tsx
import { ChevronDown, Plus, Ruler } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useRef } from "react";

import type { UnitOfMeasure } from "../types";

export interface UomPickerProps {
  value: string;
  onChange: (uomId: string) => void;
  unitsOfMeasure: UnitOfMeasure[];
  isPending: boolean;
  isError: boolean;
  error?: string;
  onCreateUom: () => void;
}

/** Unit-of-measure selector: a pressable field opening a themed BottomSheet. */
export function UomPicker({
  value,
  onChange,
  unitsOfMeasure,
  isPending,
  isError,
  error,
  onCreateUom,
}: UomPickerProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);
  const requestCreateRef = useRef(false);

  const selected = unitsOfMeasure.find((uom) => uom.id === value);
  const disabled = isPending || isError;
  const stateClass = error ? "border-error" : "border-border";

  const select = (uomId: string) => {
    onChange(uomId);
    sheetRef.current?.dismiss();
  };

  const requestCreate = () => {
    requestCreateRef.current = true;
    sheetRef.current?.dismiss();
  };

  const handleDismiss = () => {
    if (requestCreateRef.current) {
      requestCreateRef.current = false;
      onCreateUom();
    }
  };

  const label = selected
    ? selected.abbreviation
      ? `${selected.name} (${selected.abbreviation})`
      : selected.name
    : null;

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Unit
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select unit of measure"
        disabled={disabled}
        onPress={() => sheetRef.current?.present()}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 ${stateClass} ${
          disabled ? "opacity-60" : "active:opacity-80"
        }`}
      >
        {isPending ? (
          <View className="flex-1 flex-row items-center gap-2">
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text tone="muted" className="flex-1">
              Loading units…
            </Text>
          </View>
        ) : isError ? (
          <Text tone="error" className="flex-1" numberOfLines={1}>
            Couldn&apos;t load units
          </Text>
        ) : label ? (
          <Text className="flex-1" numberOfLines={1}>
            {label}
          </Text>
        ) : (
          <Text tone="muted" className="flex-1">
            Select a unit
          </Text>
        )}
        <ChevronDown size={20} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      <BottomSheet ref={sheetRef} onDismiss={handleDismiss}>
        <Text variant="h3" className="mb-4">
          Select a unit
        </Text>
        <View className="mb-4 gap-2">
          {unitsOfMeasure.map((uom) => (
            <SelectableOption
              key={uom.id}
              selected={uom.id === value}
              onPress={() => select(uom.id)}
              title={uom.name}
              description={uom.abbreviation || undefined}
              icon={<Ruler size={20} color={colors.primary} />}
            />
          ))}
        </View>
        <Button
          label="Create new unit"
          variant="secondary"
          icon={<Plus size={18} color={colors.textMain} />}
          onPress={requestCreate}
        />
      </BottomSheet>
    </View>
  );
}
```

- [ ] **Step 2: Create `CreateUomSheet.tsx`**

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Ruler, X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { useCreateUnitOfMeasureMutation } from "../mutations";
import { createUomSchema, type CreateUomInput } from "../schemas";
import type { UnitOfMeasure } from "../types";

export interface CreateUomSheetRef {
  present: () => void;
}

export interface CreateUomSheetProps {
  ref?: Ref<CreateUomSheetRef>;
  orgId: string | undefined;
  onCreated: (uom: UnitOfMeasure) => void;
}

/** Bottom sheet to create a unit of measure inline. */
export function CreateUomSheet({ ref, orgId, onCreated }: CreateUomSheetProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createMutation = useCreateUnitOfMeasureMutation(orgId);
  const createdRef = useRef<UnitOfMeasure | null>(null);

  const { control, handleSubmit, formState, reset } = useForm<CreateUomInput>({
    resolver: zodResolver(createUomSchema),
    defaultValues: { name: "", abbreviation: "" },
    mode: "onChange",
  });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  const submit = () => {
    handleSubmit((values) => {
      const abbreviation = values.abbreviation?.trim();
      createMutation.mutate(
        {
          name: values.name.trim(),
          ...(abbreviation ? { abbreviation } : {}),
        },
        {
          onSuccess: (created) => {
            createdRef.current = created;
            sheetRef.current?.dismiss();
          },
        },
      );
    })();
  };

  const handleDismiss = () => {
    reset({ name: "", abbreviation: "" });
    createMutation.reset();
    const created = createdRef.current;
    createdRef.current = null;
    if (created) onCreated(created);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      onDismiss={handleDismiss}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text variant="h3">Create unit</Text>
            <Text variant="bodySmall" tone="muted">
              How this item&apos;s quantity is counted (each, box, case…).
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1 active:opacity-60"
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Unit name"
              icon={<Ruler size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder="e.g. Each, Box, Case"
              autoCapitalize="words"
              autoFocus
              returnKeyType="next"
            />
          )}
        />

        <Controller
          control={control}
          name="abbreviation"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Abbreviation (optional)"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.abbreviation?.message}
              placeholder="e.g. ea, bx"
              autoCapitalize="none"
            />
          )}
        />

        {createMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(createMutation.error)}
          </Text>
        ) : null}

        <Button
          label="Add unit"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/components/UomPicker.tsx src/features/inventory/components/CreateUomSheet.tsx
git commit -m "feat: add unit-of-measure picker and inline create sheet"
```

---

### Task 7: Item picker + inline create sheet

The item picker owns its own server-side search (debounced) and infinite-scroll list, because the search term is picker-internal state — so it can't be a bottom sheet wrapping a `SelectableOption` map like the UoM picker. It uses the gorhom primitives directly (`BottomSheetModal` + `BottomSheetFlatList` with a fixed snap point) so the list scrolls and pages while the search field stays pinned above it. Its `onChange` returns the full `Item` (not just an id) so the form gets `tracks_expiration` + `default_unit_of_measure` without a second lookup. The create-item sheet is unchanged from the pre-search design: name + a `tracks expiration` Switch + an optional inline default-unit selector (existing UoMs only; new units are created from the stocking form's UoM picker, keeping to one sheet at a time).

**Files:**
- Create: `src/features/inventory/components/ItemPicker.tsx`, `src/features/inventory/components/CreateItemSheet.tsx`

**Interfaces:**
- Consumes: `useItemsQuery` (Task 4, infinite); `useCreateItemMutation` (Task 5); `useUnitsOfMeasureQuery` (Task 4); `createItemSchema`, `CreateItemInput` (Task 2); `buildItemPayload` (Task 2); `Item`, `UnitOfMeasure` (Task 2).
- Produces:
  - `ItemPicker` props `{ orgId: string | undefined; value: string; selectedLabel: string | null; onChange: (item: Item) => void; error?: string; onCreateItem: () => void }`.
  - `CreateItemSheet` + `interface CreateItemSheetRef { present: () => void }`, props `{ ref?: Ref<CreateItemSheetRef>; orgId: string | undefined; onCreated: (item: Item) => void }`.

- [ ] **Step 1: Create `ItemPicker.tsx`**

```tsx
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { ChevronDown, Package, Plus, Search } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";

import { useItemsQuery } from "../queries";
import type { Item } from "../types";

export interface ItemPickerProps {
  orgId: string | undefined;
  value: string;
  /** Selected item's name for the field display (the item may not be on the
   *  currently-loaded pages, so the parent supplies its label). */
  selectedLabel: string | null;
  onChange: (item: Item) => void;
  error?: string;
  onCreateItem: () => void;
}

/**
 * Item selector: a pressable field opening a sheet that searches items
 * server-side (debounced) and pages through them with an infinite list. Built
 * on the gorhom primitives (not the shared BottomSheet) so a scrollable,
 * paging `BottomSheetFlatList` can sit below a pinned search field.
 */
export function ItemPicker({
  orgId,
  value,
  selectedLabel,
  onChange,
  error,
  onCreateItem,
}: ItemPickerProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetModal>(null);
  const requestCreateRef = useRef(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  // Debounce the search term so each keystroke doesn't fire a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useItemsQuery(orgId, debounced);
  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.results) ?? [],
    [query.data],
  );

  const snapPoints = useMemo(() => ["90%"], []);
  const stateClass = error ? "border-error" : "border-border";

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  const select = (item: Item) => {
    onChange(item);
    setSearch("");
    sheetRef.current?.dismiss();
  };

  const requestCreate = () => {
    requestCreateRef.current = true;
    sheetRef.current?.dismiss();
  };

  const handleDismiss = () => {
    setSearch("");
    if (requestCreateRef.current) {
      requestCreateRef.current = false;
      onCreateItem();
    }
  };

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Item
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select item"
        onPress={() => sheetRef.current?.present()}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 active:opacity-80 ${stateClass}`}
      >
        {selectedLabel ? (
          <Text className="flex-1" numberOfLines={1}>
            {selectedLabel}
          </Text>
        ) : (
          <Text tone="muted" className="flex-1">
            Select an item
          </Text>
        )}
        <ChevronDown size={20} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        onDismiss={handleDismiss}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.card }}
        handleIndicatorStyle={{ backgroundColor: colors.border }}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
      >
        <View className="flex-1 px-6 pb-8 pt-2">
          <Text variant="h3" className="mb-4">
            Select an item
          </Text>

          {/* Pinned above the list (a stable element, so it keeps focus). */}
          <View className="mb-3">
            <TextInput
              bottomSheet
              icon={<Search size={18} color={colors.textMuted} />}
              value={search}
              onChangeText={setSearch}
              placeholder="Search items"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <BottomSheetFlatList
            data={items}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <View className="pb-2">
                <SelectableOption
                  selected={item.id === value}
                  onPress={() => select(item)}
                  title={item.name}
                  description={
                    item.tracks_expiration ? "Tracks expiration" : undefined
                  }
                  icon={<Package size={20} color={colors.primary} />}
                />
              </View>
            )}
            onEndReached={() => {
              if (query.hasNextPage && !query.isFetchingNextPage) {
                query.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
              query.isPending ? (
                <View className="items-center py-8">
                  <ActivityIndicator color={colors.textMuted} />
                </View>
              ) : query.isError ? (
                <Text tone="error" className="py-4">
                  Couldn&apos;t load items
                </Text>
              ) : (
                <Text tone="muted" className="py-4">
                  {debounced
                    ? "No items match your search."
                    : "No items yet — create your first one below."}
                </Text>
              )
            }
            ListFooterComponent={
              query.isFetchingNextPage ? (
                <View className="items-center py-4">
                  <ActivityIndicator size="small" color={colors.textMuted} />
                </View>
              ) : null
            }
          />

          <View className="pt-3">
            <Button
              label="Create new item"
              variant="secondary"
              icon={<Plus size={18} color={colors.textMain} />}
              onPress={requestCreate}
            />
          </View>
        </View>
      </BottomSheetModal>
    </View>
  );
}
```

- [ ] **Step 2: Create `CreateItemSheet.tsx`**

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Package, X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Switch } from "@/components/ui/Switch";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { buildItemPayload } from "../adjustment-payload";
import { useCreateItemMutation } from "../mutations";
import { useUnitsOfMeasureQuery } from "../queries";
import { createItemSchema, type CreateItemInput } from "../schemas";
import type { Item } from "../types";

export interface CreateItemSheetRef {
  present: () => void;
}

export interface CreateItemSheetProps {
  ref?: Ref<CreateItemSheetRef>;
  orgId: string | undefined;
  onCreated: (item: Item) => void;
}

/**
 * Bottom sheet to create a catalog item inline while stocking. Minimal fields:
 * name, tracks-expiration, and an optional default unit chosen from the org's
 * existing units (new units are created from the stocking form's unit picker,
 * so only one bottom sheet is ever open at a time).
 */
export function CreateItemSheet({
  ref,
  orgId,
  onCreated,
}: CreateItemSheetProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);
  const createMutation = useCreateItemMutation(orgId);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  const createdRef = useRef<Item | null>(null);

  const { control, handleSubmit, formState, reset } = useForm<CreateItemInput>({
    resolver: zodResolver(createItemSchema),
    defaultValues: { name: "", defaultUom: "", tracksExpiration: false },
    mode: "onChange",
  });

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  const submit = () => {
    handleSubmit((values) => {
      createMutation.mutate(buildItemPayload(values), {
        onSuccess: (created) => {
          createdRef.current = created;
          sheetRef.current?.dismiss();
        },
      });
    })();
  };

  const handleDismiss = () => {
    reset({ name: "", defaultUom: "", tracksExpiration: false });
    createMutation.reset();
    const created = createdRef.current;
    createdRef.current = null;
    if (created) onCreated(created);
  };

  const uoms = uomsQuery.data?.results ?? [];

  return (
    <BottomSheet
      ref={sheetRef}
      onDismiss={handleDismiss}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
    >
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text variant="h3">Create item</Text>
            <Text variant="bodySmall" tone="muted">
              Add a new item to your organization&apos;s catalog.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={() => sheetRef.current?.dismiss()}
            className="p-1 active:opacity-60"
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              bottomSheet
              label="Item name"
              icon={<Package size={18} color={colors.textMuted} />}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={formState.errors.name?.message}
              placeholder="e.g. Gauze 4x4"
              autoCapitalize="words"
              autoFocus
              returnKeyType="next"
            />
          )}
        />

        {/* Optional default unit — existing units only. */}
        <Controller
          control={control}
          name="defaultUom"
          render={({ field: { onChange, value } }) => (
            <View className="gap-2">
              <Text variant="label" tone="muted">
                Default unit (optional)
              </Text>
              {uoms.length === 0 ? (
                <Text variant="bodySmall" tone="muted">
                  No units yet — you can pick or add one when you set the
                  quantity.
                </Text>
              ) : (
                <View className="gap-2">
                  {uoms.map((uom) => (
                    <SelectableOption
                      key={uom.id}
                      selected={uom.id === value}
                      onPress={() =>
                        onChange(uom.id === value ? "" : uom.id)
                      }
                      title={uom.name}
                      description={uom.abbreviation || undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
        />

        {/* Tracks expiration toggle. */}
        <Controller
          control={control}
          name="tracksExpiration"
          render={({ field: { onChange, value } }) => (
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 gap-0.5">
                <Text className="font-semibold">Tracks expiration</Text>
                <Text variant="bodySmall" tone="muted">
                  We&apos;ll ask for an expiration date each time you add this
                  item.
                </Text>
              </View>
              <Switch value={value} onValueChange={onChange} />
            </View>
          )}
        />

        {createMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(createMutation.error)}
          </Text>
        ) : null}

        <Button
          label="Create item"
          onPress={submit}
          loading={createMutation.isPending}
          disabled={!formState.isValid || !orgId}
        />
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/components/ItemPicker.tsx src/features/inventory/components/CreateItemSheet.tsx
git commit -m "feat: add item picker and inline create-item sheet"
```

---

### Task 8: Expiration date field (mobile-only, web-guarded)

**Files:**
- Modify: `package.json` (via `expo install`)
- Create: `src/features/inventory/components/ExpirationDateField.tsx`

**Interfaces:**
- Produces: `ExpirationDateField` props `{ value: Date | null; onChange: (date: Date) => void; error?: string }`.

- [ ] **Step 1: Install the date picker**

Run: `npx expo install @react-native-community/datetimepicker`
Expected: `@react-native-community/datetimepicker` added to `dependencies` at the SDK-56-compatible version.

- [ ] **Step 2: Create `ExpirationDateField.tsx`**

```tsx
import { Calendar } from "lucide-react-native";
import { Platform, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useState } from "react";

import { toIsoDateString } from "../adjustment-payload";

export interface ExpirationDateFieldProps {
  value: Date | null;
  onChange: (date: Date) => void;
  error?: string;
}

/**
 * Expiration-date input. Uses the native community date picker on iOS/Android.
 * On web the native module isn't wired up yet, so this renders a disabled
 * placeholder rather than crashing the build — full web support is a later task.
 */
export function ExpirationDateField({
  value,
  onChange,
  error,
}: ExpirationDateFieldProps) {
  const colors = useThemeColors();
  const [show, setShow] = useState(false);
  const stateClass = error ? "border-error" : "border-border";

  // Web guard: never import/render the native-only picker on web.
  if (Platform.OS === "web") {
    return (
      <View className="gap-1.5">
        <Text variant="label" tone="muted">
          Expiration date
        </Text>
        <View className="h-12 flex-row items-center rounded-brand-input border border-border bg-surface px-4 opacity-60">
          <Calendar size={18} color={colors.textMuted} />
          <Text tone="muted" className="ml-2 flex-1">
            Date entry is available in the mobile app
          </Text>
        </View>
        <Text variant="bodySmall" tone="muted">
          Add expiration-tracked stock from iOS or Android for now.
        </Text>
      </View>
    );
  }

  // Require lazily so web never resolves the native module.
  const DateTimePicker =
    require("@react-native-community/datetimepicker").default as typeof import("@react-native-community/datetimepicker").default;

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Expiration date
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select expiration date"
        onPress={() => setShow(true)}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 active:opacity-80 ${stateClass}`}
      >
        <Calendar size={18} color={colors.textMuted} />
        {value ? (
          <Text className="ml-2 flex-1">{toIsoDateString(value)}</Text>
        ) : (
          <Text tone="muted" className="ml-2 flex-1">
            Select expiration date
          </Text>
        )}
      </Pressable>

      {show ? (
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            // Android fires once and dismisses itself; iOS stays open.
            if (Platform.OS !== "ios") setShow(false);
            if (event.type === "set" && selectedDate) onChange(selectedDate);
          }}
        />
      ) : null}

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json src/features/inventory/components/ExpirationDateField.tsx
git commit -m "feat: add mobile expiration-date field (web-guarded)"
```

---

### Task 9: Add-item form

Ties the pieces together: the stocking form with its own RHF state, both pickers + create sheets, the conditional expiration field, and the stock-adjustment mutation. On a successful Add it reports a summary up and resets for the next entry.

**Files:**
- Create: `src/features/inventory/components/AddItemForm.tsx`

**Interfaces:**
- Consumes: `ItemPicker`/`CreateItemSheet` (Task 7), `UomPicker`/`CreateUomSheet` (Task 6), `ExpirationDateField` (Task 8); `useUnitsOfMeasureQuery` (Task 4); `useCreateStockAdjustmentMutation` (Task 5); `stockAdjustmentSchema`/`StockAdjustmentInput` (Task 1); `buildAdjustmentPayload`/`toIsoDateString` (Task 2). (The item list/search is owned by `ItemPicker`, not this form.)
- Produces: `AddItemForm` props `{ orgId: string | undefined; unitId: string; onAdded: (summary: AddedItemSummary) => void; onDone: () => void }`, and `interface AddedItemSummary { key: string; itemName: string; quantity: string; unitAbbreviation: string; expirationDate: string | null }`.

- [ ] **Step 1: Create `AddItemForm.tsx`**

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/api-error";

import { buildAdjustmentPayload, toIsoDateString } from "../adjustment-payload";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { useUnitsOfMeasureQuery } from "../queries";
import { stockAdjustmentSchema, type StockAdjustmentInput } from "../schemas";
import type { Item, UnitOfMeasure } from "../types";
import {
  CreateItemSheet,
  type CreateItemSheetRef,
} from "./CreateItemSheet";
import { CreateUomSheet, type CreateUomSheetRef } from "./CreateUomSheet";
import { ExpirationDateField } from "./ExpirationDateField";
import { ItemPicker } from "./ItemPicker";
import { UomPicker } from "./UomPicker";

export interface AddedItemSummary {
  key: string;
  itemName: string;
  quantity: string;
  unitAbbreviation: string;
  expirationDate: string | null;
}

export interface AddItemFormProps {
  orgId: string | undefined;
  unitId: string;
  onAdded: (summary: AddedItemSummary) => void;
  onDone: () => void;
}

const EMPTY: StockAdjustmentInput = {
  item: "",
  quantity: "",
  unitOfMeasure: "",
  tracksExpiration: false,
  expirationDate: null,
};

/** The stocking form: pick/create an item, set quantity + unit, and (when the
 *  item tracks expiration) a date; each Add posts one stock adjustment. */
export function AddItemForm({ orgId, unitId, onAdded, onDone }: AddItemFormProps) {
  const toast = useToast();
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  // The picker owns the item search/query; the form only tracks the chosen item
  // (for the field label, the session summary, and default-unit prefill).
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const addMutation = useCreateStockAdjustmentMutation(orgId, unitId);
  const itemSheetRef = useRef<CreateItemSheetRef>(null);
  const uomSheetRef = useRef<CreateUomSheetRef>(null);

  const { control, handleSubmit, formState, reset, setValue, watch } =
    useForm<StockAdjustmentInput>({
      resolver: zodResolver(stockAdjustmentSchema),
      defaultValues: EMPTY,
      mode: "onChange",
    });

  const uoms = uomsQuery.data?.results ?? [];
  const tracksExpiration = watch("tracksExpiration");

  // Selecting an item (from the picker or inline-create) derives its expiration
  // behaviour and pre-fills its default unit.
  const applyItem = (item: Item) => {
    setSelectedItem(item);
    setValue("item", item.id, { shouldValidate: true, shouldDirty: true });
    setValue("tracksExpiration", item.tracks_expiration, {
      shouldValidate: true,
    });
    if (!item.tracks_expiration) {
      setValue("expirationDate", null, { shouldValidate: true });
    }
    if (item.default_unit_of_measure) {
      setValue("unitOfMeasure", item.default_unit_of_measure, {
        shouldValidate: true,
      });
    }
  };

  const handleUomCreated = (uom: UnitOfMeasure) =>
    setValue("unitOfMeasure", uom.id, { shouldValidate: true, shouldDirty: true });

  const uomLabel = (id: string) => {
    const uom = uoms.find((u) => u.id === id);
    return uom?.abbreviation || uom?.name || "";
  };

  const submit = handleSubmit((values) => {
    addMutation.mutate(buildAdjustmentPayload(values), {
      onSuccess: () => {
        onAdded({
          key: `${values.item}-${Date.now()}`,
          itemName: selectedItem?.name ?? "Item",
          quantity: values.quantity.trim(),
          unitAbbreviation: uomLabel(values.unitOfMeasure),
          expirationDate:
            values.tracksExpiration && values.expirationDate
              ? toIsoDateString(values.expirationDate)
              : null,
        });
        reset(EMPTY);
        setSelectedItem(null);
        toast.show({
          variant: "success",
          title: "Added",
          message: "Item added to this location",
        });
      },
    });
  });

  return (
    <>
      <View className="gap-4">
        <Controller
          control={control}
          name="item"
          render={({ field: { value } }) => (
            <ItemPicker
              orgId={orgId}
              value={value}
              selectedLabel={selectedItem?.name ?? null}
              onChange={applyItem}
              error={formState.errors.item?.message}
              onCreateItem={() => itemSheetRef.current?.present()}
            />
          )}
        />

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Controller
              control={control}
              name="quantity"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Quantity"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.quantity?.message}
                  placeholder="0"
                  keyboardType="decimal-pad"
                  returnKeyType="next"
                />
              )}
            />
          </View>
          <View className="flex-1">
            <Controller
              control={control}
              name="unitOfMeasure"
              render={({ field: { onChange, value } }) => (
                <UomPicker
                  value={value}
                  onChange={onChange}
                  unitsOfMeasure={uoms}
                  isPending={uomsQuery.isPending && !!orgId}
                  isError={uomsQuery.isError}
                  error={formState.errors.unitOfMeasure?.message}
                  onCreateUom={() => uomSheetRef.current?.present()}
                />
              )}
            />
          </View>
        </View>

        {tracksExpiration ? (
          <Controller
            control={control}
            name="expirationDate"
            render={({ field: { onChange, value } }) => (
              <ExpirationDateField
                value={value}
                onChange={onChange}
                error={formState.errors.expirationDate?.message}
              />
            )}
          />
        ) : null}

        {addMutation.isError ? (
          <Text variant="bodySmall" tone="error">
            {getErrorMessage(addMutation.error)}
          </Text>
        ) : null}

        <View className="gap-3">
          <Button
            label="Add to location"
            onPress={submit}
            loading={addMutation.isPending}
            disabled={!formState.isValid || !orgId}
          />
          <Button label="Done" variant="secondary" onPress={onDone} />
        </View>
      </View>

      <CreateItemSheet
        ref={itemSheetRef}
        orgId={orgId}
        onCreated={applyItem}
      />
      <CreateUomSheet
        ref={uomSheetRef}
        orgId={orgId}
        onCreated={handleUomCreated}
      />
    </>
  );
}
```

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 3: Commit**

```bash
git add src/features/inventory/components/AddItemForm.tsx
git commit -m "feat: add stocking form wiring item, quantity, unit, and expiration"
```

---

### Task 10: Add-items screen

Owns the running "added this session" list and hosts the form.

**Files:**
- Create: `src/features/inventory/screens/AddItemsScreen.tsx`

**Interfaces:**
- Consumes: `AddItemForm`, `AddedItemSummary` (Task 9); `useActiveOrganization` from `@/features/organizations/hooks`.
- Produces: `AddItemsScreen` (default-exportable screen component reading `id` + `name` params).

- [ ] **Step 1: Create `AddItemsScreen.tsx`**

```tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";

import { AddItemForm, type AddedItemSummary } from "../components/AddItemForm";

/**
 * Stock a location: add one item at a time, staying on-screen. Each successful
 * add appends to the "added this session" list below the form. "Done" returns
 * to the location, which refetches via the stock-adjustment invalidation.
 */
export function AddItemsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const [added, setAdded] = useState<AddedItemSummary[]>([]);

  const onDone = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="gap-1">
          <Text variant="h3">Add items</Text>
          {name ? (
            <Text tone="muted">Stocking {name}</Text>
          ) : (
            <Text tone="muted">Add items to this location.</Text>
          )}
        </View>

        <AddItemForm
          orgId={orgId}
          unitId={id}
          onAdded={(summary) => setAdded((prev) => [summary, ...prev])}
          onDone={onDone}
        />

        {added.length > 0 ? (
          <View className="gap-2">
            <Text variant="overline" tone="muted" className="px-1">
              Added this session ({added.length})
            </Text>
            <View className="gap-2">
              {added.map((entry) => (
                <View
                  key={entry.key}
                  className="flex-row items-center gap-3 rounded-brand-card border border-border bg-card px-4 py-3"
                >
                  <CheckCircle2 size={18} color={colors.primary} />
                  <View className="flex-1">
                    <Text className="font-semibold" numberOfLines={1}>
                      {entry.itemName}
                    </Text>
                    <Text variant="bodySmall" tone="muted">
                      {entry.quantity} {entry.unitAbbreviation}
                      {entry.expirationDate
                        ? ` · exp ${entry.expirationDate}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
```

- [ ] **Step 2: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 3: Commit**

```bash
git add src/features/inventory/screens/AddItemsScreen.tsx
git commit -m "feat: add AddItemsScreen with added-this-session list"
```

---

### Task 11: Route registration + wire the button

Adds the flat route, registers it in the tab stack, and replaces the "coming soon" handler on the location detail's "Add an item" button.

**Files:**
- Create: `src/app/(protected)/(tab1)/locations/add-items.tsx`
- Modify: `src/app/(protected)/(tab1)/_layout.tsx`
- Modify: `src/features/inventory/screens/LocationDetailScreen.tsx:119`

**Interfaces:**
- Consumes: `AddItemsScreen` (Task 10).

- [ ] **Step 1: Create the route re-export**

Create `src/app/(protected)/(tab1)/locations/add-items.tsx`:

```tsx
export { AddItemsScreen as default } from "@/features/inventory/screens/AddItemsScreen";
```

- [ ] **Step 2: Register the screen in the tab stack**

In `src/app/(protected)/(tab1)/_layout.tsx`, add a `Stack.Screen` after the `create-subdivision` entry:

```tsx
      <Stack.Screen
        name="locations/add-items"
        options={{ title: "Add items" }}
      />
```

- [ ] **Step 3: Wire the "Add an item" button**

In `src/features/inventory/screens/LocationDetailScreen.tsx`, replace the `onAddItems` prop on `LocationDetailEmpty` (currently `onAddItems={comingSoon("Adding items isn't ready yet.")}`) with:

```tsx
            onAddItems={() =>
              router.push({
                pathname: "/locations/add-items",
                params: { id, name: overview.name },
              })
            }
```

(`router`, `id`, and `overview` are already in scope in this component.)

- [ ] **Step 4: Typecheck + lint**

Run: `npx tsc --noEmit && npx expo lint`
Expected: both pass.

- [ ] **Step 5: Manual verification (mobile)**

Run: `npm run ios` (or `npm run android`). Then:
1. Open a location with no items → tap **Add an item**. Expect the Add items screen titled with the location name.
2. Tap the item field → **Create new item** → create "Gauze 4x4" with **Tracks expiration** ON → it becomes selected.
3. Enter quantity `12`, confirm the unit field; if empty, open it and **Create new unit** ("Each"/"ea") → it becomes selected.
4. Confirm the **Expiration date** field appears (because the item tracks expiration); pick a date.
5. Tap **Add to location** → a success toast shows, the form resets, and a row appears under "Added this session".
6. Add a second, non-expiration item → confirm no date field appears and it adds.
7. Tap **Done** → back on the location, the added items now render (overview refetched).

- [ ] **Step 6: Commit**

```bash
git add "src/app/(protected)/(tab1)/locations/add-items.tsx" "src/app/(protected)/(tab1)/_layout.tsx" src/features/inventory/screens/LocationDetailScreen.tsx
git commit -m "feat: wire add-items screen to the location empty state"
```

---

## Self-Review

**Spec coverage:**
- Server-side item search (`?search=` on `ItemListCreateView`) → Task 0 (backend, TDD). ✓
- Navigation flat route + layout + button wiring → Task 11. ✓
- Data layer (types/api/queries/mutations/schemas) → Tasks 2–5. ✓
- ItemPicker (infinite + server search) + CreateItemSheet, UomPicker + CreateUomSheet, ExpirationDateField, AddItemForm, AddItemsScreen → Tasks 6–10. ✓
- Option-3 UX (stay-on-screen, running list, one adjustment per Add) → Tasks 9–10. ✓
- Expiration required iff tracks-expiration; quantity > 0; UoM required → Task 1 schema + tests. ✓
- Lot number deferred; adjustment_type always "add" → payload builder (Task 2). ✓
- Date picker mobile-only + web-guarded → Task 8. ✓
- Empty-catalog first-run (create is the hero) → ItemPicker empty state (Task 7). ✓
- Invalidate overview on Add → Task 5 mutation. ✓
- Testing (Option B: pure-logic Jest for the app; pytest for the backend search) → Tasks 0–2. ✓

**Placeholder scan:** none — every code step contains complete code; every command has expected output.

**Type consistency:** `StockAdjustmentInput`, `CreateItemInput`, `CreateUomInput`, `AddedItemSummary`, `CreateItemSheetRef`, `CreateUomSheetRef`, and the request types are defined once (Tasks 1/2/6/7/9) and consumed with matching names/signatures downstream. The item search plumbing is consistent end-to-end: `fetchItems(orgId, page, search)` (Task 3) → `inventoryKeys.items(orgId, search)` + `useItemsQuery(orgId, search)` infinite (Task 4) → `ItemPicker` owns the query and returns the full `Item` via `onChange(item)` (Task 7) → `AddItemForm.applyItem(item)` consumes it (Task 9). `useCreateItemMutation` invalidates the `["inventory","items",orgId]` prefix (Task 5), matching the keys.
