import { useEffect } from "react";

import {
  useSelectedOrganizationHydrated,
  useSelectedOrganizationStore,
} from "@/stores/selected-organization-store";

import { resolveActiveOrganization } from "./active-organization";
import {
  canAddResource as canAdd,
  isAtLimit as atLimit,
  remaining as remainingFor,
  subscriptionActive as isActive,
} from "./entitlements";
import {
  canEditOrganizationSettings,
  canManageMembers,
  canManageTitles,
  canTransferOwnership,
} from "./permissions";
import { useOrganizationsQuery, useSubscriptionQuery } from "./queries";
import type { CountedResource, Organization, OrgRole } from "./types";

/**
 * The user's active organization: their persisted selection when it's still
 * valid, otherwise the first org they belong to.
 *
 * The resolved id is written back to the store, which is what makes the
 * fallback stable — left as a pure computation it could re-point at a different
 * org on every refetch, since the list has no guaranteed ordering. Writing it
 * back also means being removed from the active org settles onto a new one
 * exactly once.
 *
 * `isPending` covers rehydration as well as the fetch, so consumers never key
 * org-scoped queries off a provisional org id (see
 * `useSelectedOrganizationHydrated`).
 *
 * No UI for *switching* orgs exists yet — when it lands it only needs to call
 * `setSelectedOrgId`; everything downstream already re-keys off this hook.
 */
export function useActiveOrganization(): {
  organization: Organization | undefined;
  orgId: string | undefined;
  role: OrgRole | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
} {
  const query = useOrganizationsQuery();
  const selectedOrgId = useSelectedOrganizationStore((s) => s.selectedOrgId);
  const setSelectedOrgId = useSelectedOrganizationStore(
    (s) => s.setSelectedOrgId,
  );
  const hydrated = useSelectedOrganizationHydrated();

  const organization = resolveActiveOrganization(
    query.data?.results,
    selectedOrgId,
  );

  // Persist whatever we resolved to. Gated on hydration so the pre-hydration
  // `null` can't overwrite a good stored selection with the list's first entry.
  useEffect(() => {
    if (!hydrated || !organization) return;
    if (organization.id !== selectedOrgId) {
      setSelectedOrgId(organization.id);
    }
  }, [hydrated, organization, selectedOrgId, setSelectedOrgId]);

  return {
    organization,
    orgId: organization?.id,
    role: organization?.my_role,
    isPending: query.isPending || !hydrated,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Role-based affordance checks for the active org — the sibling of
 * `useEntitlements`, but for *who you are* rather than *what your plan allows*.
 *
 * Deny-by-default while the role is unknown; see `permissions.ts` for why this
 * inverts the entitlements convention. As there, the API is the enforcement
 * point — these only decide what to render.
 *
 * Every check here is admin-or-above. Inventory writes are open to any member
 * and must stay ungated (the reasoning is recorded in `permissions.ts`).
 */
export function usePermissions() {
  const { role, isPending } = useActiveOrganization();
  return {
    role,
    isPending,
    canManageMembers: () => canManageMembers(role),
    canEditOrganizationSettings: () => canEditOrganizationSettings(role),
    canManageTitles: () => canManageTitles(role),
    canTransferOwnership: () => canTransferOwnership(role),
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
