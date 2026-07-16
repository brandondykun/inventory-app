/** An organization — the top-level workspace every location/item belongs to. */
export interface Organization {
  id: string; // UUID
  name: string;
  description: string;
  owner: string; // UUID of the owner user
  default_expiration_warning_days: number;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

/** DRF page-number pagination envelope. */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Request body for creating an organization (writable fields only). */
export interface CreateOrganizationRequest {
  name: string;
  description?: string;
}

/** A subscribed plan's tier. */
export type PlanTier = "free" | "pro" | "enterprise";

/** Subscription billing state. Only active/trialing may grow the org. */
export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

/** Resources that carry a limit. `subdivisions` is a per-location cap. */
export type LimitedResource = "locations" | "items" | "members" | "subdivisions";

/** Resources with an org-wide usage count (no `subdivisions`). */
export type CountedResource = "locations" | "items" | "members";

/** The subscribed plan's tier + display name. */
export interface PlanSummary {
  tier: PlanTier;
  name: string;
}

/**
 * An organization's plan, effective per-resource limits, and current usage.
 * `limits` already fold in per-org overrides — the source of truth, not a fixed
 * plan→limit table. A limit of `null` means unlimited. `usage` has no
 * `subdivisions` key (it's a per-location cap, not an org-wide count).
 */
export interface Subscription {
  plan: PlanSummary;
  status: SubscriptionStatus;
  limits: Record<LimitedResource, number | null>;
  usage: Record<CountedResource, number>;
}
