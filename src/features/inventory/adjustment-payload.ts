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
