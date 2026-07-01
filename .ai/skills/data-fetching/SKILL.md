---
name: data-fetching
description: >-
  Use whenever you read or write server/API data in this Expo app — loading a
  list/detail, calling an endpoint, mutating remote state, or caching/refetching.
  TanStack React Query (@tanstack/react-query) is the mandatory layer for all
  server state; do NOT hand-roll useEffect+useState fetching, axios-in-component
  calls, or store server data in Zustand/Context. Covers the shared queryClient,
  the api.ts → queries.ts/mutations.ts feature layering, query keys,
  invalidation, and error handling. Invoke before adding any networked data,
  even if the user just says "fetch X" or "save Y."
---

# Data fetching (TanStack React Query)

All **server state** goes through React Query. It owns caching, dedupe,
background refetch, loading/error flags, and retries — so components never juggle
`useEffect` + `useState` fetch logic, and server data never lives in Zustand or
Context. (Local UI state → **local-state** skill; form state → **forms** skill.)

## Layering — keep transport, cache, and UI separate

The auth feature is the reference. Mirror this in every feature:

1. **`src/api/client.ts`** — the shared axios `apiClient` (base URL, auth
   interceptor). Never call `axios` directly in a component or hook.
2. **`<feature>/api.ts`** — plain `async` functions, one per endpoint, that call
   `apiClient` and return typed data. No React here. See
   `src/features/auth/api.ts` (`login`, `fetchMe`, …).
3. **`<feature>/queries.ts`** / **`<feature>/mutations.ts`** — thin hooks that
   wrap those functions in `useQuery` / `useMutation`. See
   `src/features/auth/mutations.ts`.
4. **Components** — consume the hooks; read `data`, `isPending`, `isError`.

This split keeps endpoints testable, hooks reusable, and components dumb.

## Reads — `useQuery`

```tsx
// features/profile/queries.ts
import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "@/features/auth/api";

export const authKeys = {
  me: ["auth", "me"] as const,
};

export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: fetchMe,
  });
}
```

- **Query keys are structured arrays**, namespaced by feature
  (`["auth", "me"]`, `["posts", "list", filters]`). Export a `keys` object per
  feature so reads and invalidations reference the same source.
- Don't pass try/catch'd values — let the `queryFn` throw; React Query surfaces
  it on `error`.

## Writes — `useMutation`

```tsx
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) => updateProfile(input),
    // Refetch anything that depends on this data after a successful write.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me }),
  });
}
```

- Invalidate (or `setQueryData`) affected keys in `onSuccess` so the UI reflects
  writes without a manual refetch.
- On sign-out, clear the cache: `queryClient.clear()` (see `useLogoutMutation`),
  so the next session never sees stale server state.
- Components submit via `mutate` / `mutateAsync` and gate UI on `isPending`.

## Client config & errors

- The shared client lives in `src/lib/query-client.ts` and is provided once at
  the root (`QueryClientProvider` in `src/app/_layout.tsx`). Tune global defaults
  there — current defaults are mobile-tuned (`staleTime: 30s`, `retry: 1`,
  mutations `retry: 0`). Override per-hook only when a case genuinely differs.
- Render errors with `getErrorMessage(error)` from `src/lib/api-error.ts`, which
  already understands the DRF error shapes — don't re-parse `error.response`.
- 401 refresh is handled by the axios auth interceptor, not in queries.

## Checklist

- Server data fetched/mutated **only** through a React Query hook.
- Endpoint function lives in `<feature>/api.ts`; hook in `queries.ts`/`mutations.ts`.
- Structured, feature-namespaced query key from a shared `keys` object.
- Writes invalidate the keys they affect.
- Errors shown via `getErrorMessage`.
