import { secureStorage } from "@/lib/secure-storage";

/**
 * Holds the JWTs for the running app.
 *
 * - The **access token** lives only in memory. It is short-lived (~15 min) and
 *   is re-derived from the refresh token on cold start, so there is no value in
 *   persisting it.
 * - The **refresh token** is persisted to secure storage so the session
 *   survives app restarts. The backend rotates it on every refresh, so always
 *   persist the latest one.
 */

const REFRESH_TOKEN_KEY = "auth.refreshToken";

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getRefreshToken(): Promise<string | null> {
  return secureStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setRefreshToken(token: string): Promise<void> {
  return secureStorage.setItem(REFRESH_TOKEN_KEY, token);
}

/** Persist a freshly issued pair (access in memory, refresh on disk). */
export async function setTokens(
  access: string,
  refresh: string,
): Promise<void> {
  setAccessToken(access);
  await setRefreshToken(refresh);
}

/** Wipe all tokens — used on logout and on unrecoverable auth failures. */
export async function clearTokens(): Promise<void> {
  setAccessToken(null);
  await secureStorage.removeItem(REFRESH_TOKEN_KEY);
}
