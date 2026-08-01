import type { OrgRole } from "./types";

/**
 * Privilege order. `owner` outranks `admin` outranks `member`, and the backend
 * guarantees the nesting is real (an owner always also holds an admin
 * membership), so a rank comparison is safe — no need to enumerate roles per
 * capability.
 */
const ROLE_RANK: Record<OrgRole, number> = {
  member: 0,
  admin: 1,
  owner: 2,
};

/**
 * Whether `role` meets or exceeds `min`.
 *
 * Denies on `undefined` (role not loaded yet, or the field predates the backend
 * change) and on any value outside the known set. Both are "we don't know", and
 * for an affordance the safe answer is to hide it: revealing a control a beat
 * late reads as normal loading, while showing one and yanking it away reads as
 * a bug. This is the deliberate inverse of `entitlements.ts`, which is
 * permissive while loading to avoid a false upgrade prompt.
 */
export function roleAtLeast(role: OrgRole | undefined, min: OrgRole): boolean {
  // `hasOwnProperty`, not `in` — `in` walks the prototype chain, so a stray
  // "toString" from the API would look like a known role.
  if (role === undefined || !Object.hasOwn(ROLE_RANK, role)) return false;
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

/** Invite members, remove members, change a member's role. */
export function canManageMembers(role: OrgRole | undefined): boolean {
  return roleAtLeast(role, "admin");
}

/** Edit org settings — name, description, expiration-warning days. */
export function canEditOrganizationSettings(
  role: OrgRole | undefined,
): boolean {
  return roleAtLeast(role, "admin");
}

/**
 * Create, rename, and delete titles. Note this is only the *managing* of the
 * title catalog — assigning a title to yourself is open to any member and needs
 * no check.
 */
export function canManageTitles(role: OrgRole | undefined): boolean {
  return roleAtLeast(role, "admin");
}

/** Transfer ownership — the one thing an owner can do that an admin cannot. */
export function canTransferOwnership(role: OrgRole | undefined): boolean {
  return roleAtLeast(role, "owner");
}

/*
 * Deliberately absent — do not add checks for these:
 *
 * - **Inventory writes.** Creating, editing, and deleting locations, items,
 *   units of measure, unit types, par templates, stock adjustments, and
 *   submissions are open to *any* member. The backend collapsed its read/write
 *   permission split on purpose for v1; it can be reinstated later, and this is
 *   where the checks would go when it is. Until then, gating them here would
 *   hide affordances the API happily allows.
 * - **Viewing the subscription** (plan, limits, usage) — any member.
 * - **Changing the subscription** — no endpoint exists yet, billing isn't
 *   wired. It will most likely be owner-only, but that isn't settled, so
 *   there's nothing to gate against.
 */
