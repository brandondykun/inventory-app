import { Platform } from "react-native";

import { apiClient } from "@/api/client";

import { clearTokens, getRefreshToken } from "./services/token-store";
import type {
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  UpdateProfilePayload,
  User,
} from "./types";

/** Email/password login. Returns tokens + user (mobile flow). */
export async function login(payload: LoginPayload): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>(
    "/api/auth/login/",
    payload,
  );
  return data;
}

/** Self-service registration. Returns the created user (no tokens). */
export async function register(payload: RegisterPayload): Promise<User> {
  const { data } = await apiClient.post<User>("/api/users/register/", payload);
  return data;
}

/** Fetch the currently authenticated user. */
export async function fetchMe(): Promise<User> {
  const { data } = await apiClient.get<User>("/api/users/me/");
  return data;
}

/** Update the current user's editable profile fields (name). */
export async function updateMe(
  payload: UpdateProfilePayload,
): Promise<User> {
  const { data } = await apiClient.patch<User>("/api/users/me/", payload);
  return data;
}

/**
 * Blacklist the refresh token on the server, then drop local tokens.
 * Local tokens are cleared even if the network call fails, so logout always
 * leaves the device signed out.
 *
 * Web and native deliver the refresh token differently:
 *   - **Web**: it's an HttpOnly cookie JS can't read, and the server's logout
 *     response is the only thing that can clear the auth cookies — so always
 *     call the endpoint (the server reads the refresh cookie itself). Skipping
 *     it would leave the still-valid access cookie in place and silently sign
 *     the user back in on the next load.
 *   - **Native**: send the stored refresh token in the body; nothing to call if
 *     we don't have one.
 */
export async function logout(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      await apiClient.post("/api/auth/logout/");
    } else {
      const refresh = await getRefreshToken();
      if (refresh) {
        await apiClient.post("/api/auth/logout/", { refresh });
      }
    }
  } finally {
    await clearTokens();
  }
}
