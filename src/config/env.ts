import { Platform } from "react-native";

/**
 * Runtime configuration.
 *
 * The API base URL is read from the `EXPO_PUBLIC_API_URL` environment variable
 * (inlined at build time by Expo). Set it in a `.env` file at the project root,
 * e.g.
 *
 *   EXPO_PUBLIC_API_URL=http://localhost:8000
 *
 * Device/emulator gotchas when pointing at a DRF server on your machine:
 *   - iOS simulator:      http://localhost:8000
 *   - Android emulator:   http://10.0.2.2:8000
 *   - Physical device:    http://<your-LAN-IP>:8000
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

/**
 * Selects the backend's token-delivery mode per platform:
 *
 * - **Native** sends `X-Client-Type: mobile`, so the backend returns the JWTs in
 *   the response body for Bearer-header use and reads the refresh token from the
 *   request body.
 * - **Web** sends *no* header (the backend default), so the backend keeps BOTH
 *   tokens in HttpOnly cookies. JavaScript never touches a token on web — the
 *   browser sends the access cookie automatically and the refresh token stays
 *   out of reach of XSS.
 */
export const CLIENT_TYPE_HEADER: Record<string, string> =
  Platform.OS === "web" ? {} : { "X-Client-Type": "mobile" };
