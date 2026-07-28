import type { UnitFormInput } from "./schemas";
import type { UpdateInventoryUnitRequest } from "./types";

/**
 * Turn validated unit-form values into a PATCH body for an inventory unit. All
 * three fields are always present — an edit that drops a blank `description`
 * (the way the create payload does) would silently keep text the user just
 * deleted. Trimming is belt-and-braces: the schema already trims on parse.
 */
export function buildUpdateUnitPayload(
  input: UnitFormInput,
): UpdateInventoryUnitRequest {
  return {
    name: input.name.trim(),
    unit_type: input.unitType,
    description: input.description?.trim() ?? "",
  };
}
