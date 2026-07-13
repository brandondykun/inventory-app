import { useMutation } from "@tanstack/react-query";

import { useAuth } from "@/features/auth";

import type { EditProfileInput } from "./schemas";

/**
 * Wraps the `updateProfile` session action so screens get a consistent React
 * Query lifecycle (`isPending`, `error`, `mutateAsync`). The auth context still
 * owns the cached `user` that this update refreshes.
 */
export function useUpdateProfileMutation() {
  const { updateProfile } = useAuth();
  return useMutation({
    mutationFn: (input: EditProfileInput) => updateProfile(input),
  });
}
