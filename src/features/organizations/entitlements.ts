import type { CountedResource, Subscription } from "./types";

/**
 * Whether another unit of resource `r` may be added. Mirrors the backend rule:
 * an unlimited (`null`) limit always allows; otherwise usage must be below the
 * cap. The server enforces the real cap with a 400 — this is the UX affordance.
 */
export function canAddResource(sub: Subscription, r: CountedResource): boolean {
  const limit = sub.limits[r];
  return limit === null || sub.usage[r] < limit;
}

/** Inverse of `canAddResource`. */
export function isAtLimit(sub: Subscription, r: CountedResource): boolean {
  return !canAddResource(sub, r);
}

/** Units remaining before the cap; `null` = unlimited. Never negative. */
export function remaining(
  sub: Subscription,
  r: CountedResource,
): number | null {
  const limit = sub.limits[r];
  return limit === null ? null : Math.max(0, limit - sub.usage[r]);
}

/** Whether the subscription is in a state that permits growth. */
export function subscriptionActive(sub: Subscription): boolean {
  return sub.status === "active" || sub.status === "trialing";
}
