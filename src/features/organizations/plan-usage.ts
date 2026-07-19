import { isAtLimit } from "./entitlements";
import type { CountedResource, Subscription } from "./types";

/** Resolved display data for one plan-usage row. */
export interface UsageRow {
  used: number;
  limit: number | null;
  /** `true` when usage has reached a finite cap. */
  atLimit: boolean;
  /** Right-side cap label: the number, or "∞" when unlimited. */
  capLabel: string;
}

/**
 * Pull one resource's usage + limit out of the subscription and derive what the
 * row renders. Reuses the entitlement limit rule (`isAtLimit`) so the dashboard
 * and the add-gates never disagree about "at cap".
 */
export function usageRow(sub: Subscription, r: CountedResource): UsageRow {
  const limit = sub.limits[r];
  return {
    used: sub.usage[r],
    limit,
    atLimit: isAtLimit(sub, r),
    capLabel: limit === null ? "∞" : String(limit),
  };
}
