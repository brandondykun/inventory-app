/**
 * Web token store — intentionally a no-op.
 *
 * On web the backend keeps BOTH JWTs in HttpOnly cookies (the default,
 * cookie-based flow in `apps/authentication/views.py`). JavaScript can't read,
 * write, or clear those cookies, and it shouldn't: keeping the refresh token out
 * of JS reach is the whole point of the cookie flow (no XSS-exfiltratable token
 * in `localStorage`).
 *
 * These stubs mirror the native `token-store.ts` surface so shared code
 * (`AuthContext`, `api.ts`) can import the same names on both platforms without
 * branching. The cookie lifecycle itself is handled by the server (Set-Cookie on
 * login/refresh, cleared on logout) and the browser.
 */

export function getAccessToken(): string | null {
  return null;
}

export function setAccessToken(_token: string | null): void {
  // No-op: the access token lives in an HttpOnly cookie on web.
}

export function getRefreshToken(): Promise<string | null> {
  return Promise.resolve(null);
}

export function setRefreshToken(_token: string): Promise<void> {
  return Promise.resolve();
}

export function setTokens(_access: string, _refresh: string): Promise<void> {
  return Promise.resolve();
}

export function clearTokens(): Promise<void> {
  // Server-side `logout` clears the cookies; nothing local to wipe.
  return Promise.resolve();
}
