/**
 * The requesting user's org-wide role. Ranked: `member` < `admin` < `owner`,
 * and `owner` is a strict superset of `admin` (the backend guarantees an owner
 * always also holds an admin membership), so privilege checks compare rank —
 * see `permissions.ts`.
 *
 * Backend shape, worth knowing: `owner` isn't a stored role. The membership row
 * holds only `admin`/`member`; ownership is a separate FK on the organization,
 * and the API presents the two as this one enum. It means an ownership transfer
 * changes `my_role` for two users without either membership row changing —
 * which is why realtime updates refetch rather than apply a delta.
 */
export type OrgRole = "owner" | "admin" | "member";

/** An organization — the top-level workspace every location/item belongs to. */
export interface Organization {
  id: string; // UUID
  name: string;
  description: string;
  owner: string; // UUID of the owner user
  /**
   * The requesting user's role in *this* org. Required and non-nullable on
   * every response that returns an organization — list, detail, create, update,
   * and transfer-ownership — so a cached org can be refreshed from any of them.
   *
   * `permissions.ts` still handles `undefined` because callers reach this
   * through `useActiveOrganization().role`, which is undefined whenever no org
   * is resolved yet (loading, error, or no memberships).
   */
  my_role: OrgRole;
  default_expiration_warning_days: number;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

/**
 * An org-defined descriptive label a member can hold — "EMT", "Paramedic".
 * Purely descriptive: it carries no permissions and is unrelated to `OrgRole`.
 * Names are unique per-org, case-insensitively; the API enforces that.
 *
 * The list response carries every field, so there's no reason to retrieve one.
 */
export interface MemberTitle {
  id: string; // UUID
  name: string;
}

/** Request body for creating a title. */
export interface CreateMemberTitleRequest {
  name: string;
}

/** Request body for renaming a title (PATCH). `name` is the only writable field. */
export interface UpdateMemberTitleRequest {
  name?: string;
}

/**
 * A membership's stored role. Deliberately narrower than `OrgRole`: there is no
 * `"owner"` here, because ownership is an FK on the organization rather than a
 * value on the membership row.
 */
export type MembershipRole = "admin" | "member";

/** Compact user representation embedded in member and invite payloads. */
export interface MemberUser {
  id: string; // UUID
  email: string;
  first_name: string;
  last_name: string;
}

/**
 * One user's membership in an organization, with the titles they hold there.
 * Titles are descriptive only — they carry no permissions (see `MemberTitle`).
 */
export interface Membership {
  id: string; // UUID
  user: MemberUser;
  role: MembershipRole;
  titles: MemberTitle[];
  created_at: string; // ISO 8601
}

/**
 * Request body for `PUT …/members/<user_id>/titles/`. The endpoint **replaces**
 * the member's whole title set — there is no add/remove delta — so this must
 * always carry the complete final list of title ids.
 */
export interface AssignMemberTitlesRequest {
  titles: string[]; // title UUIDs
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

/** Resources with an org-wide usage count. Each has a `usage` entry. */
export type CountedResource =
  | "locations"
  | "items"
  | "members"
  | "titles"
  | "units_of_measure"
  | "unit_types";

/**
 * Resources that carry a limit. Adds the two limit-only caps that have no
 * org-wide usage entry: `subdivisions` (per-location) and `items_per_unit`
 * (per-unit).
 */
export type LimitedResource =
  | CountedResource
  | "subdivisions"
  | "items_per_unit";

/** The subscribed plan's tier + display name. */
export interface PlanSummary {
  tier: PlanTier;
  name: string;
}

/**
 * An organization's plan, effective per-resource limits, and current usage.
 * `limits` already fold in per-org overrides — the source of truth, not a fixed
 * plan→limit table. A limit of `null` means unlimited. `usage` omits the
 * limit-only caps (`subdivisions`, `items_per_unit`) — they're per-location /
 * per-unit caps, not org-wide counts.
 */
export interface Subscription {
  plan: PlanSummary;
  status: SubscriptionStatus;
  limits: Record<LimitedResource, number | null>;
  usage: Record<CountedResource, number>;
}

/**
 * Org-wide alert counts for the dashboard summary card. Mirrors
 * `GET /api/organizations/<org_id>/alerts/summary/`. The four category counts are
 * mutually exclusive bands and add up to `total_count`. `out_of_stock`,
 * `below_min`, and `below_par` are the three low-quantity bands.
 */
export interface AlertSummary {
  out_of_stock_count: number;
  below_min_count: number;
  below_par_count: number;
  expiring_soon_count: number;
  total_count: number;
  locations_affected_count: number;
}
