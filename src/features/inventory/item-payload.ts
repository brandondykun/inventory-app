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
