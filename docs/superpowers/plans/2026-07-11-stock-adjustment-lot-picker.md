# Stock Adjustment Lot Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the Item Details **Add 1** / **Use 1** buttons to record stock adjustments — non-tracked items in one tap, expiration-tracked items via a lot-picker bottom sheet — with loading and error states.

**Architecture:** Non-tracked items call the shared `useCreateStockAdjustmentMutation` directly (quantity `1`). Expiration-tracked items open a single `StockAdjustSheet` (mode `add`/`use`) that lists the item's `StockLot`s (fetched from the existing `stock-lots` endpoint), lets the user pick a lot — or, in add mode, create a new one with an expiration date — and posts the adjustment targeting that lot. The on-hand number refreshes via query invalidation. No backend change.

**Tech Stack:** Expo (SDK 56) / React Native, TypeScript, TanStack React Query, `@gorhom/bottom-sheet`, Jest.

## Global Constraints

- Server state only through React Query hooks (`data-fetching` skill): endpoint fns in `<feature>/api.ts`, hooks in `queries.ts`/`mutations.ts`, feature-namespaced keys from `inventoryKeys`.
- Errors rendered via `getErrorMessage(error)` from `src/lib/api-error.ts`.
- Styling via semantic Tailwind classes / `useThemeColors`; light + dark; web-safe (no native-only APIs on web) — `theming` + `web-styling` skills.
- Lots are identified by **expiration date only**; `lot_number` is passed through from existing lots, never set by the user.
- Quantities are DRF **decimal strings**.
- Commit messages use Conventional Commits prefixes; **no** `Co-Authored-By: Claude` trailer.
- Verify commands: tests `npx jest <path>`; typecheck `npx tsc --noEmit`; lint `npx expo lint`.

---

### Task 1: Types + pure adjustment/lot helpers

**Files:**
- Modify: `src/features/inventory/types.ts` (add `StockLot`, widen `CreateStockAdjustmentRequest`)
- Modify: `src/features/inventory/adjustment-payload.ts` (add `buildLotAdjustmentPayload`, `sortLotsByExpiration`, `lotAdjustmentError`)
- Test: `src/features/inventory/__tests__/adjustment-payload.test.ts`

**Interfaces:**
- Produces:
  - `interface StockLot { id: string; item: string; quantity: string; unit_of_measure: string; expiration_date: string | null; lot_number: string; created_at: string; updated_at: string }`
  - `CreateStockAdjustmentRequest` widened to `{ item: string; adjustment_type: "add" | "remove"; quantity: string; unit_of_measure?: string; expiration_date?: string; lot_number?: string }`
  - `buildLotAdjustmentPayload(params: LotAdjustmentParams): CreateStockAdjustmentRequest`
  - `sortLotsByExpiration(lots: StockLot[]): StockLot[]`
  - `lotAdjustmentError(params: LotAdjustmentValidation): string | null`
  - `interface LotAdjustmentParams { mode: "add" | "use"; item: string; quantity: string; lot: StockLot | null; newExpirationDate?: Date | null; itemUnitOfMeasure?: string | null }`
  - `interface LotAdjustmentValidation { mode: "add" | "use"; quantity: string; lot: StockLot | null; isNewLot: boolean; newExpirationDate?: Date | null }`

- [ ] **Step 1: Add the `StockLot` type and widen `CreateStockAdjustmentRequest`**

In `src/features/inventory/types.ts`, replace the existing `CreateStockAdjustmentRequest` block:

```ts
/**
 * A stock lot: a distinct batch of one item in one unit, keyed by
 * `(expiration_date, lot_number)`. On-hand for an item is the sum across its
 * lots. Quantities are DRF decimal strings; FKs are UUIDs.
 */
export interface StockLot {
  id: string;
  item: string; // Item UUID
  quantity: string; // DRF decimal string
  unit_of_measure: string; // UnitOfMeasure UUID
  expiration_date: string | null; // ISO date
  lot_number: string;
  created_at: string;
  updated_at: string;
}

/**
 * Payload for a stock adjustment. `add` increases on-hand, `remove` decreases it.
 * `unit_of_measure` is optional — the server falls back to the item's
 * `default_unit_of_measure`. `expiration_date`/`lot_number` target a specific lot
 * (required to add to an expiration-tracked item, and to identify the lot a
 * remove draws from).
 */
export interface CreateStockAdjustmentRequest {
  item: string;
  adjustment_type: "add" | "remove";
  quantity: string; // decimal string
  unit_of_measure?: string; // omit to use the item's default unit of measure
  expiration_date?: string; // ISO date
  lot_number?: string;
}
```

- [ ] **Step 2: Write the failing tests for the new helpers**

Append to `src/features/inventory/__tests__/adjustment-payload.test.ts`:

```ts
import {
  buildLotAdjustmentPayload,
  sortLotsByExpiration,
  lotAdjustmentError,
} from "../adjustment-payload";
import type { StockLot } from "../types";

const lot = (over: Partial<StockLot> = {}): StockLot => ({
  id: "lot-1",
  item: "item-1",
  quantity: "10",
  unit_of_measure: "uom-lot",
  expiration_date: "2026-09-01",
  lot_number: "ABC",
  created_at: "",
  updated_at: "",
  ...over,
});

describe("buildLotAdjustmentPayload", () => {
  it("use mode targets the selected lot with a remove", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "use",
        item: "item-1",
        quantity: " 2 ",
        lot: lot(),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "remove",
      quantity: "2",
      unit_of_measure: "uom-lot",
      expiration_date: "2026-09-01",
      lot_number: "ABC",
    });
  });

  it("add to an existing lot inherits its date/uom/lot_number", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "3",
        lot: lot({ lot_number: "" }),
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "3",
      unit_of_measure: "uom-lot",
      expiration_date: "2026-09-01",
      lot_number: "",
    });
  });

  it("add to a new lot uses the picked date, item uom, and no lot_number", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "5",
        lot: null,
        newExpirationDate: new Date(2026, 8, 1),
        itemUnitOfMeasure: "uom-item",
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "5",
      unit_of_measure: "uom-item",
      expiration_date: "2026-09-01",
    });
  });

  it("omits unit_of_measure for a new lot when the item has none", () => {
    expect(
      buildLotAdjustmentPayload({
        mode: "add",
        item: "item-1",
        quantity: "5",
        lot: null,
        newExpirationDate: new Date(2026, 8, 1),
        itemUnitOfMeasure: null,
      }),
    ).toEqual({
      item: "item-1",
      adjustment_type: "add",
      quantity: "5",
      expiration_date: "2026-09-01",
    });
  });
});

describe("sortLotsByExpiration", () => {
  it("orders earliest expiration first, nulls last, without mutating input", () => {
    const input = [
      lot({ id: "c", expiration_date: null }),
      lot({ id: "a", expiration_date: "2026-08-01" }),
      lot({ id: "b", expiration_date: "2026-10-01" }),
    ];
    expect(sortLotsByExpiration(input).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(input[0].id).toBe("c"); // original array untouched
  });
});

describe("lotAdjustmentError", () => {
  it("rejects a non-positive or non-numeric quantity", () => {
    expect(
      lotAdjustmentError({ mode: "add", quantity: "0", lot: lot(), isNewLot: false }),
    ).toBe("Enter a quantity greater than zero");
    expect(
      lotAdjustmentError({ mode: "add", quantity: "x", lot: lot(), isNewLot: false }),
    ).toBe("Enter a quantity greater than zero");
  });

  it("requires a selected lot when using", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "1", lot: null, isNewLot: false }),
    ).toBe("Select a lot");
  });

  it("requires an expiration date for a new lot", () => {
    expect(
      lotAdjustmentError({
        mode: "add",
        quantity: "1",
        lot: null,
        isNewLot: true,
        newExpirationDate: null,
      }),
    ).toBe("Select an expiration date");
  });

  it("rejects using more than the lot holds", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "20", lot: lot({ quantity: "10" }), isNewLot: false }),
    ).toBe("Only 10 on hand in this lot");
  });

  it("returns null when valid", () => {
    expect(
      lotAdjustmentError({ mode: "use", quantity: "2", lot: lot(), isNewLot: false }),
    ).toBeNull();
    expect(
      lotAdjustmentError({
        mode: "add",
        quantity: "2",
        lot: null,
        isNewLot: true,
        newExpirationDate: new Date(2026, 8, 1),
      }),
    ).toBeNull();
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx jest src/features/inventory/__tests__/adjustment-payload.test.ts`
Expected: FAIL — `buildLotAdjustmentPayload`, `sortLotsByExpiration`, `lotAdjustmentError` are not exported.

- [ ] **Step 4: Implement the helpers**

Append to `src/features/inventory/adjustment-payload.ts` (it already imports `toIsoDateString`'s siblings; add the `StockLot` type import to the existing type import line):

```ts
import type {
  CreateItemRequest,
  CreateStockAdjustmentRequest,
  StockLot,
} from "./types";

/** Inputs for building a lot-targeted stock adjustment (Item Details sheet). */
export interface LotAdjustmentParams {
  mode: "add" | "use";
  item: string; // Item UUID
  quantity: string; // decimal string (trimmed here)
  /** The lot to adjust; null only when adding to a brand-new lot. */
  lot: StockLot | null;
  /** Add-a-new-lot only: the chosen expiration date. */
  newExpirationDate?: Date | null;
  /** The item's own uom id, used when creating a new lot (no lot to inherit). */
  itemUnitOfMeasure?: string | null;
}

/**
 * Build the adjustment body for a lot-targeted add/use. Existing lots inherit
 * their uom, expiration date, and lot number so the server matches the exact
 * lot; a new lot (add only) carries the picked date and the item's uom (omitted
 * to let the server default from the item).
 */
export function buildLotAdjustmentPayload(
  params: LotAdjustmentParams,
): CreateStockAdjustmentRequest {
  const { mode, item, quantity, lot, newExpirationDate, itemUnitOfMeasure } =
    params;
  const base = {
    item,
    adjustment_type: (mode === "use" ? "remove" : "add") as "add" | "remove",
    quantity: quantity.trim(),
  };

  if (lot) {
    return {
      ...base,
      unit_of_measure: lot.unit_of_measure,
      ...(lot.expiration_date ? { expiration_date: lot.expiration_date } : {}),
      lot_number: lot.lot_number,
    };
  }

  // New lot (add mode only).
  return {
    ...base,
    ...(itemUnitOfMeasure ? { unit_of_measure: itemUnitOfMeasure } : {}),
    ...(newExpirationDate
      ? { expiration_date: toIsoDateString(newExpirationDate) }
      : {}),
  };
}

/** Lots earliest-expiration first (FEFO), nulls last. Does not mutate input. */
export function sortLotsByExpiration(lots: StockLot[]): StockLot[] {
  return [...lots].sort((a, b) => {
    if (a.expiration_date === b.expiration_date) return 0;
    if (a.expiration_date === null) return 1;
    if (b.expiration_date === null) return -1;
    return a.expiration_date < b.expiration_date ? -1 : 1;
  });
}

/** Validation inputs for a lot adjustment (mirrors the sheet's state). */
export interface LotAdjustmentValidation {
  mode: "add" | "use";
  quantity: string;
  lot: StockLot | null;
  isNewLot: boolean;
  newExpirationDate?: Date | null;
}

/** The first blocking problem with a pending lot adjustment, or null if valid. */
export function lotAdjustmentError(
  params: LotAdjustmentValidation,
): string | null {
  const { mode, quantity, lot, isNewLot, newExpirationDate } = params;
  const n = Number(quantity.trim());
  if (!Number.isFinite(n) || n <= 0) {
    return "Enter a quantity greater than zero";
  }
  if (mode === "add" && isNewLot) {
    if (!newExpirationDate) return "Select an expiration date";
    return null;
  }
  if (!lot) return "Select a lot";
  if (mode === "use" && n > Number(lot.quantity)) {
    return `Only ${lot.quantity} on hand in this lot`;
  }
  return null;
}
```

Note: the existing `import type { CreateItemRequest, CreateStockAdjustmentRequest } from "./types";` line is replaced by the three-symbol import above.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx jest src/features/inventory/__tests__/adjustment-payload.test.ts`
Expected: PASS (all suites, including the pre-existing `buildAdjustmentPayload`/`buildItemPayload` tests).

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add src/features/inventory/types.ts src/features/inventory/adjustment-payload.ts src/features/inventory/__tests__/adjustment-payload.test.ts
git commit -m "feat: add stock-lot type and lot-adjustment payload helpers"
```

---

### Task 2: Data layer — lots query + adjustment invalidation

**Files:**
- Modify: `src/features/inventory/api.ts` (add `fetchItemStockLots`)
- Modify: `src/features/inventory/queries.ts` (add `inventoryKeys.stockLots` + `useItemStockLotsQuery`)
- Modify: `src/features/inventory/mutations.ts` (extend `useCreateStockAdjustmentMutation` invalidation)

**Interfaces:**
- Consumes: `StockLot` (Task 1), `Paginated<T>` from `@/features/organizations/types`.
- Produces:
  - `fetchItemStockLots(orgId: string, unitId: string, itemId: string): Promise<Paginated<StockLot>>`
  - `inventoryKeys.stockLots(orgId: string, unitId: string, itemId: string)`
  - `useItemStockLotsQuery(orgId: string | undefined, unitId: string | undefined, itemId: string | undefined, enabled: boolean)`

- [ ] **Step 1: Add the endpoint function**

In `src/features/inventory/api.ts`, add `StockLot` to the type import from `./types`, then add after `createStockAdjustment`:

```ts
/**
 * An item's stock lots within one unit (each a batch keyed by expiration date +
 * lot number). Used by the Item Details adjust sheet to pick which lot to add to
 * or use from. An item has few lots, so the first page is sufficient.
 */
export async function fetchItemStockLots(
  orgId: string,
  unitId: string,
  itemId: string,
): Promise<Paginated<StockLot>> {
  const { data } = await apiClient.get<Paginated<StockLot>>(
    `/api/organizations/${orgId}/units/${unitId}/stock-lots/`,
    { params: { item: itemId } },
  );
  return data;
}
```

- [ ] **Step 2: Add the query key and hook**

In `src/features/inventory/queries.ts`:

Add `fetchItemStockLots` to the import from `./api`. Add to the `inventoryKeys` object (after `itemAdjustments`):

```ts
  stockLots: (orgId: string, unitId: string, itemId: string) =>
    [...inventoryKeys.all, "stock-lots", orgId, unitId, itemId] as const,
```

Add the hook after `useItemAdjustmentsQuery`:

```ts
/**
 * An item's stock lots within a unit — the Item Details adjust sheet's lot list.
 * `enabled` gates it to expiration-tracked items (non-tracked items adjust their
 * single implicit lot directly, without the sheet). Idle until all ids are known.
 */
export function useItemStockLotsQuery(
  orgId: string | undefined,
  unitId: string | undefined,
  itemId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: inventoryKeys.stockLots(orgId ?? "", unitId ?? "", itemId ?? ""),
    queryFn: () =>
      fetchItemStockLots(orgId as string, unitId as string, itemId as string),
    enabled: !!orgId && !!unitId && !!itemId && enabled,
  });
}
```

- [ ] **Step 3: Extend the adjustment mutation's invalidation**

In `src/features/inventory/mutations.ts`, update `useCreateStockAdjustmentMutation`'s `onSuccess` to also refresh the lot list and the activity feed. Replace its `onSuccess`:

```ts
    onSuccess: () => {
      // On-hand roll-ups on this unit and every ancestor (overview tree).
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "overview", orgId ?? ""],
      });
      // The adjust sheet's lot list and the Item Details activity feed.
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "stock-lots", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: [...inventoryKeys.all, "adjustments", orgId ?? ""],
      });
    },
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/features/inventory/api.ts src/features/inventory/queries.ts src/features/inventory/mutations.ts
git commit -m "feat: add item stock-lots query and adjustment cache invalidation"
```

---

### Task 3: `StockAdjustSheet` component

**Files:**
- Create: `src/features/inventory/components/StockAdjustSheet.tsx`

**Interfaces:**
- Consumes: `useItemStockLotsQuery` (Task 2), `useCreateStockAdjustmentMutation`, `buildLotAdjustmentPayload`/`sortLotsByExpiration`/`lotAdjustmentError` (Task 1), `BottomSheet`/`BottomSheetRef`, `Button`, `Text`, `TextInput`, `ExpirationDateField`, `getErrorMessage`, `OverviewItem`.
- Produces: `StockAdjustSheet` (default-ish named export) with props:
  - `interface StockAdjustSheetProps { ref?: Ref<BottomSheetRef>; mode: "add" | "use"; orgId: string | undefined; unitId: string | undefined; item: OverviewItem; onCompleted?: () => void }`

- [ ] **Step 1: Create the component**

Create `src/features/inventory/components/StockAdjustSheet.tsx`:

```tsx
import { Check, Plus } from "lucide-react-native";
import { useEffect, useMemo, useState, type Ref } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { BottomSheet, type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  buildLotAdjustmentPayload,
  lotAdjustmentError,
  sortLotsByExpiration,
} from "../adjustment-payload";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { useItemStockLotsQuery } from "../queries";
import type { OverviewItem, StockLot } from "../types";
import { ExpirationDateField } from "./ExpirationDateField";
import { formatMonthYear, formatQty } from "../screens/location-detail-rows";

export interface StockAdjustSheetProps {
  ref?: Ref<BottomSheetRef>;
  mode: "add" | "use";
  orgId: string | undefined;
  unitId: string | undefined;
  item: OverviewItem;
  /** Called after a successful adjustment so the parent can dismiss the sheet. */
  onCompleted?: () => void;
}

/**
 * Lot-targeted stock adjustment sheet for expiration-tracked items. In `use`
 * mode the user picks a lot to draw from (earliest-expiring preselected). In
 * `add` mode they top up an existing lot or create a new one with an expiration
 * date. Non-tracked items never open this — they adjust their single lot in one
 * tap from the card.
 */
export function StockAdjustSheet({
  ref,
  mode,
  orgId,
  unitId,
  item,
  onCompleted,
}: StockAdjustSheetProps) {
  const colors = useThemeColors();
  const lotsQuery = useItemStockLotsQuery(orgId, unitId, item.id, true);
  const adjust = useCreateStockAdjustmentMutation(orgId, unitId);

  const lots = useMemo(
    () => sortLotsByExpiration(lotsQuery.data?.results ?? []),
    [lotsQuery.data],
  );

  const [quantity, setQuantity] = useState("1");
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [isNewLot, setIsNewLot] = useState(false);
  const [newExpirationDate, setNewExpirationDate] = useState<Date | null>(null);

  // Preselect the earliest-expiring lot (FEFO) once lots load / mode changes.
  // Add mode starts unselected so neither an existing lot nor "New lot" is
  // presumed; use mode preselects the first lot.
  useEffect(() => {
    setQuantity("1");
    setIsNewLot(false);
    setNewExpirationDate(null);
    setSelectedLotId(mode === "use" ? (lots[0]?.id ?? null) : null);
    adjust.reset();
    // Re-run when the sheet's mode changes or the lot set loads.
  }, [mode, lots]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedLot = lots.find((l) => l.id === selectedLotId) ?? null;
  const validationError = lotAdjustmentError({
    mode,
    quantity,
    lot: isNewLot ? null : selectedLot,
    isNewLot,
    newExpirationDate,
  });

  const title = mode === "use" ? `Use ${item.name}` : `Add ${item.name}`;
  const confirmLabel = mode === "use" ? "Use stock" : "Add stock";

  const onConfirm = () => {
    const payload = buildLotAdjustmentPayload({
      mode,
      item: item.id,
      quantity,
      lot: isNewLot ? null : selectedLot,
      newExpirationDate,
      itemUnitOfMeasure: item.unit_of_measure?.id ?? null,
    });
    adjust.mutate(payload, { onSuccess: () => onCompleted?.() });
  };

  const selectLot = (lot: StockLot) => {
    setIsNewLot(false);
    setSelectedLotId(lot.id);
  };

  return (
    <BottomSheet ref={ref} scrollable>
      <View className="gap-4">
        <Text variant="title">{title}</Text>

        {lotsQuery.isPending ? (
          <View className="items-center py-6">
            <ActivityIndicator />
          </View>
        ) : lotsQuery.isError ? (
          <Text tone="muted">{getErrorMessage(lotsQuery.error)}</Text>
        ) : (
          <>
            {/* Lot list */}
            {lots.length === 0 && mode === "use" ? (
              <Text tone="muted">No stock to use.</Text>
            ) : (
              <View className="gap-2">
                <Text variant="label" tone="muted">
                  {mode === "use" ? "Use from lot" : "Add to lot"}
                </Text>
                {lots.map((lot) => {
                  const active = !isNewLot && selectedLotId === lot.id;
                  return (
                    <LotOption
                      key={lot.id}
                      active={active}
                      accent={colors.primary}
                      title={
                        lot.expiration_date
                          ? `Exp ${formatMonthYear(lot.expiration_date)}`
                          : "No expiration"
                      }
                      subtitle={`${formatQty(lot.quantity)} on hand`}
                      onPress={() => selectLot(lot)}
                    />
                  );
                })}

                {mode === "add" ? (
                  <LotOption
                    active={isNewLot}
                    accent={colors.primary}
                    title="New lot"
                    subtitle="Add a new expiration batch"
                    icon={<Plus size={18} color={colors.primary} />}
                    onPress={() => {
                      setIsNewLot(true);
                      setSelectedLotId(null);
                    }}
                  />
                ) : null}
              </View>
            )}

            {/* New-lot expiration date (add mode) */}
            {mode === "add" && isNewLot ? (
              <ExpirationDateField
                value={newExpirationDate}
                onChange={setNewExpirationDate}
              />
            ) : null}

            {/* Quantity */}
            <TextInput
              bottomSheet
              label="Quantity"
              keyboardType="decimal-pad"
              value={quantity}
              onChangeText={setQuantity}
            />

            {/* Mutation error */}
            {adjust.isError ? (
              <Text tone="error" variant="bodySmall">
                {getErrorMessage(adjust.error)}
              </Text>
            ) : null}

            <Button
              label={confirmLabel}
              loading={adjust.isPending}
              disabled={validationError !== null}
              icon={
                mode === "use" ? undefined : (
                  <Check size={18} color={colors.primaryForeground} />
                )
              }
              onPress={onConfirm}
            />
          </>
        )}
      </View>
    </BottomSheet>
  );
}

/** One selectable lot row (or the "New lot" row) in the adjust sheet. */
function LotOption({
  active,
  accent,
  title,
  subtitle,
  icon,
  onPress,
}: {
  active: boolean;
  accent: string;
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={`flex-row items-center gap-3 rounded-brand-card border px-4 py-3 active:opacity-80 ${
        active ? "border-primary bg-surface-strong" : "border-border bg-card"
      }`}
    >
      {icon ? <View className="shrink-0">{icon}</View> : null}
      <View className="flex-1">
        <Text className="font-semibold">{title}</Text>
        <Text variant="caption" tone="muted">
          {subtitle}
        </Text>
      </View>
      {active ? <Check size={18} color={accent} /> : null}
    </Pressable>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (If `colors.primaryForeground` is not a token, use `colors.primaryForeground` per `useThemeColors` — it is the same token used by `OnHandCard`'s Add button, so it resolves.)

- [ ] **Step 3: Lint**

Run: `npx expo lint`
Expected: no errors for the new file.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/components/StockAdjustSheet.tsx
git commit -m "feat: add lot-picker stock adjust sheet for tracked items"
```

---

### Task 4: Wire the buttons in `OnHandCard` / `ItemDetailScreen`

**Files:**
- Modify: `src/features/inventory/screens/ItemDetailScreen.tsx`

**Interfaces:**
- Consumes: `StockAdjustSheet` (Task 3), `useCreateStockAdjustmentMutation`, `useToast`, `BottomSheetRef`, `getErrorMessage`.

- [ ] **Step 1: Update imports and pass ids into `OnHandCard`**

In `src/features/inventory/screens/ItemDetailScreen.tsx`:

Add imports:

```tsx
import { useRef, useState, type ReactNode } from "react";
import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { useToast } from "@/components/ui/Toast";
import { useCreateStockAdjustmentMutation } from "../mutations";
import { StockAdjustSheet } from "../components/StockAdjustSheet";
```

Remove the `noop` const (lines around `/** No-op stand-in ... */ const noop = () => {};`).

Change the `OnHandCard` usage in the screen body from `<OnHandCard item={item} />` to:

```tsx
<OnHandCard item={item} orgId={orgId} unitId={unitId} />
```

- [ ] **Step 2: Rewrite `OnHandCard` to wire the buttons**

Replace the whole `OnHandCard` function (signature + body) with:

```tsx
/** On-hand hero card: current stock, par target, a fill bar, status line, and the
 *  stock action buttons. Non-tracked items adjust in one tap; expiration-tracked
 *  items open the lot-picker sheet. */
function OnHandCard({
  item,
  orgId,
  unitId,
}: {
  item: NonNullable<ReturnType<typeof findOverviewItem>>;
  orgId: string | undefined;
  unitId: string | undefined;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const status = getOnHandStatus(item);
  const toneColor = useToneColor(status.tone);
  const uom = item.unit_of_measure?.abbreviation ?? "";

  const tracksExpiration = item.tracks_expiration;
  const outOfStock = Number(item.on_hand) <= 0;

  const sheetRef = useRef<BottomSheetRef>(null);
  const [sheetMode, setSheetMode] = useState<"add" | "use">("add");

  const adjust = useCreateStockAdjustmentMutation(orgId, unitId);
  const pendingType = adjust.isPending
    ? adjust.variables?.adjustment_type
    : undefined;

  const onAction = (mode: "add" | "use") => {
    if (tracksExpiration) {
      setSheetMode(mode);
      sheetRef.current?.present();
      return;
    }
    adjust.mutate(
      {
        item: item.id,
        adjustment_type: mode === "use" ? "remove" : "add",
        quantity: "1",
        ...(item.unit_of_measure
          ? { unit_of_measure: item.unit_of_measure.id }
          : {}),
      },
      {
        onError: (error) =>
          toast.show({
            variant: "error",
            title: mode === "use" ? "Couldn't use stock" : "Couldn't add stock",
            message: getErrorMessage(error),
          }),
      },
    );
  };

  return (
    <View className="mt-4 rounded-brand-card border border-border bg-card p-4">
      <View className="flex-row items-start justify-between">
        <Text variant="bodySmall" tone="muted">
          On hand
        </Text>
        {item.par !== null ? (
          <View className="rounded-full bg-surface-strong px-2.5 py-1">
            <Text variant="caption" tone="muted" className="font-semibold">
              Par {formatQty(item.par)}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="mt-1 flex-row items-baseline gap-2">
        <Text variant="h1">{formatQty(item.on_hand)}</Text>
        {uom ? (
          <Text variant="bodyLarge" tone="muted">
            {uom}
          </Text>
        ) : null}
      </View>

      {status.progress !== null ? (
        <View className="mt-3 h-2 overflow-hidden rounded-full bg-surface-strong">
          <View
            className="h-full rounded-full"
            style={{
              width: `${Math.round(status.progress * 100)}%`,
              backgroundColor: toneColor,
            }}
          />
        </View>
      ) : null}

      <View className="mt-3 flex-row items-center gap-1.5">
        {status.tone === "success" ? (
          <AtParIcon size={16} color={toneColor} />
        ) : status.tone === "muted" ? null : (
          <BelowMinIcon size={16} color={toneColor} />
        )}
        <Text variant="bodySmall" tone={status.tone} className="font-semibold">
          {status.label}
        </Text>
      </View>

      {/* Stock actions */}
      <View className="mt-4 flex-row gap-3">
        <View className="flex-1">
          <Button
            label="Use 1"
            variant="tonal"
            loading={pendingType === "remove"}
            disabled={outOfStock || adjust.isPending}
            onPress={() => onAction("use")}
          />
        </View>
        <View className="flex-1">
          <Button
            label="Add 1"
            icon={<Plus size={18} color={colors.primaryForeground} />}
            loading={pendingType === "add"}
            disabled={adjust.isPending}
            onPress={() => onAction("add")}
          />
        </View>
      </View>

      <StockAdjustSheet
        ref={sheetRef}
        mode={sheetMode}
        orgId={orgId}
        unitId={unitId}
        item={item}
        onCompleted={() => sheetRef.current?.dismiss()}
      />
    </View>
  );
}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Lint**

Run: `npx expo lint`
Expected: no errors.

- [ ] **Step 5: Run the app and verify the flows** (mobile — iOS/Android; the sheet's new-lot date entry is mobile-only)

Run: `npx expo start` and open the Item Details screen for:
- A **non-tracked** item with stock: `Use 1` and `Add 1` each fire in one tap, the pressed button shows a brief spinner, and the on-hand number changes by 1. `Use 1` is disabled at 0 on hand. Kill the network to confirm an error toast appears.
- An **expiration-tracked** item: `Add 1` opens the sheet with the lot list + "New lot"; adding to an existing lot and creating a new lot (with a date) both succeed and update the number. `Use 1` opens the sheet with the earliest-expiring lot preselected; using succeeds and updates the number; using more than a lot holds shows the disabled-confirm validation / server error.

- [ ] **Step 6: Commit**

```bash
git add src/features/inventory/screens/ItemDetailScreen.tsx
git commit -m "feat: wire Add 1 / Use 1 stock actions on item details"
```

---

## Self-Review

**Spec coverage:**
- Remove second button row / keep Use 1 + Add 1 → Task 4 Step 2. ✓
- Non-tracked one-tap add/use, disable Use at 0, error toast, per-button spinner → Task 4. ✓
- Tracked → sheet with FEFO preselect, pick lot + editable quantity (use); existing-lot top-up + new-lot with date (add) → Task 3. ✓
- Data layer: `StockLot` type, widened request, `fetchItemStockLots`, `stockLots` key + query, extended invalidation → Tasks 1–2. ✓
- Lot-number expiration-only handling (pass through, never user-set) → `buildLotAdjustmentPayload` (Task 1). ✓
- Web: use + top-up work; new-lot date entry inert on web (inherited from `ExpirationDateField`) → Task 3 uses that component as-is. ✓
- Testing: pure helpers unit-tested; screen/sheet verified by running → Tasks 1 + 4. ✓

**Refinement vs spec:** validation is a pure `lotAdjustmentError` helper (unit-tested, matching the repo's pure-helper convention) rather than a Zod schema — same rules, more testable, no RHF needed for a selection sheet.

**Placeholder scan:** none — every step has concrete code/commands.

**Type consistency:** `StockLot`, `CreateStockAdjustmentRequest`, `LotAdjustmentParams`, `useItemStockLotsQuery(…, enabled)`, `buildLotAdjustmentPayload`, `sortLotsByExpiration`, `lotAdjustmentError` names/signatures match across Tasks 1–4.
