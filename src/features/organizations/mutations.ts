import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  createOrganization,
  createTitle,
  deleteTitle,
  updateTitle,
} from "./api";
import { organizationKeys } from "./queries";
import type {
  CreateMemberTitleRequest,
  CreateOrganizationRequest,
  UpdateMemberTitleRequest,
} from "./types";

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

/**
 * Create a title. Invalidates every titles list **by prefix** — the search term
 * is part of the key, so a term-specific entry would leave other terms stale —
 * and the subscription, since a new title moves org-wide usage and the Plan
 * usage row would otherwise under-report.
 */
export function useCreateTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMemberTitleRequest) =>
      createTitle(orgId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}

/**
 * Rename a title (PATCH). Invalidates the titles lists only — a rename is
 * usage-neutral, so the subscription cache is left alone.
 */
export function useUpdateTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateMemberTitleRequest;
    }) => updateTitle(orgId as string, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
    },
  });
}

/** Delete a title. Invalidates the titles lists and the subscription (usage drops). */
export function useDeleteTitleMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTitle(orgId as string, id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...organizationKeys.all, "titles", orgId ?? ""],
      });
      queryClient.invalidateQueries({
        queryKey: organizationKeys.subscription(orgId ?? ""),
      });
    },
  });
}
