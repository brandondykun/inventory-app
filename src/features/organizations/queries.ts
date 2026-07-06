import { useQuery } from "@tanstack/react-query";

import { fetchOrganizations } from "./api";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const organizationKeys = {
  all: ["organizations"] as const,
  list: () => [...organizationKeys.all, "list"] as const,
};

/**
 * The current user's organizations. Used by the root gate to decide whether to
 * show onboarding, so it accepts `enabled` to stay idle while signed out.
 */
export function useOrganizationsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: organizationKeys.list(),
    queryFn: fetchOrganizations,
    enabled: options?.enabled ?? true,
  });
}
