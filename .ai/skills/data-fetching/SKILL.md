---
name: data-fetching
description: >-
  Use whenever you read or write server/API data in this Expo app — loading a
  list/detail, calling an endpoint, mutating remote state, or caching/refetching.
  TanStack React Query (@tanstack/react-query) is the mandatory layer for all
  server state; do NOT hand-roll useEffect+useState fetching, axios-in-component
  calls, or store server data in Zustand/Context. Covers the shared queryClient,
  the api.ts → queries.ts/mutations.ts feature layering, query keys,
  invalidation, pagination (infinite lists + FlashList), and error handling.
  Invoke before adding any networked data, even if the user just says "fetch X"
  or "save Y."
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

## Paginated reads — `useInfiniteQuery` + FlashList

Any endpoint that returns the DRF page envelope
(`{ count, next, previous, results }` — the `Paginated<T>` type) is a paginated
read. Do **not** load a single page and map it (it silently truncates at the
page size); use `useInfiniteQuery` and render with **FlashList**
(`@shopify/flash-list`) so more pages load on scroll. Reference implementation:
`src/features/inventory` (`api.ts`, `queries.ts`, `(tab1)/index.tsx`).

**`api.ts`** — take a page number and pass `page` / `page_size`:

```ts
export const UNITS_PAGE_SIZE = 25;

export async function fetchInventoryUnits(orgId: string, page: number) {
  const { data } = await apiClient.get<Paginated<InventoryUnit>>(
    `/api/organizations/${orgId}/units/`,
    { params: { page, page_size: UNITS_PAGE_SIZE } },
  );
  return data;
}
```

**`queries.ts`** — advance the page while the envelope has a `next`, stop on the
last page. Same feature-namespaced key as a normal read:

```ts
export function useInventoryUnitsQuery(orgId: string | undefined) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.units(orgId ?? ""),
    queryFn: ({ pageParam }) => fetchInventoryUnits(orgId as string, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    enabled: !!orgId,
  });
}
```

**Component** — flatten `data.pages`, drive the list off `hasNextPage` /
`fetchNextPage` / `isFetchingNextPage`:

```tsx
const units = data?.pages.flatMap((p) => p.results) ?? [];
const totalCount = data?.pages[0]?.count ?? units.length; // total, not loaded

<FlashList
  data={units}
  keyExtractor={(item) => item.id}
  renderItem={({ item }) => <LocationCard {...item} />}
  onEndReached={() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }}
  onEndReachedThreshold={0.5}
  ListFooterComponent={isFetchingNextPage ? <Spinner /> : null}
/>;
```

- **FlashList v2** needs a height-bounded parent (`flex-1`); no
  `estimatedItemSize`. Pass `ListHeaderComponent` as a stable **element**
  (`<Header … />`), not an inline `() => <Header/>`, or a `TextInput` inside it
  loses focus on every keystroke. Put empty/loading/error UI in
  `ListEmptyComponent`, and reserve bottom room for the tab bar via
  `contentContainerStyle` (`paddingBottom: insets.bottom + …`).
- **Top-anchored lists must disable `maintainVisibleContentPosition`.**
  FlashList v2 turns it on by default: it anchors the currently-visible row and
  shifts the scroll offset when rows are inserted/reordered **above** it. On a
  top-anchored list (a `ListHeaderComponent` search box, newest/created item
  prepended, or a mutation that re-sorts), creating an item then scrolls the
  header off-screen and the list jumps down. Set
  `maintainVisibleContentPosition={{ disabled: true }}` so it stays pinned to the
  top. Both `UnitsOfMeasureScreen` and `ItemCatalogScreen` do this. (Leave it
  enabled only for genuinely bottom-anchored lists like a chat log.)
- Show `count` from the envelope for totals — `results.length` is only what's
  loaded so far.
- Client-side filtering (search) only sees loaded pages; if the endpoint has no
  `?search=`, say so and filter what's loaded (see the inventory screen).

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
- Paginated (`{ count, next, previous, results }`) endpoints use
  `useInfiniteQuery` + FlashList — never a single-page `useQuery` + `.map`.
- Writes invalidate the keys they affect.
- Errors shown via `getErrorMessage`.
