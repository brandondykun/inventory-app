import { useOrganizationsQuery } from "./queries";
import type { Organization } from "./types";

/**
 * The user's active organization. Multi-org selection isn't built yet, so the
 * first org the user belongs to (currently the only one, created during
 * onboarding) is treated as active. When org switching lands, this hook is the
 * single place to swap for a selected-org store.
 */
export function useActiveOrganization(): {
  organization: Organization | undefined;
  orgId: string | undefined;
  isPending: boolean;
  isError: boolean;
} {
  const query = useOrganizationsQuery();
  const organization = query.data?.results[0];
  return {
    organization,
    orgId: organization?.id,
    isPending: query.isPending,
    isError: query.isError,
  };
}
