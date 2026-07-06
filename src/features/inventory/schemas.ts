import { z } from "zod";

/**
 * Create-location form. `unitType` holds a `UnitType` UUID and is required (the
 * product categorizes every location); `name` is required; `description` is
 * optional and stripped when empty before the request.
 */
export const createLocationSchema = z.object({
  unitType: z.string().min(1, "Select a unit type"),
  name: z.string().trim().min(1, "Location name is required").max(255),
  description: z.string().trim().max(1000).optional(),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;

/**
 * Create-unit-type form. `name` is required and capped at the model's 100-char
 * limit; uniqueness within the org is enforced by the API. `description` is
 * optional and stripped when empty before the request.
 */
export const createUnitTypeSchema = z.object({
  name: z.string().trim().min(1, "Unit type name is required").max(100),
  description: z.string().trim().max(1000).optional(),
});

export type CreateUnitTypeInput = z.infer<typeof createUnitTypeSchema>;
