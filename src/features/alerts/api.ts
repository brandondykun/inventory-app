import { apiClient } from "@/api/client";
import type { Paginated } from "@/features/organizations/types";

import type { Alert } from "./types";

/** Alerts are paged; the list screen loads more as you scroll. */
export const ALERTS_PAGE_SIZE = 25;

/**
 * One page of an organization's alerts, newest first. The endpoint defaults to
 * active alerts only, which is what the list screen wants — no `status` param is
 * sent. Filters (`alert_type`, `unit`, `status`) can be threaded through here
 * when a filter surface is added.
 */
export async function fetchAlerts(
  orgId: string,
  page: number,
): Promise<Paginated<Alert>> {
  const { data } = await apiClient.get<Paginated<Alert>>(
    `/api/organizations/${orgId}/alerts/`,
    {
      params: {
        page,
        page_size: ALERTS_PAGE_SIZE,
      },
    },
  );
  return data;
}

/**
 * A single alert by id. Read-only — alerts are system-managed and cannot be
 * mutated. The detail endpoint returns the same shape as a list row (plus it can
 * return `resolved` alerts reached by deep link, which the list omits). An org
 * that doesn't own the alert gets a 404 (isolation is enforced by scoping).
 */
export async function fetchAlert(orgId: string, id: string): Promise<Alert> {
  const { data } = await apiClient.get<Alert>(
    `/api/organizations/${orgId}/alerts/${id}/`,
  );
  return data;
}
