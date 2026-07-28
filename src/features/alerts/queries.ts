import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { fetchAlert, fetchAlerts } from "./api";

/** Feature-namespaced query keys — reads and invalidations share these. */
export const alertKeys = {
  all: ["alerts"] as const,
  list: (orgId: string) => [...alertKeys.all, "list", orgId] as const,
  detail: (orgId: string, alertId: string) =>
    [...alertKeys.all, "detail", orgId, alertId] as const,
};

/**
 * An organization's active alerts, paged for infinite scroll. `getNextPageParam`
 * advances the page number while the DRF envelope reports a `next` URL and stops
 * on the last page. Stays idle until an org id is known (it comes from the orgs
 * query the protected area loads first). Flatten `data.pages` with
 * `.flatMap((p) => p.results)` to render.
 */
export function useAlertsQuery(orgId: string | undefined) {
  return useInfiniteQuery({
    queryKey: alertKeys.list(orgId ?? ""),
    queryFn: ({ pageParam }) => fetchAlerts(orgId as string, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    enabled: !!orgId,
  });
}

/**
 * A single alert for the detail screen. Idle until both the org id and alert id
 * are known. Alerts are read-only, so there's no matching mutation — the cache
 * is only ever populated by this read (or refetched on retry).
 */
export function useAlertQuery(
  orgId: string | undefined,
  alertId: string | undefined,
) {
  return useQuery({
    queryKey: alertKeys.detail(orgId ?? "", alertId ?? ""),
    queryFn: () => fetchAlert(orgId as string, alertId as string),
    enabled: !!orgId && !!alertId,
  });
}
