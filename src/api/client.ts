import { create } from "axios";
import { Platform } from "react-native";

import { API_URL, CLIENT_TYPE_HEADER } from "@/config/env";

/**
 * The shared HTTP client for the whole app. It is transport-only: base URL,
 * default headers, and timeout.
 *
 * Auth behavior (attaching the bearer token and refreshing it on a 401) is
 * installed onto this instance by the auth feature via `installAuthInterceptors()`
 * — see `@/features/auth/services/auth-interceptor`. Keeping it out of here lets
 * any feature import `apiClient` without depending on auth.
 */
export const apiClient = create({
  baseURL: API_URL,
  headers: { ...CLIENT_TYPE_HEADER },
  timeout: 15_000,
  // On web the backend authenticates via HttpOnly cookies, so the browser must
  // send them with every request (`withCredentials`) and echo the CSRF cookie
  // as the `X-CSRFToken` header on unsafe methods — axios does the latter
  // automatically from the cookie named below. Native uses Bearer headers and
  // sends no cookies, so these are inert there.
  withCredentials: Platform.OS === "web",
  xsrfCookieName: "csrftoken",
  xsrfHeaderName: "X-CSRFToken",
});
