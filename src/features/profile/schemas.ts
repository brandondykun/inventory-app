import { z } from "zod";

/** Edit-profile form. Name rules mirror `registerSchema`. */
export const editProfileSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(150),
  last_name: z.string().trim().min(1, "Last name is required").max(150),
});

export type EditProfileInput = z.infer<typeof editProfileSchema>;
