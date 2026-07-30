import type {
  CreateParLineRequest,
  ParTemplateLine,
  UpdateParLineRequest,
} from "./types";
import type { ParLineInput } from "./schemas";

/**
 * Render a DRF decimal string (e.g. "10.00", "2.50") as a clean number for
 * display and stepper editing — no trailing zeros. Null/empty becomes "0".
 */
export function formatQuantity(value: string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  // `String(Number(...))` drops trailing zeros ("10.00" → "10", "2.50" → "2.5").
  return String(n);
}

/**
 * Step a quantity string by `delta` (±1 from the stepper) and clamp to bounds.
 * Always floors at zero; `bounds.min`/`bounds.max` narrow that further (used to
 * keep MIN ≤ PAR and PAR ≥ MIN). Non-finite bounds are ignored.
 */
export function stepQuantity(
  value: string,
  delta: number,
  bounds?: { min?: number; max?: number },
): string {
  const n = Number(value);
  const base = Number.isFinite(n) ? n : 0;
  const lower = Math.max(0, Number.isFinite(bounds?.min) ? bounds!.min! : 0);
  const upper = Number.isFinite(bounds?.max) ? bounds!.max! : Infinity;
  return String(Math.min(upper, Math.max(lower, base + delta)));
}

/**
 * Map the add-line form values to the API request. Quantities are trimmed; a
 * blank min becomes `null` (no restock threshold). `scope_unit` is NOT sent —
 * the unit-scoped endpoint derives it from the URL (and auto-creates the
 * top-level root's template as needed).
 */
export function buildParLinePayload(
  values: ParLineInput,
): CreateParLineRequest {
  const min = values.min.trim();
  return {
    item: values.item,
    unit_of_measure: values.unitOfMeasure,
    par_quantity: values.par.trim(),
    min_quantity: min === "" ? null : min,
  };
}

/** The per-line working copy the manager edits: par + min as display strings. */
export type ParLineEdit = { par: string; min: string };

/**
 * Compare the edited working copy against the server lines and produce one PATCH
 * payload per changed line (only the fields that actually changed). Comparison
 * is numeric, so "10" vs "10.00" is not a change. Lines without a working edit
 * are left untouched. This is what the batched header Save iterates over.
 */
export function diffParLines(
  lines: Pick<ParTemplateLine, "id" | "par_quantity" | "min_quantity">[],
  edits: Record<string, ParLineEdit>,
): { lineId: string; payload: UpdateParLineRequest }[] {
  const changes: { lineId: string; payload: UpdateParLineRequest }[] = [];
  for (const line of lines) {
    const edit = edits[line.id];
    if (!edit) continue;
    const payload: UpdateParLineRequest = {};
    if (Number(edit.par) !== Number(line.par_quantity)) {
      payload.par_quantity = edit.par;
    }
    if (Number(edit.min) !== Number(line.min_quantity ?? 0)) {
      payload.min_quantity = edit.min;
    }
    if (Object.keys(payload).length > 0) {
      changes.push({ lineId: line.id, payload });
    }
  }
  return changes;
}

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
      // buildParLinePayload trims internally, so pass the raw (untrimmed)
      // values rather than the already-trimmed `par`/`min` above.
      payload: buildParLinePayload({
        item,
        unitOfMeasure,
        par: params.par,
        min: params.min,
      }),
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
