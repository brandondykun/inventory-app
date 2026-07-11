import type { CreateItemInput, StockAdjustmentInput } from "./schemas";
import type {
  CreateItemRequest,
  CreateStockAdjustmentRequest,
  StockLot,
} from "./types";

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
