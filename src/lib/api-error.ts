import { isAxiosError } from "axios";

/**
 * True only for a genuine authentication rejection from the server (the session
 * is actually invalid). A network error, timeout, or 5xx returns `false` — those
 * are transient and must NOT be treated as "logged out", or a momentary blip
 * would tear down a still-valid session.
 */
export function isAuthError(error: unknown): boolean {
  if (!isAxiosError(error) || !error.response) return false;
  return error.response.status === 401 || error.response.status === 403;
}

/**
 * Turn an unknown thrown value into a human-readable message.
 *
 * Errors are wrapped by the API in `{ error: { status_code, detail } }`, where
 * `detail` is the original DRF payload, one of:
 *   - `"…"`                                (a bare string)
 *   - `{ "detail": "…" }`                  (auth/permission/conflict)
 *   - `{ "field": ["msg", ...], ... }`     (serializer validation)
 *   - `{ "non_field_errors": ["…"] }`      (object-level validation)
 */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    if (!error.response) {
      // The "API URL" hint is only actionable in development (a misconfigured
      // EXPO_PUBLIC_API_URL is the usual culprit). A production user has no
      // notion of an API URL, so show a plain connectivity message there.
      return __DEV__
        ? "Network error — check your connection and the API URL."
        : "Network error — please check your connection and try again.";
    }

    const raw = error.response.data;
    // Errors are wrapped in a `{ error: { status_code, detail } }` envelope;
    // unwrap to the original DRF detail. Fall back to the raw body defensively
    // in case a response ever isn't wrapped.
    const data =
      raw && typeof raw === "object" && "error" in raw
        ? (raw as { error?: { detail?: unknown } }).error?.detail
        : raw;

    if (typeof data === "string") return data;

    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      // 409/403 detail is `{ detail: "…" }`; validation is `{ field: ["…"] }`.
      if (typeof record.detail === "string") return record.detail;

      // Use the first field error we find.
      const first = Object.values(record)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
      if (typeof first === "string") return first;
    }

    return `Request failed (${error.response.status}).`;
  }

  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
