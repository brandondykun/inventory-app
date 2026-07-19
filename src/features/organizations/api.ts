import { apiClient } from "@/api/client";

import type {
  AlertSummary,
  CreateOrganizationRequest,
  Organization,
  Paginated,
  Subscription,
} from "./types";

/** List the current user's organizations (paginated, membership-scoped). */
export async function fetchOrganizations(): Promise<Paginated<Organization>> {
  const { data } = await apiClient.get<Paginated<Organization>>(
    "/api/organizations/",
  );
  return data;
}

/** Create an organization; the requester becomes its owner/admin. */
export async function createOrganization(
  payload: CreateOrganizationRequest,
): Promise<Organization> {
  const { data } = await apiClient.post<Organization>(
    "/api/organizations/",
    payload,
  );
  return data;
}

/** Fetch an organization's plan, effective limits, and current usage. */
export async function fetchSubscription(
  orgId: string,
): Promise<Subscription> {
  const { data } = await apiClient.get<Subscription>(
    `/api/organizations/${orgId}/subscription/`,
  );
  return data;
}

/** Fetch the org-wide alert counts for the dashboard summary card. */
export async function fetchAlertSummary(orgId: string): Promise<AlertSummary> {
  const { data } = await apiClient.get<AlertSummary>(
    `/api/organizations/${orgId}/alerts/summary/`,
  );
  return data;
}
