import {
  create,
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import { apiClient } from "@/api/client";
import { API_URL, CLIENT_TYPE_HEADER } from "@/config/env";
import { isAuthError } from "@/lib/api-error";

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setRefreshToken,
} from "./token-store";
import type { RefreshResponse } from "../types";

/**
 * Installs the auth behavior onto the shared `apiClient`: attaching the bearer
 * token to every request and refreshing it once on a 401. This lives in the
 * auth feature (not in the shared client) so the transport layer stays
 * feature-agnostic — call `installAuthInterceptors()` once at startup.
 */

/** Per-request flag so a retried request isn't retried again (avoids loops). */
interface RetriableRequest extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/**
 * A separate, interceptor-free client used only to call the refresh endpoint.
 * Using `apiClient` here would let a 401 from the refresh call re-enter the
 * refresh interceptor and loop forever.
 */
const refreshClient = create({
  baseURL: API_URL,
  headers: { ...CLIENT_TYPE_HEADER },
  timeout: 15_000,
});

// ---------------------------------------------------------------------------
// Session-expiry notification
// ---------------------------------------------------------------------------
// When a refresh ultimately fails the user must be signed out. The interceptor
// can't touch React state directly, so the AuthProvider registers a callback
// here that flips the app back to the unauthenticated state.

type SessionExpiredHandler = () => void;
let onSessionExpired: SessionExpiredHandler = () => {};

export function setOnSessionExpired(handler: SessionExpiredHandler): void {
  onSessionExpired = handler;
}

// Concurrent requests that all 401 must trigger only ONE refresh. The first one
// performs the refresh; the rest wait on `pendingRefresh` and then retry.
let pendingRefresh: Promise<string> | null = null;

/**
 * Refresh the access token via the interceptor-free `refreshClient` (so this
 * call can't re-enter the response interceptor). Sets the new access token and
 * rotates the stored refresh token as side effects; also used by `AuthContext`
 * on cold start. Throws if there's no refresh token or the server rejects it.
 */
export async function refreshAccessToken(): Promise<string> {
  const refresh = await getRefreshToken();
  if (!refresh) {
    throw new Error("No refresh token available");
  }

  const { data } = await refreshClient.post<RefreshResponse>(
    "/api/auth/refresh/",
    {
      refresh,
    },
  );

  setAccessToken(data.access);
  // ROTATE_REFRESH_TOKENS is on, so a new refresh token comes back each time.
  if (data.refresh) {
    await setRefreshToken(data.refresh);
  }
  return data.access;
}

let installed = false;

export function installAuthInterceptors(): void {
  if (installed) return;
  installed = true;

  // Request — attach the current access token.
  apiClient.interceptors.request.use((config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  // Response — refresh the access token on 401, once, then retry.
  apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const original = error.config as RetriableRequest | undefined;

      // Only handle a genuine 401 on a request we can retry once.
      if (error.response?.status !== 401 || !original || original._retry) {
        return Promise.reject(error);
      }

      original._retry = true;

      try {
        pendingRefresh ??= refreshAccessToken();
        const newAccess = await pendingRefresh;
        original.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(original as AxiosRequestConfig);
      } catch (refreshError) {
        // Only end the session on a genuine auth rejection (refresh expired /
        // blacklisted / revoked). A transient failure (network/5xx) must NOT
        // wipe the refresh token — otherwise a blip mid-session permanently
        // logs the user out. Leaving it intact lets the next request retry and
        // recover once connectivity returns.
        if (isAuthError(refreshError)) {
          await clearTokens();
          onSessionExpired();
        }
        return Promise.reject(refreshError);
      } finally {
        pendingRefresh = null;
      }
    },
  );
}
