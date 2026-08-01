import { z } from "zod";

/**
 * Create-organization form. `name` is required (the API rejects blank names);
 * `description` is optional and stripped when empty before the request.
 */
export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(255),
  description: z.string().trim().max(1000).optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

/**
 * Create/rename a title. `name` is required and capped at the model's 100-char
 * limit; per-org uniqueness (case-insensitive) is the API's to enforce, and its
 * 400 is mapped back onto this field by the sheets.
 */
export const titleSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
});

export type TitleInput = z.infer<typeof titleSchema>;
