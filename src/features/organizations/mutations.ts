import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createOrganization } from "./api";
import { organizationKeys } from "./queries";
import type { CreateOrganizationRequest } from "./types";

/**
 * Create an organization. On success, invalidate the org list so the root
 * gate refetches, sees a non-empty list, and routes into the app — no manual
 * navigation.
 */
export function useCreateOrganizationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrganizationRequest) =>
      createOrganization(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
  });
}
