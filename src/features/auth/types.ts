/** Shapes returned by / sent to the DRF auth + users endpoints. */

/** The authenticated user, as serialized by `UserSerializer` on the backend. */
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  is_active: boolean;
  is_staff: boolean;
  created_at: string;
}

/** Credentials for `POST /api/auth/login/`. */
export interface LoginPayload {
  email: string;
  password: string;
}

/** Body for `POST /api/users/register/`. */
export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

/** Body for `PATCH /api/users/me/` — the user-editable profile fields. */
export interface UpdateProfilePayload {
  first_name: string;
  last_name: string;
}

/** Body of a successful mobile login (`X-Client-Type: mobile`). */
export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface LoginResponse extends AuthTokens {
  user: User;
}

/**
 * `POST /api/auth/refresh/` response. With `ROTATE_REFRESH_TOKENS` enabled the
 * backend returns a fresh `refresh` token alongside the new `access` token.
 */
export interface RefreshResponse {
  access: string;
  refresh?: string;
}
