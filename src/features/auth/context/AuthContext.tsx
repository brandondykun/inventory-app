import { useQueryClient } from "@tanstack/react-query";
import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";

import { isAuthError } from "@/lib/api-error";

import * as authApi from "../api";
import {
  installAuthInterceptors,
  refreshAccessToken,
  setOnSessionExpired,
} from "../services/auth-interceptor";
import {
  clearTokens,
  getRefreshToken,
  setTokens,
} from "../services/token-store";
import type { LoginPayload, RegisterPayload, User } from "../types";

// Wire the auth behavior onto the shared HTTP client as soon as this feature is
// loaded — before any request is made.
installAuthInterceptors();

// On web both JWTs live in HttpOnly cookies the server manages, so there are no
// tokens for JS to read/persist; on native we store them ourselves. This flag
// switches the few places where the two flows genuinely differ.
const IS_WEB = Platform.OS === "web";

/**
 * `loading`  — restoring a session on app start; show a splash/spinner.
 * `signedIn` — a valid user is present.
 * `signedOut`— no session.
 */
type AuthStatus = "loading" | "signedIn" | "signedOut";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  updateProfile: (payload: {
    first_name: string;
    last_name: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const queryClient = useQueryClient();

  // Restore a session from the persisted refresh token on cold start.
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        let me: User;

        if (IS_WEB) {
          // The access cookie (if any) is sent automatically; a 401 makes the
          // interceptor refresh from the refresh cookie and retry. Nothing to
          // read or store here — just ask who we are.
          me = await authApi.fetchMe();
        } else {
          const refresh = await getRefreshToken();
          if (!refresh) {
            if (active) setStatus("signedOut");
            return;
          }

          // Exchange the stored refresh token for a fresh access token, then
          // load the user. Reuse the interceptor's own interceptor-free refresh
          // (it sets the access token and rotates the stored refresh token) so a
          // 401 here can't re-enter the response interceptor and refresh twice.
          await refreshAccessToken();
          me = await authApi.fetchMe();
        }

        if (!active) return;
        setUser(me);
        setStatus("signedIn");
      } catch (error) {
        // Only a real auth rejection means the persisted session is dead and
        // should be wiped. A transient failure (offline cold start, server
        // hiccup, timeout) must keep the refresh token so a later launch can
        // restore the session — otherwise one network blip logs the user out
        // for good.
        if (isAuthError(error)) {
          await clearTokens();
        }
        if (active) setStatus("signedOut");
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Let the axios interceptor force a sign-out when a refresh ultimately fails.
  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      setStatus("signedOut");
      // Drop any cached server state belonging to the expired session — same
      // reason `useLogoutMutation` clears on manual logout. Without this, a
      // stale org `count` (or other per-user data) can survive into the next
      // user's session on this device and briefly route them to the wrong
      // screen before the refetch corrects it.
      queryClient.clear();
    });
    return () => setOnSessionExpired(() => {});
  }, [queryClient]);

  async function login(payload: LoginPayload) {
    const response = await authApi.login(payload);
    // Native: persist the tokens from the body. Web: the server already set the
    // HttpOnly cookies, and the body carries only the user — nothing to store.
    if (!IS_WEB) {
      await setTokens(response.access, response.refresh);
    }
    setUser(response.user);
    setStatus("signedIn");
  }

  async function register(payload: RegisterPayload) {
    await authApi.register(payload);
    // Email verification defaults to "optional" on the backend, so the new
    // account can sign in immediately.
    await login({ email: payload.email, password: payload.password });
  }

  async function updateProfile(payload: {
    first_name: string;
    last_name: string;
  }) {
    const updated = await authApi.updateMe(payload);
    setUser(updated);
  }

  async function logout() {
    await authApi.logout();
    setUser(null);
    setStatus("signedOut");
  }

  return (
    <AuthContext
      value={{ status, user, login, register, updateProfile, logout }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
