import type { Organization } from "./types";

/**
 * Pick the active org from the fetched list, honouring a persisted selection.
 *
 * The stored id is a preference that may have gone stale — the user can be
 * removed from an org while the app is open, after which it simply stops
 * appearing in the (membership-scoped) list. That absence *is* the removal
 * signal: no event-specific handling, no flag to interpret. Falling through to
 * the first result recovers automatically, whether the id went stale, was never
 * set, or belongs to a previously signed-in user.
 *
 * Callers must write the resolved id back to the store (see
 * `useActiveOrganization`) — otherwise the fallback stays a live computation
 * and can re-point at a different org on every refetch.
 */
export function resolveActiveOrganization(
  organizations: Organization[] | undefined,
  selectedOrgId: string | null,
): Organization | undefined {
  if (!organizations?.length) return undefined;
  if (selectedOrgId) {
    const selected = organizations.find((org) => org.id === selectedOrgId);
    if (selected) return selected;
  }
  return organizations[0];
}
