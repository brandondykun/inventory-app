# Add Items min/par Level Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let someone stocking a location optionally set that item's min/par level in the same form, creating the par line when none exists and updating it when one does.

**Architecture:** The stocking form (`AddItemForm`) gains two optional decimal inputs sharing the unit already picked for the stock add. `useUnitParTemplateQuery` (already the app's par source of truth) is read on mount so selecting an item can prefill any par line that already exists for `(item, this unit)`. Submit is sequenced: the stock adjustment posts first, then a pure helper (`resolveParWrite`) decides create / update / no-op and the matching existing mutation runs. A par failure never rolls back or hides the successful stock add.

**Tech Stack:** Expo (SDK 56) + React Native, TypeScript, React Hook Form + Zod (`@hookform/resolvers/zod`), TanStack React Query, NativeWind semantic classes, Jest (`jest-expo`).

**Spec:** `docs/superpowers/specs/2026-07-29-add-items-par-level-design.md`

## Global Constraints

- Copy is fixed. Field labels: `Target (par)` and `Restock at (min)` — verbatim from `AddParLineForm`. Section label: `Par level (optional)`. Validation messages: `Enter a target quantity`, `Cannot exceed the target quantity`, `Must be zero or greater`. Par-failure warning: `Added, but the par level couldn't be saved.`
- Never delete a par line from this screen. Blanking an existing par is a validation error, not a removal.
- The par line always reuses the form's `unitOfMeasure`. No second unit picker.
- Style with semantic NativeWind classes (`bg-card`, `text-text-muted`, …) or `useThemeColors()`. No hard-coded hex, no raw palette classes.
- This app ships to web too — no native-only APIs, no fixed pixel heights.
- Commit messages use Conventional Commits (`feat:`, `fix:`, `test:`, `refactor:`). Do **not** add a `Co-Authored-By: Claude` trailer.
- Verification commands, all run from `/Users/brandon/repos/inventory-app/app`:
  - `npm test -- <path>` — one test file
  - `npx tsc --noEmit` — typecheck (clean on `dev` as of `66e3641`; any error is yours)
  - `npm run lint`

---

### Task 1: Conditional par/min validation in the stocking schema

Adds `par`, `min`, and the derived `hasExistingPar` flag to `stockAdjustmentSchema`, with par conditionally required.

**Files:**
- Modify: `src/features/inventory/schemas.ts` (move `nonNegative`; extend `stockAdjustmentSchema` at lines 35-58)
- Test: `src/features/inventory/__tests__/schemas.test.ts` (extend the `base` literal at lines 8-14, add cases to the `stockAdjustmentSchema` describe)
- Modify: `src/features/inventory/__tests__/adjustment-payload.test.ts` (extend the `base` literal at lines 15-21)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `StockAdjustmentInput` gains three required properties — `par: string`, `min: string`, `hasExistingPar: boolean`. Tasks 2 and 3 rely on these exact names.

**Critical ordering detail:** `const nonNegative` currently sits at line ~88 of `schemas.ts`, *below* `stockAdjustmentSchema`. `const` is not hoisted, and `.refine(nonNegative, …)` reads the value at module-evaluation time — leaving it in place throws `ReferenceError: Cannot access 'nonNegative' before initialization` on import. It must move above `stockAdjustmentSchema`.

- [ ] **Step 1: Write the failing tests**

In `src/features/inventory/__tests__/schemas.test.ts`, extend the existing `base` literal (lines 8-14) so it satisfies the new type:

```ts
const base = {
  item: "item-1",
  quantity: "12",
  unitOfMeasure: "uom-1",
  tracksExpiration: false,
  expirationDate: null as Date | null,
  par: "",
  min: "",
  hasExistingPar: false,
};
```

Then add these cases inside the existing `describe("stockAdjustmentSchema", ...)` block:

```ts
it("accepts an add with no par or min", () => {
  expect(stockAdjustmentSchema.safeParse(base).success).toBe(true);
});

it("accepts an add with both par and min", () => {
  const result = stockAdjustmentSchema.safeParse({
    ...base,
    par: "10",
    min: "4",
  });
  expect(result.success).toBe(true);
});

it("accepts a par with no min", () => {
  expect(
    stockAdjustmentSchema.safeParse({ ...base, par: "10" }).success,
  ).toBe(true);
});

it("requires a par when a min is entered", () => {
  const result = stockAdjustmentSchema.safeParse({ ...base, min: "4" });
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error.issues[0].path).toEqual(["par"]);
    expect(result.error.issues[0].message).toBe("Enter a target quantity");
  }
});

it("requires a par when the item already has a par line here", () => {
  const result = stockAdjustmentSchema.safeParse({
    ...base,
    hasExistingPar: true,
  });
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error.issues[0].path).toEqual(["par"]);
  }
});

it("rejects a min above the par", () => {
  const result = stockAdjustmentSchema.safeParse({
    ...base,
    par: "5",
    min: "6",
  });
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error.issues[0].path).toEqual(["min"]);
    expect(result.error.issues[0].message).toBe(
      "Cannot exceed the target quantity",
    );
  }
});

it("accepts a min equal to the par", () => {
  expect(
    stockAdjustmentSchema.safeParse({ ...base, par: "5", min: "5" }).success,
  ).toBe(true);
});

it.each(["-1", "abc"])("rejects par %p", (par) => {
  expect(stockAdjustmentSchema.safeParse({ ...base, par }).success).toBe(false);
});

it.each(["-1", "abc"])("rejects min %p", (min) => {
  expect(
    stockAdjustmentSchema.safeParse({ ...base, par: "10", min }).success,
  ).toBe(false);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/features/inventory/__tests__/schemas.test.ts`
Expected: FAIL — the min-without-par, existing-par, and min>par cases pass validation because the schema has no such rules yet.

- [ ] **Step 3: Move `nonNegative` above `stockAdjustmentSchema`**

In `src/features/inventory/schemas.ts`, delete this line from its current spot just above `parLineSchema`:

```ts
const nonNegative = (v: string) => Number.isFinite(Number(v)) && Number(v) >= 0;
```

and re-add it immediately after the `import { z } from "zod";` line, with a comment explaining the placement:

```ts
import { z } from "zod";

/** A decimal-string quantity that is a real number, zero or greater. Declared
 *  here (not next to `parLineSchema`) because `stockAdjustmentSchema` below
 *  reads it at module-evaluation time — a later `const` would be in its TDZ. */
const nonNegative = (v: string) => Number.isFinite(Number(v)) && Number(v) >= 0;
```

- [ ] **Step 4: Extend `stockAdjustmentSchema`**

Replace the whole `stockAdjustmentSchema` declaration (lines 35-58) with:

```ts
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
    par: z
      .string()
      .trim()
      .refine((v) => v === "" || nonNegative(v), "Must be zero or greater"),
    min: z
      .string()
      .trim()
      .refine((v) => v === "" || nonNegative(v), "Must be zero or greater"),
    hasExistingPar: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.tracksExpiration && !val.expirationDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expirationDate"],
        message: "Expiration date is required for this item",
      });
    }
    // Par is conditionally required: the API needs a target for any par line, so
    // a min alone is incomplete, and blanking a prefilled par would ask us to
    // delete the line — which only the Par Template manager does.
    if (val.par === "" && (val.min !== "" || val.hasExistingPar)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["par"],
        message: "Enter a target quantity",
      });
    }
    if (val.par !== "" && val.min !== "" && Number(val.min) > Number(val.par)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["min"],
        message: "Cannot exceed the target quantity",
      });
    }
  });
```

Also update the doc comment directly above it, appending to the existing prose:

```ts
 * `par`/`min` are the optional par level for this item at this location: both
 * blank means "no par write". `hasExistingPar` is derived from the unit's par
 * template (not user-entered) and makes `par` required, since a prefilled par
 * cannot be blanked away from this form.
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test -- src/features/inventory/__tests__/schemas.test.ts`
Expected: PASS (all cases, old and new).

- [ ] **Step 6: Fix the other test file the new required fields break**

`buildAdjustmentPayload(base)` in `src/features/inventory/__tests__/adjustment-payload.test.ts` passes an object literal against `StockAdjustmentInput`, so it now fails to typecheck. Extend that `base` (lines 15-21) the same way:

```ts
const base = {
  item: "item-1",
  quantity: " 12 ",
  unitOfMeasure: "uom-1",
  tracksExpiration: false,
  expirationDate: null as Date | null,
  par: "",
  min: "",
  hasExistingPar: false,
};
```

`buildAdjustmentPayload` itself needs no change — it reads only the fields it maps and ignores the rest, so its existing assertions still hold.

- [ ] **Step 7: Verify the whole suite and types**

Run: `npm test && npx tsc --noEmit && npm run lint`
Expected: all tests pass, no type errors, no lint errors.

- [ ] **Step 8: Commit**

```bash
git add src/features/inventory/schemas.ts src/features/inventory/__tests__/schemas.test.ts src/features/inventory/__tests__/adjustment-payload.test.ts
git commit -m "feat: validate an optional min/par on the stocking form schema"
```

---

### Task 2: `resolveParWrite` — decide create / update / no-op

A pure helper turning (form values, existing line) into the one par request to make, or none. Keeping it pure is what makes the create-vs-update rule testable without rendering the form.

**Files:**
- Modify: `src/features/inventory/par-template.ts` (append; it already owns `buildParLinePayload` and `diffParLines`)
- Test: `src/features/inventory/__tests__/par-template.test.ts` (append a new describe block)

**Interfaces:**
- Consumes: nothing from Task 1 at runtime (it takes plain strings), so it can be built in parallel.
- Produces:

```ts
export type ParWriteIntent =
  | { kind: "none" }
  | { kind: "create"; payload: CreateParLineRequest }
  | { kind: "update"; lineId: string; payload: UpdateParLineRequest };

export function resolveParWrite(params: {
  item: string;
  unitOfMeasure: string;
  par: string;
  min: string;
  existingLine: Pick<
    ParTemplateLine,
    "id" | "par_quantity" | "min_quantity"
  > | null;
}): ParWriteIntent;
```

Task 3 consumes `resolveParWrite` and switches on `intent.kind`.

**Semantics to encode:**
- No existing line, par blank → `none` (whatever min says; Task 1's schema already blocks min-without-par from reaching here).
- No existing line, par set → `create`, with `min_quantity: null` when min is blank.
- Existing line → `update` with **only the changed fields**, compared numerically so `"10"` vs `"10.00"` is not a change. A blank min against a non-null stored min means "clear it" (`min_quantity: null`). If nothing changed → `none`, so untouched prefilled values fire no request.

Note this deliberately differs from `diffParLines`, which treats a null stored min as `0` because the manager edits through steppers that cannot be blank. Here blank genuinely means null.

- [ ] **Step 1: Write the failing tests**

Append to `src/features/inventory/__tests__/par-template.test.ts`, and add `resolveParWrite` to the existing import at the top of the file:

```ts
describe("resolveParWrite", () => {
  const base = {
    item: "item-1",
    unitOfMeasure: "uom-1",
    par: "",
    min: "",
    existingLine: null,
  };

  const line = {
    id: "line-1",
    par_quantity: "10.00",
    min_quantity: "4.00" as string | null,
  };

  it("writes nothing when there is no par and no existing line", () => {
    expect(resolveParWrite(base)).toEqual({ kind: "none" });
  });

  it("creates a line from a par alone", () => {
    expect(resolveParWrite({ ...base, par: " 10 " })).toEqual({
      kind: "create",
      payload: {
        item: "item-1",
        unit_of_measure: "uom-1",
        par_quantity: "10",
        min_quantity: null,
      },
    });
  });

  it("creates a line with both quantities", () => {
    expect(resolveParWrite({ ...base, par: "10", min: "4" })).toEqual({
      kind: "create",
      payload: {
        item: "item-1",
        unit_of_measure: "uom-1",
        par_quantity: "10",
        min_quantity: "4",
      },
    });
  });

  it("writes nothing when prefilled values are untouched", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "4", existingLine: line }),
    ).toEqual({ kind: "none" });
  });

  it("sends only the changed par", () => {
    expect(
      resolveParWrite({ ...base, par: "12", min: "4", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { par_quantity: "12" },
    });
  });

  it("sends only the changed min", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "6", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: "6" },
    });
  });

  it("clears the min when the field is blanked", () => {
    expect(
      resolveParWrite({ ...base, par: "10", min: "", existingLine: line }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: null },
    });
  });

  it("does not clear a min that was already null", () => {
    expect(
      resolveParWrite({
        ...base,
        par: "10",
        min: "",
        existingLine: { ...line, min_quantity: null },
      }),
    ).toEqual({ kind: "none" });
  });

  it("sets a min on a line that had none", () => {
    expect(
      resolveParWrite({
        ...base,
        par: "10",
        min: "4",
        existingLine: { ...line, min_quantity: null },
      }),
    ).toEqual({
      kind: "update",
      lineId: "line-1",
      payload: { min_quantity: "4" },
    });
  });

  it("treats a blank par on an existing line as no par change", () => {
    // The schema blocks this before submit; the helper stays defensive rather
    // than inventing a par or deleting the line.
    expect(
      resolveParWrite({ ...base, par: "", min: "4", existingLine: line }),
    ).toEqual({ kind: "none" });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/features/inventory/__tests__/par-template.test.ts`
Expected: FAIL — `resolveParWrite is not a function` (and a TS error on the import).

- [ ] **Step 3: Implement `resolveParWrite`**

Append to `src/features/inventory/par-template.ts`:

```ts
/**
 * The one par write a stocking submit should make, if any. Blank par means "no
 * par intent" (the schema already rejects a min without a par). With an existing
 * line the comparison is numeric — "10" vs "10.00" is not a change — and only
 * changed fields are sent, so prefilled values the user never touched produce
 * `none` rather than a pointless PATCH.
 *
 * Unlike `diffParLines`, a blank min here means null (clear the threshold), not
 * zero: the manager's steppers can't be blank, but this form's field can.
 */
export type ParWriteIntent =
  | { kind: "none" }
  | { kind: "create"; payload: CreateParLineRequest }
  | { kind: "update"; lineId: string; payload: UpdateParLineRequest };

export function resolveParWrite(params: {
  item: string;
  unitOfMeasure: string;
  par: string;
  min: string;
  existingLine: Pick<
    ParTemplateLine,
    "id" | "par_quantity" | "min_quantity"
  > | null;
}): ParWriteIntent {
  const { item, unitOfMeasure, existingLine } = params;
  const par = params.par.trim();
  const min = params.min.trim();

  if (!existingLine) {
    if (par === "") return { kind: "none" };
    return {
      kind: "create",
      payload: {
        item,
        unit_of_measure: unitOfMeasure,
        par_quantity: par,
        min_quantity: min === "" ? null : min,
      },
    };
  }

  const payload: UpdateParLineRequest = {};
  if (par !== "" && Number(par) !== Number(existingLine.par_quantity)) {
    payload.par_quantity = par;
  }
  if (min === "") {
    if (existingLine.min_quantity !== null) payload.min_quantity = null;
  } else if (
    existingLine.min_quantity === null ||
    Number(min) !== Number(existingLine.min_quantity)
  ) {
    payload.min_quantity = min;
  }

  if (Object.keys(payload).length === 0) return { kind: "none" };
  return { kind: "update", lineId: existingLine.id, payload };
}
```

The file's existing type import already covers `CreateParLineRequest`, `ParTemplateLine`, and `UpdateParLineRequest` — verify that import block at the top of `par-template.ts` and add any that are missing.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/features/inventory/__tests__/par-template.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Verify types and lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add src/features/inventory/par-template.ts src/features/inventory/__tests__/par-template.test.ts
git commit -m "feat: resolve the par write for a stocking submit"
```

---

### Task 3: Par fields, prefill, and sequenced submit in `AddItemForm`

**Files:**
- Modify: `src/features/inventory/components/AddItemForm.tsx` (whole file — imports, `EMPTY`, hooks, `applyItem`, `submit`, JSX)

**Interfaces:**
- Consumes: `StockAdjustmentInput`'s new `par` / `min` / `hasExistingPar` (Task 1); `resolveParWrite` + `ParWriteIntent` (Task 2); existing `useUnitParTemplateQuery`, `useCreateParLineMutation`, `useUpdateParLineMutation`, `formatQuantity`.
- Produces: `AddedItemSummary` gains `par: string | null` and `min: string | null`. Task 4 renders them.

**Why the prefill lookup works:** `useUnitParTemplateQuery` fires on mount (both `orgId` and `unitId` are known immediately) and returns the whole template in one unpaginated response, so it is almost always resolved before an item is picked. The lookup mirrors `ItemParSection.tsx:35` exactly, including the `scope_unit === unitId` filter — the endpoint returns the top-level root's template, which holds lines for every scope in the subtree. If the query is still pending, the par inputs are disabled so we never guess create-vs-update. If it errored, `existingLine` stays null and a duplicate create surfaces through the warning path in Step 5.

- [ ] **Step 1: Add the imports and the summary fields**

In `src/features/inventory/components/AddItemForm.tsx`, add to the existing relative imports:

```ts
import {
  useCreateParLineMutation,
  useCreateStockAdjustmentMutation,
  useUpdateParLineMutation,
} from "../mutations";
import { formatQuantity, resolveParWrite } from "../par-template";
import {
  useUnitParTemplateQuery,
  useUnitsOfMeasureQuery,
} from "../queries";
import type { Item, ParTemplateLine } from "../types";
```

(Merge these into the file's existing `../mutations`, `../queries`, and `../types` import statements rather than duplicating them.)

Extend the summary interface:

```ts
export interface AddedItemSummary {
  key: string;
  itemName: string;
  quantity: string;
  unitAbbreviation: string;
  expirationDate: string | null;
  /** The par written by this add, or null when no par write happened. */
  par: string | null;
  /** The min written alongside that par, or null when unset. */
  min: string | null;
}
```

- [ ] **Step 2: Extend `EMPTY` and add the new hooks/state**

Replace `EMPTY`:

```ts
const EMPTY: StockAdjustmentInput = {
  item: "",
  quantity: "",
  unitOfMeasure: "",
  tracksExpiration: false,
  expirationDate: null,
  par: "",
  min: "",
  hasExistingPar: false,
};
```

Inside the component, after the existing `addMutation` line:

```ts
// The unit's par template, read so selecting an item can prefill a par level it
// already has here (one unpaginated fetch, cached and invalidated by the par
// mutations below).
const templateQuery = useUnitParTemplateQuery(orgId, unitId);
const [existingLine, setExistingLine] = useState<ParTemplateLine | null>(null);
// A par write that failed *after* the stock add succeeded — surfaced inline
// rather than thrown away, since the stock really was added.
const [parWarning, setParWarning] = useState<string | null>(null);
const createParLine = useCreateParLineMutation(orgId, unitId);
const updateParLine = useUpdateParLineMutation(
  orgId,
  unitId,
  templateQuery.data?.id,
);
```

- [ ] **Step 3: Prefill from the existing line in `applyItem`**

Append to the body of `applyItem`, after the default-unit block:

```ts
// An item can already have a par level here (set in a previous session or from
// Item Details). Prefill it so the fields show the current target instead of
// inviting a duplicate, and so submit PATCHes rather than POSTs.
const line =
  templateQuery.data?.lines.find(
    (l) => l.item === item.id && l.scope_unit === unitId,
  ) ?? null;
setExistingLine(line);
setValue("hasExistingPar", line !== null, { shouldValidate: true });
setValue("par", line ? formatQuantity(line.par_quantity) : "", {
  shouldValidate: true,
});
setValue(
  "min",
  line && line.min_quantity !== null ? formatQuantity(line.min_quantity) : "",
  { shouldValidate: true },
);
```

- [ ] **Step 4: Add the par fields to the JSX**

Insert between the `tracksExpiration` block and the `addMutation.isError` block:

```tsx
<View className="gap-2">
  <View className="flex-row items-baseline justify-between">
    <Text variant="overline" tone="muted">
      Par level (optional)
    </Text>
    <Text variant="caption" tone="muted">
      Uses the unit above
    </Text>
  </View>
  <View className="flex-row gap-3">
    <View className="flex-1">
      <Controller
        control={control}
        name="par"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Target (par)"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={formState.errors.par?.message}
            placeholder="Optional"
            keyboardType="decimal-pad"
            returnKeyType="next"
            editable={!templateQuery.isPending}
          />
        )}
      />
    </View>
    <View className="flex-1">
      <Controller
        control={control}
        name="min"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Restock at (min)"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={formState.errors.min?.message}
            placeholder="Optional"
            keyboardType="decimal-pad"
            returnKeyType="done"
            editable={!templateQuery.isPending}
          />
        )}
      />
    </View>
  </View>
</View>
```

- [ ] **Step 5: Sequence the submit**

Replace the whole `submit` declaration with:

```tsx
// Stock first — it's what this screen is for — then the par write, so a par
// failure can never cost the user a stock add they already made.
const submit = handleSubmit(async (values) => {
  setParWarning(null);
  try {
    await addMutation.mutateAsync(buildAdjustmentPayload(values));
  } catch {
    return; // addMutation.isError renders the message below.
  }

  const intent = resolveParWrite({
    item: values.item,
    unitOfMeasure: values.unitOfMeasure,
    par: values.par,
    min: values.min,
    existingLine,
  });

  let parWritten = false;
  try {
    if (intent.kind === "create") {
      await createParLine.mutateAsync(intent.payload);
      parWritten = true;
    } else if (intent.kind === "update") {
      await updateParLine.mutateAsync({
        lineId: intent.lineId,
        payload: intent.payload,
      });
      parWritten = true;
    }
  } catch (error) {
    setParWarning(getErrorMessage(error));
  }

  const min = values.min.trim();
  onAdded({
    key: `${values.item}-${Date.now()}`,
    itemName: selectedItem?.name ?? "Item",
    quantity: values.quantity.trim(),
    unitAbbreviation: uomLabel(values.unitOfMeasure),
    expirationDate:
      values.tracksExpiration && values.expirationDate
        ? toIsoDateString(values.expirationDate)
        : null,
    par: parWritten ? values.par.trim() : null,
    min: parWritten && min !== "" ? min : null,
  });
  // Reset even when the par write failed: the stock add landed, and a populated
  // form invites a second one.
  reset(EMPTY);
  setSelectedItem(null);
  setExistingLine(null);
  toast.show({ variant: "success", message: "Added!", size: "micro" });
});
```

- [ ] **Step 6: Render the par warning and widen the button's loading state**

Directly below the existing `addMutation.isError` block:

```tsx
{parWarning ? (
  <Text variant="bodySmall" tone="warning">
    Added, but the par level couldn&apos;t be saved. {parWarning}
  </Text>
) : null}
```

And update the button so it stays busy through the par write:

```tsx
<Button
  label="Add to location"
  onPress={submit}
  loading={
    addMutation.isPending ||
    createParLine.isPending ||
    updateParLine.isPending
  }
  disabled={!formState.isValid || !orgId}
/>
```

- [ ] **Step 7: Verify**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: clean, all tests pass.

- [ ] **Step 8: Commit**

```bash
git add src/features/inventory/components/AddItemForm.tsx
git commit -m "feat: set an item's min and par while stocking a location"
```

---

### Task 4: Screen header trim and par in the session list

**Files:**
- Modify: `src/features/inventory/screens/AddItemsScreen.tsx` (the heading block at lines 70-77; the summary row detail at lines 101-106)

**Interfaces:**
- Consumes: `AddedItemSummary.par` / `.min` from Task 3.
- Produces: nothing downstream.

- [ ] **Step 1: Replace the heading block with a single muted line**

The nav header already titles this screen (`(tab1)/_layout.tsx:70` sets `title: "Add items"`), so the `h3` is redundant — but the nav title never names the location, so that line stays. Replace lines 70-77:

```tsx
<View className="gap-1">
  <Text variant="h3">Add items</Text>
  {name ? (
    <Text tone="muted">Stocking {name}</Text>
  ) : (
    <Text tone="muted">Add items to this location.</Text>
  )}
</View>
```

with:

```tsx
{/* No "Add items" heading — the nav header already carries that title. The
    location name is not in the nav title, so it stays as one muted line. */}
<Text tone="muted">
  {name ? `Stocking ${name}` : "Add items to this location."}
</Text>
```

- [ ] **Step 2: Show the written par in the session list**

Replace the summary detail `Text` (lines 101-106):

```tsx
<Text variant="bodySmall" tone="muted">
  {entry.quantity} {entry.unitAbbreviation}
  {entry.expirationDate ? ` · exp ${entry.expirationDate}` : ""}
  {entry.par
    ? ` · par ${entry.par}${entry.min ? ` / min ${entry.min}` : ""}`
    : ""}
</Text>
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: clean, all tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/features/inventory/screens/AddItemsScreen.tsx
git commit -m "feat: trim the Add items heading and show saved par levels"
```

---

## Manual verification

Automated coverage here is unit-level (schema + helper); the wiring needs eyes on a real screen. From a location's detail screen, tap Add items and check:

1. **No par** — pick an item, quantity, Add. Item appears in "Added this session" with no par text. The location's Par Template is unchanged.
2. **New par** — pick an item with no par here, enter quantity + par 10 + min 4, Add. Session row reads `… · par 10 / min 4`; the location's Par Template now lists that item at 10/4.
3. **Prefill** — pick that same item again. Par and min show `10` and `4` without typing.
4. **No-op** — leave them untouched and Add. The stock add succeeds; the session row shows no par text (nothing was written).
5. **Update** — pick it again, change par to 12, Add. Par Template shows 12; min stays 4.
6. **Clear the min** — pick it again, blank the min, Add. Par Template shows the min as "Not set".
7. **Validation** — enter a min with a blank par → "Enter a target quantity" under par. Enter min 6 with par 5 → "Cannot exceed the target quantity" under min. Both block the Add button.
8. **Vertical space** — the "Add items" heading is gone, one muted `Stocking <name>` line remains, and the Add to location button is reachable with the keyboard open.
9. **Web** — run `npm run web` and repeat steps 2, 3, and 7 in the browser.
