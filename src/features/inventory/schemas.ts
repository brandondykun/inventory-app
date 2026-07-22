import { z } from "zod";

/**
 * Create-location form. `unitType` holds a `UnitType` UUID and is required (the
 * product categorizes every location); `name` is required; `description` is
 * optional and stripped when empty before the request.
 */
export const createLocationSchema = z.object({
  unitType: z.string().min(1, "Make a selection"),
  name: z.string().trim().min(1, "Name is required").max(255),
  description: z.string().trim().max(1000).optional(),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;

/**
 * Create-unit-type form. `name` is required and capped at the model's 100-char
 * limit; uniqueness within the org is enforced by the API. `description` is
 * optional and stripped when empty before the request.
 */
export const createUnitTypeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(1000).optional(),
});

export type CreateUnitTypeInput = z.infer<typeof createUnitTypeSchema>;

/**
 * Stock-adjustment (stocking) form. `quantity` is a decimal string parsed to a
 * positive number; `unitOfMeasure` is always required in the form (it is
 * pre-filled from the item's default when the item has one). `tracksExpiration`
 * is derived from the selected item, not user-entered; when true an
 * `expirationDate` is required — mirroring the API's server-side rule.
 */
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
  })
  .superRefine((val, ctx) => {
    if (val.tracksExpiration && !val.expirationDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expirationDate"],
        message: "Expiration date is required for this item",
      });
    }
  });

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

/**
 * Inline create-item form (used while stocking). Minimal by design: name,
 * an optional default unit of measure (a `UnitOfMeasure` UUID, or "" for none),
 * and whether the item tracks expiration. SKU/description/serial/parent are
 * deferred to a future full item editor.
 */
export const createItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(255),
  defaultUom: z.string(), // UUID or ""
  tracksExpiration: z.boolean(),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;

/**
 * Inline create-unit-of-measure form. `name` is required (model caps it at 50);
 * `abbreviation` is optional (model caps it at 10).
 */
export const createUomSchema = z.object({
  name: z.string().trim().min(1, "Unit name is required").max(50),
  abbreviation: z.string().trim().max(10).optional(),
});

export type CreateUomInput = z.infer<typeof createUomSchema>;

/**
 * Add-a-par-line form. `par` (target quantity) is required and must be zero or
 * greater; `min` (restock threshold) is optional — blank means "no threshold" —
 * and, when set, must be zero or greater and not exceed `par` (mirroring the
 * API's `min ≤ par` rule). Quantities are decimal strings.
 */
const nonNegative = (v: string) => Number.isFinite(Number(v)) && Number(v) >= 0;

export const parLineSchema = z
  .object({
    item: z.string().min(1, "Select an item"),
    unitOfMeasure: z.string().min(1, "Select a unit"),
    par: z
      .string()
      .trim()
      .min(1, "Enter a target quantity")
      .refine(nonNegative, "Must be zero or greater"),
    min: z
      .string()
      .trim()
      .refine((v) => v === "" || nonNegative(v), "Must be zero or greater"),
  })
  .superRefine((val, ctx) => {
    if (val.min !== "" && Number(val.min) > Number(val.par)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["min"],
        message: "Cannot exceed the target quantity",
      });
    }
  });

export type ParLineInput = z.infer<typeof parLineSchema>;

/**
 * Edit-item form (the Catalog's full item editor). Exposes the "core + expiry
 * warning" field set: name (required), sku/description (optional, "" allowed and
 * meaningful — it clears the field server-side), a default unit of measure (a
 * `UnitOfMeasure` UUID, or "" for none), tracks-expiration, and — surfaced only
 * when expiration is tracked — a warning-days lead time. `expirationWarningDays`
 * is a string: "" means "use the org default" (sent as null); otherwise it must
 * be a non-negative whole number.
 */
export const editItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(255),
  sku: z.string().trim().max(100),
  description: z.string().trim().max(1000),
  defaultUom: z.string(), // UUID or ""
  tracksExpiration: z.boolean(),
  expirationWarningDays: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^\d+$/.test(v),
      "Enter a whole number of days (0 or more)",
    ),
});

export type EditItemInput = z.infer<typeof editItemSchema>;
