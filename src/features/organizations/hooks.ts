import {
  canAddResource as canAdd,
  isAtLimit as atLimit,
  remaining as remainingFor,
  subscriptionActive as isActive,
} from "./entitlements";
import { useOrganizationsQuery, useSubscriptionQuery } from "./queries";
import type { CountedResource, Organization } from "./types";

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
  error: unknown;
  refetch: () => void;
} {
  const query = useOrganizationsQuery();
  const organization = query.data?.results[0];
  return {
    organization,
    orgId: organization?.id,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * App-wide entitlement checks for the active org. Binds the loaded subscription
 * into ready-to-call helpers so screens never re-implement the limit formula or
 * thread the subscription object around: `canAddResource("items")`.
 *
 * Permissive while loading: when the subscription hasn't resolved, checks allow
 * the action. Usage can be seconds-stale and the network slow; the API enforces
 * the real cap with a 400, so a permissive default avoids a false upgrade prompt
 * on a not-yet-loaded fetch. Callers wanting a stricter UX can read `isPending`.
 */
export function useEntitlements() {
  const { orgId } = useActiveOrganization();
  const query = useSubscriptionQuery(orgId);
  const sub = query.data;
  return {
    subscription: sub,
    isPending: query.isPending,
    isError: query.isError,
    canAddResource: (r: CountedResource) => (sub ? canAdd(sub, r) : true),
    isAtLimit: (r: CountedResource) => (sub ? atLimit(sub, r) : false),
    remaining: (r: CountedResource) => (sub ? remainingFor(sub, r) : null),
    subscriptionActive: () => (sub ? isActive(sub) : true),
  };
}
