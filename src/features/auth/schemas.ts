import { z } from "zod";

/** Email + password login form. */
export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Registration form. `confirmPassword` is validated client-side only and
 * stripped before the request. Names are optional on the backend but required
 * here for a friendlier sign-up — relax the `.min(1)` if you don't want that.
 */
export const registerSchema = z
  .object({
    first_name: z.string().trim().min(1, "First name is required").max(150),
    last_name: z.string().trim().min(1, "Last name is required").max(150),
    email: z.email("Enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
