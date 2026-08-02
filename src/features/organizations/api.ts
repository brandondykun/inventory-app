import { apiClient } from "@/api/client";

import type {
  AlertSummary,
  AssignMemberTitlesRequest,
  CreateMemberTitleRequest,
  CreateOrganizationRequest,
  Membership,
  MemberTitle,
  Organization,
  Paginated,
  Subscription,
  UpdateMemberTitleRequest,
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

/**
 * List an organization's titles (paginated, ordered by name). `search` is a
 * case-insensitive substring match on the name, sent only when non-empty.
 *
 * `page_size: 100` rather than paging: one page covers every plan-capped org
 * — the same call shape as `fetchUnitTypes`. An unlimited plan (no cap) with
 * more than 100 titles would need real paging; this doesn't handle that.
 */
export async function fetchTitles(
  orgId: string,
  search = "",
): Promise<Paginated<MemberTitle>> {
  const { data } = await apiClient.get<Paginated<MemberTitle>>(
    `/api/organizations/${orgId}/titles/`,
    { params: { page_size: 100, ...(search ? { search } : {}) } },
  );
  return data;
}

/** Create a title (admin only). A duplicate name or the plan cap returns 400. */
export async function createTitle(
  orgId: string,
  payload: CreateMemberTitleRequest,
): Promise<MemberTitle> {
  const { data } = await apiClient.post<MemberTitle>(
    `/api/organizations/${orgId}/titles/`,
    payload,
  );
  return data;
}

/** Rename a title (admin only). PATCH — `name` is the only writable field. */
export async function updateTitle(
  orgId: string,
  titleId: string,
  payload: UpdateMemberTitleRequest,
): Promise<MemberTitle> {
  const { data } = await apiClient.patch<MemberTitle>(
    `/api/organizations/${orgId}/titles/${titleId}/`,
    payload,
  );
  return data;
}

/**
 * Delete a title (admin only). The M2M cascade removes it from every member who
 * held it, so — unlike unit types and units of measure — this never 409s on
 * references.
 */
export async function deleteTitle(
  orgId: string,
  titleId: string,
): Promise<void> {
  await apiClient.delete(`/api/organizations/${orgId}/titles/${titleId}/`);
}

/**
 * List an organization's members (paginated). Readable by any member.
 *
 * `page_size: 100` rather than paging — the same single-page call shape as
 * `fetchTitles`. One page covers every plan-capped org; an unlimited plan with
 * more than 100 members would need real paging, which this does not handle.
 */
export async function fetchMembers(
  orgId: string,
): Promise<Paginated<Membership>> {
  const { data } = await apiClient.get<Paginated<Membership>>(
    `/api/organizations/${orgId}/members/`,
    { params: { page_size: 100 } },
  );
  return data;
}

/**
 * Replace a member's title set (PUT — the whole set, not a delta). The API
 * allows this for an org admin *or the member themselves*, which is what makes
 * self-service assignment possible: titles carry no permissions. An unknown or
 * foreign title id returns 400.
 */
export async function updateMemberTitles(
  orgId: string,
  userId: string,
  payload: AssignMemberTitlesRequest,
): Promise<Membership> {
  const { data } = await apiClient.put<Membership>(
    `/api/organizations/${orgId}/members/${userId}/titles/`,
    payload,
  );
  return data;
}
