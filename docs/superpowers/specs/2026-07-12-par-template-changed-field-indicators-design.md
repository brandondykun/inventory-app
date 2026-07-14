# Par Template — changed-field indicators

**Date:** 2026-07-12
**Screen:** `src/features/inventory/components/ParTemplateManager.tsx`

## Problem

On the Par Template screen a user can edit the MIN and PAR quantities for many
lines before saving. Once they've touched several, there's no way to see which
fields they actually changed, and the `Save & close` pill gives no sense of how
much is pending. Users lose track of their own edits.

## Goal

1. Visually highlight each **field** (a MIN or PAR stepper) whose value differs
   from the server.
2. Show a count of individual changed fields on the save pill.

## Definitions

- A **line** is one par-template row (one catalog item), rendered by `ParLineRow`.
- A **field** is a single editable value on a line — its **MIN** stepper or its
  **PAR** stepper (`QuantityStepper`). A line therefore has two fields.
- A field is **changed** when its edited value differs numerically from the
  server value — exactly the comparison `diffParLines` already performs
  (`Number(edit.par) !== Number(line.par_quantity)`, likewise for min).

## Design

### Single source of truth

The existing `diffParLines(lines, edits)` already yields one PATCH payload per
changed line, containing only the changed fields (`par_quantity` and/or
`min_quantity`). Both the highlight and the count derive from this same result,
so what's highlighted always matches what will be saved.

In `ParTemplateManager`, from the memoized `changes`:

- Build a lookup `changedByLine: Record<lineId, { par: boolean; min: boolean }>`
  from each change's `payload` keys.
- Compute `changedFieldCount = sum of Object.keys(payload).length` across all
  changes (MIN and PAR counted separately).

### Highlight (per field)

`QuantityStepper` gains an optional prop `changed?: boolean` (default `false`).
When `true`, its container swaps the resting
`border-border-strong bg-background` for an **edited** treatment:
`border-primary bg-primary-soft` (using the existing `primary` / `primarySoft`
tokens — theme-aware in light and dark). The value/label tones (MIN amber, PAR
blue) are unchanged; the border + soft fill is a distinct "pending change" layer
on top.

`ParLineRow` gains an optional prop `changed?: { par: boolean; min: boolean }`
and forwards `changed.min` / `changed.par` to the respective steppers. Defaults
to no-change when omitted.

`ParTemplateManager` passes `changed={changedByLine[line.id]}` to each row.

### Count (on the save pill)

`FloatingCloseButton` gains an optional prop `count?: number`. When `count` is
truthy (> 0) and not loading, a small badge is rendered to the right of the
label inside the pill (e.g. `Save & close  ③`). Styled with the existing
on-primary foreground colors so it reads on the primary fill. When `count` is 0
or undefined, nothing extra renders (the "Close" state is unaffected).

`ParTemplateManager` passes `count={changedFieldCount}`.

## Out of scope

- No change to save/PATCH behavior — this is display only.
- No per-field revert/undo control.
- No animation of the highlight (a plain state swap is sufficient).

## Files touched

- `src/features/inventory/components/QuantityStepper.tsx` — `changed` prop + class swap.
- `src/features/inventory/components/ParLineRow.tsx` — `changed` prop, forward to steppers.
- `src/features/inventory/components/ParTemplateManager.tsx` — derive map + count, pass down.
- `src/components/ui/FloatingCloseButton.tsx` — `count` prop + badge.
