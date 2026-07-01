import { QueryClient } from "@tanstack/react-query";

/**
 * Shared React Query client. Defaults are tuned for mobile: don't refetch on
 * every screen focus, keep data fresh for a short window, and retry transient
 * failures once. The auth interceptor already handles 401s, so retrying here is
 * only for network blips.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});
