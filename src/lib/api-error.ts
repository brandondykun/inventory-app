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
    // Unwrap the `{ error: { status_code, detail } }` envelope, but only when it
    // truly is that envelope — an `error` object carrying a `detail`. A stray
    // top-level field literally named `error` must not be mistaken for it. Fall
    // back to the raw body when it isn't wrapped.
    const envelope =
      raw &&
      typeof raw === "object" &&
      "error" in raw &&
      typeof (raw as { error?: unknown }).error === "object" &&
      (raw as { error: unknown }).error !== null &&
      "detail" in (raw as { error: object }).error
        ? (raw as { error: { detail?: unknown } }).error
        : null;
    const data = envelope ? envelope.detail : raw;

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

/**
 * Extract DRF serializer field errors (`{ field: ["msg"], ... }`) from a 400,
 * honoring the `{ error: { status_code, detail } }` envelope. Returns `{}` for
 * non-400s and for bodies that are a bare message (`{ detail: "…" }`) rather than
 * a field map, so callers can map the result straight onto form inputs. Each
 * field resolves to its first message; `non_field_errors` is included under that
 * key for the caller to surface as a general error.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (!isAxiosError(error) || error.response?.status !== 400) return {};

  const raw = error.response.data;
  const envelope =
    raw &&
    typeof raw === "object" &&
    "error" in raw &&
    typeof (raw as { error?: unknown }).error === "object" &&
    (raw as { error: unknown }).error !== null &&
    "detail" in (raw as { error: object }).error
      ? (raw as { error: { detail?: unknown } }).error
      : null;
  const data = envelope ? envelope.detail : raw;

  if (!data || typeof data !== "object") return {};
  // A bare `{ detail: "…" }` is a message, not a field map.
  if (typeof (data as Record<string, unknown>).detail === "string") return {};

  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
    if (Array.isArray(val) && typeof val[0] === "string") out[key] = val[0];
    else if (typeof val === "string") out[key] = val;
  }
  return out;
}
