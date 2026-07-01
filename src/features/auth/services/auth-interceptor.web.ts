import {
  create,
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import { apiClient } from "@/api/client";
import { API_URL, CLIENT_TYPE_HEADER } from "@/config/env";
import { isAuthError } from "@/lib/api-error";

/**
 * Web auth transport (the `.web` counterpart of `auth-interceptor.ts`).
 *
 * On web both JWTs live in HttpOnly cookies, so — unlike native — there is no
 * token for JavaScript to attach or store:
 *   - The browser sends the access cookie on every request automatically, and
 *     axios echoes the CSRF cookie as `X-CSRFToken` (configured on `apiClient`),
 *     so there is no request interceptor here.
 *   - On a 401 we hit the refresh endpoint once; the server reads the refresh
 *     cookie and sets fresh access/refresh cookies. Then we just replay the
 *     original request — the new cookies ride along on their own.
 *
 * Same exported surface as the native interceptor so `AuthContext` imports it
 * the same way; Metro picks this file for the web target.
 */

/** Per-request flag so a retried request isn't retried again (avoids loops). */
interface RetriableRequest extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/**
 * A separate, interceptor-free client for the refresh call so its own response
 * can't re-enter this interceptor and loop. `withCredentials` sends the refresh
 * cookie; the xsrf config echoes the CSRF token in case the refresh endpoint
 * authenticates a still-valid access cookie.
 */
const refreshClient = create({
  baseURL: API_URL,
  headers: { ...CLIENT_TYPE_HEADER },
  timeout: 15_000,
  withCredentials: true,
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});

// ---------------------------------------------------------------------------
// Session-expiry notification (see auth-interceptor.ts for the rationale).
// ---------------------------------------------------------------------------
type SessionExpiredHandler = () => void;
let onSessionExpired: SessionExpiredHandler = () => {};

export function setOnSessionExpired(handler: SessionExpiredHandler): void {
  onSessionExpired = handler;
}

// Concurrent 401s share a single in-flight refresh.
let pendingRefresh: Promise<void> | null = null;

async function refreshSession(): Promise<void> {
  // No body to send or read: the refresh token rides in an HttpOnly cookie and
  // the server sets the rotated cookies on the response.
  await refreshClient.post("/api/auth/refresh/");
}

/**
 * Exposed for parity with the native interceptor's `refreshAccessToken` so
 * `AuthContext` can import the same name on both platforms. The web cold-start
 * path doesn't call it (it just calls `fetchMe`, and the response interceptor
 * refreshes the cookies on a 401), but keeping the export symmetric avoids an
 * undefined binding in the web bundle.
 */
export async function refreshAccessToken(): Promise<void> {
  await refreshSession();
}

let installed = false;

export function installAuthInterceptors(): void {
  if (installed) return;
  installed = true;

  // Response — refresh the cookies on 401, once, then retry. (No request
  // interceptor: cookies + CSRF are attached by the browser/axios.)
  apiClient.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const original = error.config as RetriableRequest | undefined;

      if (error.response?.status !== 401 || !original || original._retry) {
        return Promise.reject(error);
      }

      original._retry = true;

      try {
        pendingRefresh ??= refreshSession();
        await pendingRefresh;
        // Cookies are refreshed; replay the request with no header to set.
        return apiClient(original as AxiosRequestConfig);
      } catch (refreshError) {
        // Only end the session on a genuine auth rejection (refresh expired /
        // blacklisted / revoked). A transient failure (network/5xx) must not
        // sign the user out — the cookies are still valid and the next request
        // will recover once connectivity returns.
        if (isAuthError(refreshError)) {
          onSessionExpired();
        }
        return Promise.reject(refreshError);
      } finally {
        pendingRefresh = null;
      }
    },
  );
}
