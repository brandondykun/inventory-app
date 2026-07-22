# Item Catalog Management Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the placeholder `/item-catalog` screen into the definitive item manager — a searchable, paginated list of every item in the org, with create, edit, and delete, plus an info sheet.

**Architecture:** Add a small item edit/delete data layer (API + query + mutations + schema/payload) to the existing `features/inventory` slice, then build a list screen (`ItemCatalogScreen`, FlashList + debounced server-side search) and a full-screen modal edit screen (`EditItemScreen`). The route `item-catalog.tsx` becomes a folder: `index.tsx` (list) + `[itemId].tsx` (edit), keeping the public `/item-catalog` URL. Create reuses the existing `CreateItemSheet`; delete lives inside the edit screen with an inline (web-safe) confirm.

**Tech Stack:** Expo Router (typed routes), React Native, TanStack React Query, React Hook Form + Zod, FlashList, NativeWind (Tailwind), `@gorhom/bottom-sheet`.

## Global Constraints

- **Expo SDK 56** — read the versioned docs at `https://docs.expo.dev/versions/v56.0.0/` before using any unfamiliar Expo/RN API.
- **Server state → React Query only.** No `useEffect`+`useState` fetching. Reuse the `features/inventory` `api.ts → queries.ts/mutations.ts` layering and `inventoryKeys`.
- **Forms → React Hook Form + Zod** via `@hookform/resolvers/zod`. Schema is the source of truth; wire inputs with `Controller`.
- **Styling → semantic Tailwind classes + `useThemeColors()`.** No hardcoded colors. Support light/dark via tokens.
- **Icons → `@/components/icons` registry only** (`ItemIcon`, `AddItemIcon`, `ExpiringIcon`, `CatalogIcon`). Do not import domain icons from `lucide-react-native` directly (generic UI glyphs like `Info`/`Search`/`X` from lucide are fine).
- **Nomenclature:** the feature is the **Catalog** (proper noun); a tracked thing is an **item** (lowercase in prose).
- **Cross-platform (web is a first-class target):** no `Alert.alert` (use inline confirm), no swipe gestures, bound list width with `max-w-2xl self-center`.
- **Typed routes are ON** (`app.config.ts` → `experiments.typedRoutes: true`). Navigate to dynamic routes with the object form: `router.push({ pathname: "/item-catalog/[itemId]", params: { itemId } })`.
- **Commits:** Conventional Commits prefixes (`feat`, `fix`, `docs`, …). **Do NOT add a `Co-Authored-By: Claude` trailer.**
- **Testing reality:** only pure TS logic is unit-tested here (jest, no RTL). Components/screens/hooks are verified with `npx tsc --noEmit` + `npm run lint`; the maintainer does manual E2E and the final merge.

---

## File Structure

**New files:**
- `src/features/inventory/item-payload.ts` — `buildUpdateItemPayload` (form → PATCH body).
- `src/features/inventory/__tests__/item-payload.test.ts` — payload builder tests.
- `src/lib/__tests__/api-error.test.ts` — tests for the new `getFieldErrors`.
- `src/features/inventory/components/CatalogItemRow.tsx` — a catalog item list row.
- `src/features/inventory/components/CatalogInfoSheet.tsx` — the info bottom sheet.
- `src/features/inventory/screens/ItemCatalogScreen.tsx` — the list screen.
- `src/features/inventory/screens/EditItemScreen.tsx` — the edit modal screen.
- `src/app/(protected)/(tab2)/item-catalog/index.tsx` — route → `ItemCatalogScreen`.
- `src/app/(protected)/(tab2)/item-catalog/[itemId].tsx` — route → `EditItemScreen`.

**Modified files:**
- `src/features/inventory/types.ts` — add `UpdateItemRequest`.
- `src/features/inventory/schemas.ts` — add `editItemSchema`.
- `src/features/inventory/api.ts` — add `fetchItem`, `updateItem`, `deleteItem`.
- `src/features/inventory/queries.ts` — add `inventoryKeys.item`, `useItemQuery`.
- `src/features/inventory/mutations.ts` — add `useUpdateItemMutation`, `useDeleteItemMutation`.
- `src/features/inventory/__tests__/schemas.test.ts` — add `editItemSchema` cases.
- `src/lib/api-error.ts` — add `getFieldErrors`.
- `src/app/(protected)/(tab2)/_layout.tsx` — register the edit modal route.

**Deleted:**
- `src/app/(protected)/(tab2)/item-catalog.tsx` — replaced by the `item-catalog/` folder.

---

## Task 1: Edit schema, payload builder, and field-error helper (pure logic, TDD)

**Files:**
- Modify: `src/features/inventory/types.ts`
- Modify: `src/features/inventory/schemas.ts`
- Create: `src/features/inventory/item-payload.ts`
- Modify: `src/lib/api-error.ts`
- Modify: `src/features/inventory/__tests__/schemas.test.ts`
- Create: `src/features/inventory/__tests__/item-payload.test.ts`
- Create: `src/lib/__tests__/api-error.test.ts`

**Interfaces:**
- Produces:
  - `interface UpdateItemRequest { name?; sku?; description?; default_unit_of_measure?: string | null; tracks_expiration?; expiration_warning_days?: number | null }`
  - `editItemSchema` (Zod) and `type EditItemInput = { name: string; sku: string; description: string; defaultUom: string; tracksExpiration: boolean; expirationWarningDays: string }`
  - `buildUpdateItemPayload(input: EditItemInput): UpdateItemRequest`
  - `getFieldErrors(error: unknown): Record<string, string>`

- [ ] **Step 1: Add the `UpdateItemRequest` type**

In `src/features/inventory/types.ts`, add after the `CreateItemRequest` interface:

```ts
/**
 * Partial payload for editing a catalog item (PATCH — only changed fields are
 * sent). Blank optionals are sent as their cleared wire form: `null` for the
 * default unit and for `expiration_warning_days` (null = fall back to the org
 * default). `sku`/`description` may be "".
 */
export interface UpdateItemRequest {
  name?: string;
  sku?: string;
  description?: string;
  default_unit_of_measure?: string | null;
  tracks_expiration?: boolean;
  expiration_warning_days?: number | null;
}
```

- [ ] **Step 2: Write the failing `editItemSchema` tests**

In `src/features/inventory/__tests__/schemas.test.ts`, add `editItemSchema` to the existing import line and append this block at the end of the file:

```ts
const editBase = {
  name: "Gauze 4x4",
  sku: "",
  description: "",
  defaultUom: "",
  tracksExpiration: false,
  expirationWarningDays: "",
};

describe("editItemSchema", () => {
  it("accepts a minimal valid item (name only)", () => {
    expect(editItemSchema.safeParse(editBase).success).toBe(true);
  });

  it("requires a non-empty name", () => {
    const result = editItemSchema.safeParse({ ...editBase, name: "  " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["name"]);
    }
  });

  it("accepts a blank expiration warning (falls back to the org default)", () => {
    const result = editItemSchema.safeParse({
      ...editBase,
      tracksExpiration: true,
      expirationWarningDays: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a negative or non-integer expiration warning", () => {
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "-1" })
        .success,
    ).toBe(false);
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "3.5" })
        .success,
    ).toBe(false);
  });

  it("accepts a non-negative integer expiration warning", () => {
    expect(
      editItemSchema.safeParse({ ...editBase, expirationWarningDays: "30" })
        .success,
    ).toBe(true);
  });
});
```

The import line at the top becomes:

```ts
import {
  stockAdjustmentSchema,
  createItemSchema,
  createUomSchema,
  editItemSchema,
} from "../schemas";
```

- [ ] **Step 3: Run the schema tests to verify they fail**

Run: `npx jest src/features/inventory/__tests__/schemas.test.ts -t editItemSchema`
Expected: FAIL — `editItemSchema` is not exported (TypeScript/import error).

- [ ] **Step 4: Implement `editItemSchema`**

In `src/features/inventory/schemas.ts`, append at the end of the file:

```ts
/**
 * Edit-item form (the Catalog's full item editor). Exposes the "core + expiry
 * warning" field set: name (required), sku/description (optional, "" allowed and
 * meaningful — it clears the field server-side), a default unit of measure (a
 * `UnitOfMeasure` UUID, or "" for none), tracks-expiration, and — surfaced only
 * when expiration is tracked — a warning-days lead time. `expirationWarningDays`
 * is a string: "" means "use the org default" (sent as null); otherwise it must
 * be a non-negative whole number.
 */
export const editItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(255),
  sku: z.string().trim().max(100),
  description: z.string().trim().max(1000),
  defaultUom: z.string(), // UUID or ""
  tracksExpiration: z.boolean(),
  expirationWarningDays: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d+$/.test(v),
      "Enter a whole number of days (0 or more)",
    ),
});

export type EditItemInput = z.infer<typeof editItemSchema>;
```

- [ ] **Step 5: Run the schema tests to verify they pass**

Run: `npx jest src/features/inventory/__tests__/schemas.test.ts -t editItemSchema`
Expected: PASS (5 tests).

- [ ] **Step 6: Write the failing `buildUpdateItemPayload` tests**

Create `src/features/inventory/__tests__/item-payload.test.ts`:

```ts
import { buildUpdateItemPayload } from "../item-payload";
import type { EditItemInput } from "../schemas";

const base: EditItemInput = {
  name: "Gauze 4x4",
  sku: "",
  description: "",
  defaultUom: "",
  tracksExpiration: false,
  expirationWarningDays: "",
};

describe("buildUpdateItemPayload", () => {
  it("maps a cleared form to null defaults", () => {
    expect(buildUpdateItemPayload(base)).toEqual({
      name: "Gauze 4x4",
      sku: "",
      description: "",
      default_unit_of_measure: null,
      tracks_expiration: false,
      expiration_warning_days: null,
    });
  });

  it("passes through a chosen default unit and warning days", () => {
    const payload = buildUpdateItemPayload({
      ...base,
      defaultUom: "uom-1",
      tracksExpiration: true,
      expirationWarningDays: "30",
    });
    expect(payload.default_unit_of_measure).toBe("uom-1");
    expect(payload.tracks_expiration).toBe(true);
    expect(payload.expiration_warning_days).toBe(30);
  });

  it("trims name, sku, and description", () => {
    const payload = buildUpdateItemPayload({
      ...base,
      name: "  Tape  ",
      sku: "  TP-1  ",
      description: "  sticky  ",
    });
    expect(payload.name).toBe("Tape");
    expect(payload.sku).toBe("TP-1");
    expect(payload.description).toBe("sticky");
  });
});
```

- [ ] **Step 7: Run the payload tests to verify they fail**

Run: `npx jest src/features/inventory/__tests__/item-payload.test.ts`
Expected: FAIL — `../item-payload` does not exist.

- [ ] **Step 8: Implement `buildUpdateItemPayload`**

Create `src/features/inventory/item-payload.ts`:

```ts
import type { EditItemInput } from "./schemas";
import type { UpdateItemRequest } from "./types";

/**
 * Turn validated edit-item form values into a PATCH body. Blank optionals map to
 * their cleared wire form: no default unit → null, no warning-days → null (the
 * API reads null as "use the org default"). `sku`/`description` pass through —
 * "" included — so clearing them in the form clears them server-side.
 */
export function buildUpdateItemPayload(
  input: EditItemInput,
): UpdateItemRequest {
  return {
    name: input.name.trim(),
    sku: input.sku.trim(),
    description: input.description.trim(),
    default_unit_of_measure: input.defaultUom ? input.defaultUom : null,
    tracks_expiration: input.tracksExpiration,
    expiration_warning_days:
      input.expirationWarningDays === ""
        ? null
        : Number(input.expirationWarningDays),
  };
}
```

- [ ] **Step 9: Run the payload tests to verify they pass**

Run: `npx jest src/features/inventory/__tests__/item-payload.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 10: Write the failing `getFieldErrors` tests**

Create `src/lib/__tests__/api-error.test.ts`:

```ts
import { AxiosError, AxiosHeaders } from "axios";

import { getFieldErrors } from "../api-error";

/** Build an AxiosError with a given response status + body. */
function axiosErr(status: number, data: unknown): AxiosError {
  const err = new AxiosError("failed");
  err.response = {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
  return err;
}

describe("getFieldErrors", () => {
  it("returns {} for non-400 errors", () => {
    expect(getFieldErrors(axiosErr(409, { detail: "nope" }))).toEqual({});
  });

  it("returns {} for a bare { detail } message (not a field map)", () => {
    expect(getFieldErrors(axiosErr(400, { detail: "Bad request" }))).toEqual(
      {},
    );
  });

  it("maps DRF field errors to first-message strings", () => {
    const result = getFieldErrors(
      axiosErr(400, { name: ["This field may not be blank."] }),
    );
    expect(result).toEqual({ name: "This field may not be blank." });
  });

  it("unwraps the { error: { detail } } envelope", () => {
    const result = getFieldErrors(
      axiosErr(400, {
        error: {
          status_code: 400,
          detail: { sku: ["Ensure this field has no more than 100 characters."] },
        },
      }),
    );
    expect(result).toEqual({
      sku: "Ensure this field has no more than 100 characters.",
    });
  });
});
```

- [ ] **Step 11: Run the field-error tests to verify they fail**

Run: `npx jest src/lib/__tests__/api-error.test.ts`
Expected: FAIL — `getFieldErrors` is not exported.

- [ ] **Step 12: Implement `getFieldErrors`**

In `src/lib/api-error.ts`, append at the end of the file (the file already imports `isAxiosError` from `axios`):

```ts
/**
 * Extract DRF serializer field errors (`{ field: ["msg"], ... }`) from a 400,
 * honoring the `{ error: { status_code, detail } }` envelope. Returns `{}` for
 * non-400s and for bodies that are a bare message (`{ detail: "…" }`) rather than
 * a field map, so callers can map the result straight onto form inputs. Each
 * field resolves to its first message; `non_field_errors` is included under that
 * key for the caller to surface as a general error.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (!isAxiosError(error) || error.response?.status !== 400) return {};

  const raw = error.response.data;
  const envelope =
    raw &&
    typeof raw === "object" &&
    "error" in raw &&
    typeof (raw as { error?: unknown }).error === "object" &&
    (raw as { error: unknown }).error !== null &&
    "detail" in (raw as { error: object }).error
      ? (raw as { error: { detail?: unknown } }).error
      : null;
  const data = envelope ? envelope.detail : raw;

  if (!data || typeof data !== "object") return {};
  // A bare `{ detail: "…" }` is a message, not a field map.
  if (typeof (data as Record<string, unknown>).detail === "string") return {};

  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (Array.isArray(val) && typeof val[0] === "string") out[key] = val[0];
    else if (typeof val === "string") out[key] = val;
  }
  return out;
}
```

- [ ] **Step 13: Run the field-error tests to verify they pass**

Run: `npx jest src/lib/__tests__/api-error.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 14: Typecheck and commit**

Run: `npx tsc --noEmit`
Expected: no errors.

```bash
git add src/features/inventory/types.ts src/features/inventory/schemas.ts \
  src/features/inventory/item-payload.ts \
  src/features/inventory/__tests__/schemas.test.ts \
  src/features/inventory/__tests__/item-payload.test.ts \
  src/lib/api-error.ts src/lib/__tests__/api-error.test.ts
git commit -m "feat: add item edit schema, payload builder, and field-error helper"
```

---

## Task 2: Item edit/delete data layer (API, query, mutations)

**Files:**
- Modify: `src/features/inventory/api.ts`
- Modify: `src/features/inventory/queries.ts`
- Modify: `src/features/inventory/mutations.ts`

**Interfaces:**
- Consumes: `UpdateItemRequest`, `Item`, `Paginated<Item>`, `inventoryKeys`, `organizationKeys`.
- Produces:
  - `fetchItem(orgId: string, itemId: string): Promise<Item>`
  - `updateItem(orgId: string, itemId: string, payload: UpdateItemRequest): Promise<Item>`
  - `deleteItem(orgId: string, itemId: string): Promise<void>`
  - `inventoryKeys.item(orgId: string, itemId: string)`
  - `useItemQuery(orgId: string | undefined, itemId: string | undefined)` → returns the item, `initialData`-seeded from the cached lists.
  - `useUpdateItemMutation(orgId: string | undefined)` → `.mutate({ itemId, payload })`
  - `useDeleteItemMutation(orgId: string | undefined)` → `.mutate(itemId)`

- [ ] **Step 1: Add the API functions**

In `src/features/inventory/api.ts`, add `UpdateItemRequest` to the type import block (the `import type { … } from "./types"` list), then insert after the `createItem` function:

```ts
/** One catalog item by id (GET detail) — the edit screen's source of truth. */
export async function fetchItem(orgId: string, itemId: string): Promise<Item> {
  const { data } = await apiClient.get<Item>(
    `/api/organizations/${orgId}/items/${itemId}/`,
  );
  return data;
}

/** Edit a catalog item (PATCH — send only changed fields). Returns the item. */
export async function updateItem(
  orgId: string,
  itemId: string,
  payload: UpdateItemRequest,
): Promise<Item> {
  const { data } = await apiClient.patch<Item>(
    `/api/organizations/${orgId}/items/${itemId}/`,
    payload,
  );
  return data;
}

/**
 * Delete a catalog item (DELETE → 204). Throws on 409 when the item is still
 * referenced by other records (par lines, stock); the caller surfaces that
 * detail and asks the user to remove the references first.
 */
export async function deleteItem(
  orgId: string,
  itemId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/items/${itemId}/`);
}
```

- [ ] **Step 2: Add the query key and `useItemQuery`**

In `src/features/inventory/queries.ts`:

Update the imports at the top:

```ts
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";

import type { Paginated } from "@/features/organizations/types";

import {
  fetchInventoryUnits,
  fetchItem,
  fetchItemAdjustments,
  fetchItemStockLots,
  fetchItems,
  fetchUnitOverview,
  fetchUnitParTemplate,
  fetchUnitTypes,
  fetchUnitsOfMeasure,
} from "./api";
import type { Item, UnitLevel } from "./types";
```

Add a key inside the `inventoryKeys` object, after the `items` entry:

```ts
  item: (orgId: string, itemId: string) =>
    [...inventoryKeys.all, "item", orgId, itemId] as const,
```

Append this hook at the end of the file:

```ts
/**
 * One catalog item by id — the edit screen's source of truth. `initialData` is
 * seeded from any items-list page already in the cache (across every search
 * term) so the edit form paints instantly; the detail fetch then reconciles.
 * Idle until both an org id and an item id are known.
 */
export function useItemQuery(
  orgId: string | undefined,
  itemId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: inventoryKeys.item(orgId ?? "", itemId ?? ""),
    queryFn: () => fetchItem(orgId as string, itemId as string),
    enabled: !!orgId && !!itemId,
    initialData: () => {
      const lists = queryClient.getQueriesData<InfiniteData<Paginated<Item>>>({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      for (const [, data] of lists) {
        const found = data?.pages
          .flatMap((page) => page.results)
          .find((candidate) => candidate.id === itemId);
        if (found) return found;
      }
      return undefined;
    },
  });
}
```

- [ ] **Step 3: Add the update and delete mutations**

In `src/features/inventory/mutations.ts`:

Add `updateItem` and `deleteItem` to the `from "./api"` import block, and add `UpdateItemRequest` to the `from "./types"` type import block.

Append these two hooks at the end of the file:

```ts
/**
 * Edit a catalog item (PATCH). On success, write the returned item into its
 * detail cache and invalidate every item-search list (all search terms, by
 * prefix) so the Catalog reflects the change. Editing doesn't move the org-wide
 * item count, so the subscription gate is left alone. Idle until an org id is
 * known.
 */
export function useUpdateItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: UpdateItemRequest;
    }) => updateItem(orgId as string, itemId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        inventoryKeys.item(orgId ?? "", updated.id),
        updated,
      );
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
    },
  });
}

/**
 * Delete a catalog item (DELETE). On success invalidate the item-search lists so
 * it drops out of the Catalog, and the subscription (the org-wide item count
 * falls). A 409 — the item is still referenced — is thrown for the caller to
 * surface; it never reaches here. Idle until an org id is known.
 */
export function useDeleteItemMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => deleteItem(orgId as string, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "items", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}
```

- [ ] **Step 4: Typecheck, lint, and commit**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors (lint may print unrelated pre-existing warnings; no new errors from these files).

```bash
git add src/features/inventory/api.ts src/features/inventory/queries.ts src/features/inventory/mutations.ts
git commit -m "feat: add item fetch/update/delete data layer"
```

---

## Task 3: `CatalogItemRow` component

**Files:**
- Create: `src/features/inventory/components/CatalogItemRow.tsx`

**Interfaces:**
- Consumes: `Item` (from `../types`), `ItemIcon`/`ExpiringIcon` (from `@/components/icons`).
- Produces: `CatalogItemRow({ item: Item; uomLabel?: string; onPress: () => void })`

- [ ] **Step 1: Create the component**

Create `src/features/inventory/components/CatalogItemRow.tsx`:

```tsx
import { Pressable, View } from "react-native";

import { ExpiringIcon, ItemIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { Item } from "../types";

/**
 * A catalog item row for the item-catalog list: an item tile, the name, a
 * subtitle (SKU and/or an expiry badge), and the item's default unit on the
 * right. Tappable — opens the edit modal. No swipe actions (web-safe).
 */
export function CatalogItemRow({
  item,
  uomLabel,
  onPress,
}: {
  item: Item;
  uomLabel?: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const hasSubtitle = Boolean(item.sku) || item.tracks_expiration;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${item.name}`}
      onPress={onPress}
      className="flex-row items-center gap-3 bg-card px-4 py-3 active:opacity-70"
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
        <ItemIcon size={20} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold" numberOfLines={1}>
          {item.name}
        </Text>
        {hasSubtitle ? (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
            {item.sku ? (
              <Text variant="caption" tone="muted">
                {item.sku}
              </Text>
            ) : null}
            {item.tracks_expiration ? (
              <View className="flex-row items-center gap-1">
                <ExpiringIcon size={12} color={colors.textMuted} />
                <Text variant="caption" tone="muted">
                  Expiry
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      {uomLabel ? (
        <Text variant="caption" tone="muted">
          {uomLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}
```

- [ ] **Step 2: Typecheck, lint, and commit**

Run: `npx tsc --noEmit && npm run lint`
Expected: no new errors.

```bash
git add src/features/inventory/components/CatalogItemRow.tsx
git commit -m "feat: add catalog item row component"
```

---

## Task 4: `CatalogInfoSheet` component

**Files:**
- Create: `src/features/inventory/components/CatalogInfoSheet.tsx`

**Interfaces:**
- Consumes: `BottomSheet`/`BottomSheetRef` (from `@/components/ui/BottomSheet`), `CatalogIcon` (from `@/components/icons`).
- Produces: `CatalogInfoSheet({ ref?: Ref<CatalogInfoSheetRef> })`, `interface CatalogInfoSheetRef { present: () => void }`.

- [ ] **Step 1: Create the component**

Create `src/features/inventory/components/CatalogInfoSheet.tsx`:

```tsx
import { X } from "lucide-react-native";
import { useImperativeHandle, useRef, type Ref } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CatalogIcon } from "@/components/icons";
import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface CatalogInfoSheetRef {
  present: () => void;
}

const POINTS = [
  "Search by name or SKU to find any item.",
  "Tap an item to edit its details — name, SKU, description, default unit, and expiry tracking.",
  "Use the + button to add a new item to the catalog.",
  "An item that's on a par template or holding stock can't be deleted until those references are removed.",
];

/** Bottom sheet explaining what the Catalog screen does. */
export function CatalogInfoSheet({
  ref,
}: {
  ref?: Ref<CatalogInfoSheetRef>;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetRef>(null);

  useImperativeHandle(ref, () => ({
    present: () => sheetRef.current?.present(),
  }));

  return (
    <BottomSheet ref={sheetRef} scrollable topInset={insets.top}>
      <View className="gap-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <CatalogIcon size={22} color={colors.primary} />
            <Text variant="h3">About the Catalog</Text>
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

        <Text variant="bodySmall" tone="muted">
          The Catalog is every item your organization tracks — the master list
          behind your locations and par templates.
        </Text>

        <View className="gap-3">
          {POINTS.map((point) => (
            <View key={point} className="flex-row gap-2">
              <Text variant="bodySmall" tone="muted">
                •
              </Text>
              <Text variant="bodySmall" tone="muted" className="flex-1">
                {point}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}
```

- [ ] **Step 2: Typecheck, lint, and commit**

Run: `npx tsc --noEmit && npm run lint`
Expected: no new errors.

```bash
git add src/features/inventory/components/CatalogInfoSheet.tsx
git commit -m "feat: add catalog info bottom sheet"
```

---

## Task 5: `ItemCatalogScreen` (list) + route folder conversion

**Files:**
- Create: `src/features/inventory/screens/ItemCatalogScreen.tsx`
- Create: `src/app/(protected)/(tab2)/item-catalog/index.tsx`
- Delete: `src/app/(protected)/(tab2)/item-catalog.tsx`

**Interfaces:**
- Consumes: `useItemsQuery`, `useUnitsOfMeasureQuery`, `CatalogItemRow`, `CatalogInfoSheet`/`CatalogInfoSheetRef`, `CreateItemSheet`/`CreateItemSheetRef`, `useActiveOrganization`, `useSubscriptionGate`.
- Produces: `ItemCatalogScreen()`; navigates to `{ pathname: "/item-catalog/[itemId]", params: { itemId } }` (the target route is added in Task 6).

- [ ] **Step 1: Create the list screen**

Create `src/features/inventory/screens/ItemCatalogScreen.tsx`:

```tsx
import { FlashList } from "@shopify/flash-list";
import { Stack, useRouter } from "expo-router";
import { Info, Search } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddItemIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";

import {
  CatalogInfoSheet,
  type CatalogInfoSheetRef,
} from "../components/CatalogInfoSheet";
import { CatalogItemRow } from "../components/CatalogItemRow";
import {
  CreateItemSheet,
  type CreateItemSheetRef,
} from "../components/CreateItemSheet";
import { useItemsQuery, useUnitsOfMeasureQuery } from "../queries";
import type { Item } from "../types";

/** Full-width hairline between rows. */
function CatalogRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: the search field plus a result count. Defined at module scope and
 * passed to FlashList as an ELEMENT (not an inline component) so the input keeps
 * focus across keystrokes instead of remounting.
 */
function CatalogListHeader({
  count,
  search,
  onSearchChange,
}: {
  count: number | undefined;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={search}
        onChangeText={onSearchChange}
        placeholder="Search items"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {count !== undefined ? (
        <Text variant="caption" tone="muted">
          {count} {count === 1 ? "item" : "items"}
        </Text>
      ) : null}
    </View>
  );
}

/** The Catalog: a searchable, paginated manager for every item in the org. */
export function ItemCatalogScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const { guard } = useSubscriptionGate();

  const createSheetRef = useRef<CreateItemSheetRef>(null);
  const infoSheetRef = useRef<CatalogInfoSheetRef>(null);

  // Debounce the search term so each keystroke doesn't fire a request.
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const itemsQuery = useItemsQuery(orgId, debounced);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);

  // Items carry only a default_unit_of_measure UUID; resolve it to an
  // abbreviation via the org's units-of-measure list.
  const uomLabels = useMemo(() => {
    const map = new Map<string, string>();
    uomsQuery.data?.results.forEach((uom) =>
      map.set(uom.id, uom.abbreviation || uom.name),
    );
    return map;
  }, [uomsQuery.data]);

  const items = useMemo(
    () => itemsQuery.data?.pages.flatMap((page) => page.results) ?? [],
    [itemsQuery.data],
  );
  const totalCount = itemsQuery.data?.pages[0]?.count ?? items.length;

  const loadMore = () => {
    if (itemsQuery.hasNextPage && !itemsQuery.isFetchingNextPage) {
      itemsQuery.fetchNextPage();
    }
  };

  const openItem = (item: Item) =>
    router.push({
      pathname: "/item-catalog/[itemId]",
      params: { itemId: item.id },
    });
  const openCreate = () =>
    guard("items", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Catalog",
          headerRight: () => (
            <View className="flex-row items-center gap-4">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About the catalog"
                hitSlop={8}
                onPress={() => infoSheetRef.current?.present()}
                className="p-1 active:opacity-60"
              >
                <Info size={22} color={colors.textMain} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add item"
                hitSlop={8}
                onPress={openCreate}
                className="p-1 active:opacity-60"
              >
                <AddItemIcon size={24} color={colors.primary} />
              </Pressable>
            </View>
          ),
        }}
      />

      {/* Bounded + centered so the list isn't a full-width column on web. */}
      <View className="w-full max-w-2xl flex-1 self-center">
        <FlashList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <CatalogItemRow
              item={item}
              uomLabel={
                item.default_unit_of_measure
                  ? uomLabels.get(item.default_unit_of_measure)
                  : undefined
              }
              onPress={() => openItem(item)}
            />
          )}
          ItemSeparatorComponent={CatalogRowSeparator}
          ListHeaderComponent={
            <CatalogListHeader
              count={items.length > 0 ? totalCount : undefined}
              search={search}
              onSearchChange={setSearch}
            />
          }
          ListEmptyComponent={
            itemsQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : itemsQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(itemsQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => itemsQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center py-12">
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No items match your search."
                    : "No items yet — tap + to add your first."}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            itemsQuery.isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          // Top-anchored list that paginates at the bottom — MVCP would pin a
          // filtered item and scroll the search header off on clear.
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Created items refetch the lists via the create mutation's invalidation,
          so onCreated has nothing more to do here. */}
      <CreateItemSheet ref={createSheetRef} orgId={orgId} onCreated={() => {}} />
      <CatalogInfoSheet ref={infoSheetRef} />
    </View>
  );
}
```

- [ ] **Step 2: Delete the old route file and create the folder index**

```bash
git rm src/app/(protected)/(tab2)/item-catalog.tsx
```

Create `src/app/(protected)/(tab2)/item-catalog/index.tsx`:

```tsx
export { ItemCatalogScreen as default } from "@/features/inventory/screens/ItemCatalogScreen";
```

- [ ] **Step 3: Verify the route still resolves**

Run: `npx tsc --noEmit && npm run lint`
Expected: no new errors. (The `router.push` to `/item-catalog/[itemId]` typechecks only once Task 6 adds that route — if typed-routes flags it here, proceed to Task 6 and re-run; the pathname string is correct.)

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/screens/ItemCatalogScreen.tsx \
  "src/app/(protected)/(tab2)/item-catalog/index.tsx" \
  "src/app/(protected)/(tab2)/item-catalog.tsx"
git commit -m "feat: build item catalog list screen with search and create"
```

---

## Task 6: `EditItemScreen` (fullScreenModal) + route + layout registration

**Files:**
- Create: `src/features/inventory/screens/EditItemScreen.tsx`
- Create: `src/app/(protected)/(tab2)/item-catalog/[itemId].tsx`
- Modify: `src/app/(protected)/(tab2)/_layout.tsx`

**Interfaces:**
- Consumes: `useItemQuery`, `useUnitsOfMeasureQuery`, `useUpdateItemMutation`, `useDeleteItemMutation`, `editItemSchema`/`EditItemInput`, `buildUpdateItemPayload`, `getFieldErrors`, `getErrorMessage`, `useModalDismiss`, `useToast`, `ModalCloseButton`.
- Produces: `EditItemScreen()` rendered at `/item-catalog/[itemId]`.

- [ ] **Step 1: Create the edit screen**

Create `src/features/inventory/screens/EditItemScreen.tsx`:

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { Stack, useLocalSearchParams } from "expo-router";
import { Hash, Package } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Switch } from "@/components/ui/Switch";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { ModalToastOutlet, useToast } from "@/components/ui/Toast";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage, getFieldErrors } from "@/lib/api-error";
import { useActiveOrganization } from "@/features/organizations/hooks";

import { buildUpdateItemPayload } from "../item-payload";
import { useDeleteItemMutation, useUpdateItemMutation } from "../mutations";
import { useItemQuery, useUnitsOfMeasureQuery } from "../queries";
import { editItemSchema, type EditItemInput } from "../schemas";

/** Maps API serializer field names to this form's field names for 400 mapping. */
const FIELD_MAP: Record<string, keyof EditItemInput> = {
  name: "name",
  sku: "sku",
  description: "description",
  default_unit_of_measure: "defaultUom",
  tracks_expiration: "tracksExpiration",
  expiration_warning_days: "expirationWarningDays",
};

/**
 * Full-screen modal editor for one catalog item. Seeds instantly from the list
 * cache (via useItemQuery's initialData), saves via PATCH, and hosts delete with
 * an inline two-step confirm. Close (X) and the header live in the tab2 layout;
 * this screen owns the Save action and the form body.
 */
export function EditItemScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const dismiss = useModalDismiss();
  const { orgId } = useActiveOrganization();

  const itemQuery = useItemQuery(orgId, itemId);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);
  const updateMutation = useUpdateItemMutation(orgId);
  const deleteMutation = useDeleteItemMutation(orgId);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { control, handleSubmit, reset, setError, watch, formState } =
    useForm<EditItemInput>({
      resolver: zodResolver(editItemSchema),
      defaultValues: {
        name: "",
        sku: "",
        description: "",
        defaultUom: "",
        tracksExpiration: false,
        expirationWarningDays: "",
      },
      mode: "onChange",
    });

  const item = itemQuery.data;

  // Populate the form once the item is available (usually immediately, seeded
  // from the list cache).
  useEffect(() => {
    if (item) {
      reset({
        name: item.name,
        sku: item.sku,
        description: item.description,
        defaultUom: item.default_unit_of_measure ?? "",
        tracksExpiration: item.tracks_expiration,
        expirationWarningDays:
          item.expiration_warning_days === null
            ? ""
            : String(item.expiration_warning_days),
      });
    }
  }, [item, reset]);

  const tracksExpiration = watch("tracksExpiration");
  const uoms = uomsQuery.data?.results ?? [];

  const submit = (values: EditItemInput) => {
    setSubmitError(null);
    updateMutation.mutate(
      { itemId: itemId as string, payload: buildUpdateItemPayload(values) },
      {
        onSuccess: () => {
          toast.show({
            variant: "success",
            title: "Saved",
            message: "Item updated",
          });
          dismiss();
        },
        onError: (error) => {
          const fieldErrors = getFieldErrors(error);
          let mapped = false;
          for (const [apiField, message] of Object.entries(fieldErrors)) {
            const formField = FIELD_MAP[apiField];
            if (formField) {
              setError(formField, { message });
              mapped = true;
            }
          }
          if (!mapped) setSubmitError(getErrorMessage(error));
        },
      },
    );
  };

  const onSave = handleSubmit(submit);

  const confirmDelete = () => {
    setDeleteError(null);
    deleteMutation.mutate(itemId as string, {
      onSuccess: () => {
        toast.show({
          variant: "success",
          title: "Deleted",
          message: "Item deleted",
        });
        dismiss();
      },
      // A 409 (item still referenced) surfaces its detail here; keep the screen
      // open so the user can go remove the references first.
      onError: (error) => setDeleteError(getErrorMessage(error)),
    });
  };

  const saveDisabled = updateMutation.isPending || !formState.isValid;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save item"
              hitSlop={8}
              disabled={saveDisabled}
              onPress={onSave}
              className="p-1 active:opacity-60"
            >
              <Text
                variant="body"
                className="font-semibold"
                style={{ color: saveDisabled ? colors.textMuted : colors.primary }}
              >
                Save
              </Text>
            </Pressable>
          ),
        }}
      />

      {itemQuery.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : itemQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text tone="muted" className="text-center">
            {getErrorMessage(itemQuery.error)}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => itemQuery.refetch()}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pt-6"
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <View className="gap-4">
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Item name"
                  icon={<Package size={18} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.name?.message}
                  placeholder="e.g. Gauze 4x4"
                  autoCapitalize="words"
                />
              )}
            />

            <Controller
              control={control}
              name="sku"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="SKU (optional)"
                  icon={<Hash size={18} color={colors.textMuted} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.sku?.message}
                  placeholder="e.g. GZ-44"
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  label="Description (optional)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.description?.message}
                  placeholder="Notes about this item"
                  multiline
                />
              )}
            />

            {/* Default unit — existing org units; tap the selected one to clear. */}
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
                      No units of measure yet.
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

            {/* Warning lead time — only meaningful when expiration is tracked. */}
            {tracksExpiration ? (
              <Controller
                control={control}
                name="expirationWarningDays"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    label="Expiration warning (days before)"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={formState.errors.expirationWarningDays?.message}
                    placeholder="Leave blank to use the org default"
                    keyboardType="number-pad"
                  />
                )}
              />
            ) : null}

            {submitError ? (
              <Text variant="bodySmall" tone="error">
                {submitError}
              </Text>
            ) : null}

            <Button
              label="Save changes"
              onPress={onSave}
              loading={updateMutation.isPending}
              disabled={saveDisabled}
            />

            {/* Delete — inline two-step confirm (no Alert.alert; web-safe). */}
            <View className="mt-6 gap-2 border-t border-border pt-6">
              {deleteError ? (
                <Text variant="bodySmall" tone="error">
                  {deleteError}
                </Text>
              ) : null}
              {confirmingDelete ? (
                <View className="gap-3">
                  <Text variant="bodySmall" tone="muted">
                    Delete this item? This can&apos;t be undone.
                  </Text>
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Button
                        label="Cancel"
                        variant="secondary"
                        onPress={() => setConfirmingDelete(false)}
                        disabled={deleteMutation.isPending}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        label="Delete"
                        variant="danger"
                        onPress={confirmDelete}
                        loading={deleteMutation.isPending}
                      />
                    </View>
                  </View>
                </View>
              ) : (
                <Button
                  label="Delete item"
                  variant="danger"
                  onPress={() => {
                    setDeleteError(null);
                    setConfirmingDelete(true);
                  }}
                />
              )}
            </View>
          </View>
        </ScrollView>
      )}

      {/* Presented as a native full-screen modal (see the tab2 layout). This
          outlet makes save/delete toasts surface ABOVE the modal instead of
          behind it — every toast-using fullScreenModal in this repo renders one
          (e.g. ItemDetailScreen, CreateParTemplateScreen). Placed at the root so
          it covers the loading / error / form branches alike. */}
      <ModalToastOutlet />
    </View>
  );
}
```

> **Note:** the destructive `Button` variant is named `"danger"` (`bg-error-soft` / `text-error`, per `src/components/ui/Button.tsx`) — used in both delete buttons above. `TextInput` supports `label`, `error`, `icon`, `multiline`, and passes through `keyboardType`; `SelectableOption` takes `selected`, `onPress`, `title`, `description` — all confirmed against the components.

- [ ] **Step 2: Create the edit route file**

Create `src/app/(protected)/(tab2)/item-catalog/[itemId].tsx`:

```tsx
export { EditItemScreen as default } from "@/features/inventory/screens/EditItemScreen";
```

- [ ] **Step 3: Register the modal route in the tab2 layout**

In `src/app/(protected)/(tab2)/_layout.tsx`, add the `ModalCloseButton` import and register the edit route. The file becomes:

```tsx
import { Stack } from "expo-router";

import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Stack for the Organization tab. Header colors are set at the navigator level (mirrors
 * the Inventory tab and the root Stack) so pushed screens get a themed native
 * header and back button without a first-frame flash.
 */
export default function Tab2Layout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: "minimal",
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.textMain,
        headerTitleStyle: { color: colors.textMain },
        // No bottom hairline under any header in this stack.
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: "Organization" }} />
      <Stack.Screen
        name="item-catalog/[itemId]"
        // fullScreenModal (not the pageSheet "modal"): matches the item screen in
        // the Inventory tab and avoids the pageSheet swipe-dismiss fighting inner
        // scrolling. The close (X) lives here so it covers every render branch
        // (loading / error / form); the screen owns the "Save" headerRight.
        options={{
          title: "Edit item",
          presentation: "fullScreenModal",
          headerLeft: () => <ModalCloseButton />,
        }}
      />
    </Stack>
  );
}
```

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: no new errors — including the `router.push({ pathname: "/item-catalog/[itemId]", … })` call from Task 5, which now resolves against the registered route.

- [ ] **Step 5: Manual smoke (maintainer)**

Run: `npm run web` (or `npm run ios`), open `/item-catalog`. Verify: list loads + paginates, search filters, **+** opens create (plan-gated), tapping a row opens the edit modal seeded with the item, Save persists and the row updates, Delete → inline confirm → deletes (and a referenced item shows the 409 message inline).

- [ ] **Step 6: Commit**

```bash
git add src/features/inventory/screens/EditItemScreen.tsx \
  "src/app/(protected)/(tab2)/item-catalog/[itemId].tsx" \
  "src/app/(protected)/(tab2)/_layout.tsx"
git commit -m "feat: add item edit modal screen with delete"
```

---

## Self-Review

**Spec coverage:**
- Fetch + display all org items, paginated FlashList → Task 5 (`useItemsQuery` infinite + FlashList).
- Searchable → Task 5 (debounced server-side search).
- Create → Task 5 (reused `CreateItemSheet`, plan-gated via `guard("items", …)`).
- Edit → Tasks 1/2/6 (`editItemSchema`, `buildUpdateItemPayload`, `useUpdateItemMutation`, `EditItemScreen`, core + expiry-warning fields).
- Delete + 409 handling → Tasks 2/6 (`useDeleteItemMutation`, inline confirm, `getErrorMessage` surfaces the `detail`).
- Per-field 400 mapping → Tasks 1/6 (`getFieldErrors` + `FIELD_MAP` + `setError`).
- Info sheet → Task 4 (`CatalogInfoSheet`) wired in Task 5.
- Route folder conversion keeping `/item-catalog` → Task 5; edit modal route + layout → Task 6.
- Tests for `editItemSchema`, `buildUpdateItemPayload`, `getFieldErrors` → Task 1.

**Placeholder scan:** none — every code step contains complete content. The one conditional (Button `destructive` variant) is called out with an explicit verification + fallback in Task 6 Step 1.

**Type consistency:** `useUpdateItemMutation.mutate({ itemId, payload })`, `useDeleteItemMutation.mutate(itemId)`, `useItemQuery(orgId, itemId)`, `inventoryKeys.item(orgId, itemId)`, `EditItemInput` fields, and `UpdateItemRequest` fields are used identically across Tasks 1, 2, and 6. `getFieldErrors`/`getErrorMessage` signatures match their call sites.
