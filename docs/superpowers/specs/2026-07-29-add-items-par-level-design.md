# Add Items: optional min/par level

Date: 2026-07-29
Status: approved (design)

## Problem

`AddItemsScreen` stocks a location one item at a time. Setting an item's par
level is a separate trip: Location Detail → Item Details → the Par level card,
or the Par Template manager. When someone is stocking a location for the first
time they usually know the target level right then, so making them come back
later is busywork.

We want the stocking form to carry an optional min/par, and we want the screen
to keep its vertical budget while doing it.

## Cardinality: why this is not "add a second par line"

The two writes this form makes have different semantics, and the design turns on
that difference.

- **A stock adjustment is append-only.** `POST .../stock-adjustments/` with
  `adjustment_type: "add"` credits a lot. Adding the same item twice is normal:
  two cases expiring 6/1 then three expiring 8/1 are two `StockLot`s tracked
  FEFO; the same item and date merges into one lot's quantity. This is exactly
  why the screen stays on the form with an "added this session" list.
- **A par line is one per `(item, scope_unit)`.** An item has exactly one target
  level at a location. A second one is meaningless and the API rejects it.

So the par control on this screen is not "create a par line" — it is **"this
item's par level at this location"**: read the current value, write the new one.
Two ordinary paths prove it, neither involving user error:

1. Across sessions — the item already has a par from a previous setup and today
   someone just restocks it.
2. Within one session — add 2 cases exp 6/1 with par 10, then 3 more exp 8/1.

An empty, create-only par input would duplicate-POST in both.

`ParEditSheet` already implements this create-or-update pattern (seed from the
existing line, diff, PATCH vs POST). This design mirrors its semantics rather
than inventing new ones.

## Design

### 1. Header trim

Remove the `h3` "Add items" block from `AddItemsScreen` — the nav header already
titles the screen (`(tab1)/_layout.tsx:70` sets the static `title: "Add items"`).

Keep the location context as a single muted line, `Stocking {name}`, because the
nav title never names the location. Net saving ≈30px.

When `name` is absent the line stays as today's fallback copy.

### 2. The par fields

In `AddItemForm`, between the expiration field and the `Add to location` button:

- Section label `Par level (optional)` (overline, muted), plus a muted hint that
  it uses the unit selected above. The par line reuses the form's
  `unitOfMeasure` — no second unit picker.
- One row, two inputs, labels matching `AddParLineForm` verbatim: **Target
  (par)** and **Restock at (min)**. `decimal-pad`, placeholder `Optional`.
- Always visible, not behind a disclosure — a collapsed section cannot show a
  prefilled existing par.

**Prefill.** The screen knows `orgId`/`unitId` on mount, so
`useUnitParTemplateQuery` resolves well before an item is picked. The endpoint
returns the whole template in one unpaginated response
(`ParTemplateDetail.lines: ParTemplateLine[]`, `types.ts:311`), so no pagination
concerns. In `applyItem`, resolve the item's existing line with the same lookup
`ItemParSection.tsx:35` uses:

```ts
lines.find((l) => l.item === item.id && l.scope_unit === unitId)
```

Found → seed both fields from it and retain the line id plus the template id
(needed to PATCH). Not found → leave both blank. While the template query is
pending the two inputs are disabled, so we never guess wrong about
create-vs-update.

Note the endpoint returns the top-level root's template, containing lines for
every scope in the subtree — hence the `scope_unit === unitId` half of the
filter.

### 3. Validation

Extends `stockAdjustmentSchema`; par rules and messages are lifted from
`parLineSchema` so the two forms agree.

| Case | Result |
| --- | --- |
| Both blank, no existing line | Valid. No par write at all. |
| `min` filled, `par` blank | Error on par: "Enter a target quantity" |
| Existing line, `par` blanked | Error on par: "Enter a target quantity" |
| `min` > `par` | Error on min: "Cannot exceed the target quantity" |
| `par` or `min` not a number ≥ 0 | "Must be zero or greater" |
| `min` blank | `min_quantity: null` — clears the threshold |

Blanking an existing par is an error, not a delete: removing a par line stays in
the Par Template manager. This makes par conditionally required (whenever there
is par intent — a filled min or an existing line), which is deliberate.

### 4. Submit sequencing

Stock first, since stocking is the screen's job and the par is the add-on.

1. `POST` the stock adjustment. On failure, today's inline error renders and no
   par write is attempted.
2. Then, if there is par intent: `PATCH` the existing line, or `POST` a new one.
   The PATCH payload comes from `diffParLines`, so prefilled values the user
   never touched produce **no request**.
3. Both succeed → success toast, reset the form, append to the session list.
4. Stock succeeded, par failed → still reset and append the entry, because the
   stock genuinely was added and leaving the form populated invites a
   double-add. Show a persistent inline warning: "Added, but the par level
   couldn't be saved."

### 5. Session summary

Extend `AddedItemSummary` with optional `par`/`min`, appended to the existing
detail line as `· par 10 / min 4`. Shown only when a par write actually
happened, so it reads as confirmation the value landed.

## Testing

Pure logic only, alongside `__tests__/par-template.test.ts`:

- The extended schema: both-blank is valid, min-without-par errors on par,
  blanked-par-with-existing-line errors on par, `min > par` errors on min,
  negative and non-numeric values error.
- A helper deciding `create` / `update` / `no-op` from (form values, existing
  line), including the no-op when prefilled values are untouched and the
  `min_quantity: null` case when min is cleared.

## Out of scope

- Deleting a par line from this screen (stays in the Par Template manager).
- Any change to the stocking or par-line API contracts — this composes the two
  existing endpoints.
- Editing the par's unit of measure independently of the stocking unit.
