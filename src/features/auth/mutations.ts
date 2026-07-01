import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "./context/AuthContext";

import type { LoginInput, RegisterInput } from "./schemas";

/**
 * Auth mutations wrap the session actions from `AuthContext` so screens get a
 * consistent React Query lifecycle (`isPending`, `error`, `mutateAsync`). The
 * context still owns token persistence and the `signedIn`/`signedOut` state
 * that drives routing.
 */

export function useLoginMutation() {
  const { login } = useAuth();
  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
  });
}

export function useRegisterMutation() {
  const { register } = useAuth();
  return useMutation({
    // `confirmPassword` is client-only; don't send it to the API.
    mutationFn: ({
      confirmPassword: _confirmPassword,
      ...payload
    }: RegisterInput) => register(payload),
  });
}

export function useLogoutMutation() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => logout(),
    // Drop any cached server state belonging to the previous session.
    onSettled: () => queryClient.clear(),
  });
}
