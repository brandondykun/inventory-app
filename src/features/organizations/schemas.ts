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
