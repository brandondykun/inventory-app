import type { Membership } from "./types";

/**
 * Pick the requesting user's membership out of the org's member list.
 *
 * The API has no `/members/me/` endpoint and no per-user filter, so "my
 * membership" is a client-side lookup over the (single-page) member list. Both
 * inputs are optional because the list and the auth user resolve independently —
 * either can still be undefined on first render.
 */
export function findMyMembership(
  memberships: Membership[] | undefined,
  userId: string | undefined,
): Membership | undefined {
  if (!memberships?.length || !userId) return undefined;
  return memberships.find((membership) => membership.user.id === userId);
}

/** The ids of the titles a member holds; `[]` when the membership is unknown. */
export function titleIdsOf(membership: Membership | undefined): string[] {
  return membership?.titles.map((title) => title.id) ?? [];
}

/**
 * Order-independent set equality for title ids. Used for the dirty check on the
 * assign screen: the API replaces the whole set, so what matters is whether the
 * staged selection differs as a *set*, not as a sequence.
 */
export function sameTitleSet(
  a: readonly string[],
  b: readonly string[],
): boolean {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size !== right.size) return false;
  return Array.from(left).every((id) => right.has(id));
}
