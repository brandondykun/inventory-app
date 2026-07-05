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
