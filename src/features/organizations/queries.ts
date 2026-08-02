import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth";

import {
  fetchAlertSummary,
  fetchMembers,
  fetchOrganizations,
  fetchSubscription,
  fetchTitles,
} from "./api";
import { findMyMembership } from "./membership";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const organizationKeys = {
  all: ["organizations"] as const,
  list: () => [...organizationKeys.all, "list"] as const,
  // Members/invites: when a frontend invites feature lands, its create
  // mutation must invalidate this key so member usage stays fresh.
  subscription: (orgId: string) =>
    [...organizationKeys.all, "subscription", orgId] as const,
  alertSummary: (orgId: string) =>
    [...organizationKeys.all, "alert-summary", orgId] as const,
  members: (orgId: string) =>
    [...organizationKeys.all, "members", orgId] as const,
  titles: (orgId: string, search = "") =>
    [...organizationKeys.all, "titles", orgId, search] as const,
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

/**
 * The active org's plan/limits/usage. Fires in the background once `orgId` is
 * known (does not block the splash); idle until then. Freshness after a create
 * is handled by explicit invalidation in the create mutations.
 */
export function useSubscriptionQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.subscription(orgId ?? ""),
    queryFn: () => fetchSubscription(orgId as string),
    enabled: !!orgId,
  });
}

/**
 * The active org's alert summary (out-of-stock / below-par / expiring counts).
 * Idle until `orgId` is known, mirroring `useSubscriptionQuery`. Renders behind
 * the card's own loading/empty state until the backend endpoint ships.
 */
export function useOrgAlertSummaryQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.alertSummary(orgId ?? ""),
    queryFn: () => fetchAlertSummary(orgId as string),
    enabled: !!orgId,
  });
}

/**
 * The active org's titles. `search` is part of the key so each term caches
 * apart, and every term shares the `["organizations", "titles", orgId]` prefix
 * that the write mutations invalidate. Idle until `orgId` is known, mirroring
 * the other org queries. Readable by any member — no role gate here; the write
 * affordances are gated in the UI instead.
 */
export function useTitlesQuery(orgId: string | undefined, search = "") {
  return useQuery({
    queryKey: organizationKeys.titles(orgId ?? "", search),
    queryFn: () => fetchTitles(orgId as string, search),
    enabled: !!orgId,
  });
}

/**
 * The active org's members. One page of up to 100 (see `fetchMembers`). Idle
 * until `orgId` is known, mirroring the other org queries. Readable by any
 * member — no role gate here.
 */
export function useMembersQuery(orgId: string | undefined) {
  return useQuery({
    queryKey: organizationKeys.members(orgId ?? ""),
    queryFn: () => fetchMembers(orgId as string),
    enabled: !!orgId,
  });
}

/**
 * The signed-in user's own membership in the active org — identity plus the
 * titles they hold there.
 *
 * Deliberately layered over `useMembersQuery` rather than fetching separately:
 * the API exposes no `/members/me/`, so this is a lookup over the one members
 * cache entry. Every consumer therefore shares a single request.
 */
export function useMyMembershipQuery(orgId: string | undefined) {
  const { user } = useAuth();
  const query = useMembersQuery(orgId);
  const membership = useMemo(
    () => findMyMembership(query.data?.results, user?.id),
    [query.data, user?.id],
  );
  return { ...query, membership };
}
