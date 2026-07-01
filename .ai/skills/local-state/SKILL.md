---
name: local-state
description: >-
  Use whenever you need client-side state that outlives a component or is shared
  across screens in this Expo app — user preferences, UI/session flags, app
  settings, toggles, cross-screen selections. Zustand is the standard store for
  local/client state; create stores in src/stores. Do NOT reach for Redux or new
  Context providers for shared local state, and do NOT put server data here (that
  belongs in React Query). Covers store creation, selector usage, and the persist
  middleware. Invoke before adding any shared/global client state.
---

# Local state (Zustand)

Zustand is the standard for **client/local state that is shared or must persist**
across components — preferences, UI flags, session toggles, settings. Prefer it
over adding new Context providers or Redux for this kind of state. Stores live in
`src/stores/`. `src/stores/theme-store.ts` is the reference.

## Know which tool owns the state

Pick the right home before writing a store — Zustand is only one of three:

- **Server data** (anything from the API) → **React Query**, never Zustand. Don't
  cache API responses in a store; you'll fight staleness. See **data-fetching**.
- **Form input state** → **React Hook Form**, never Zustand. See **forms**.
- **Local/client state** (preferences, UI flags, cross-screen selections) →
  **Zustand**.
- **Truly local to one component** → plain `useState`; a store is overkill.

## Creating a store

Type the state, keep actions inside the store, and expose a `useXStore` hook.

```ts
import { create } from "zustand";

interface CounterState {
  count: number;
  increment: () => void;
  reset: () => void;
}

export const useCounterStore = create<CounterState>()((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
  reset: () => set({ count: 0 }),
}));
```

- Co-locate actions with the state they mutate; update via `set` (use the
  functional form when the next value depends on the previous).
- One store per concern — small and focused beats one global mega-store.

## Read with selectors

Subscribe to the **slice** you use, not the whole store, so components only
re-render when that slice changes:

```tsx
const count = useCounterStore((s) => s.count);
const increment = useCounterStore((s) => s.increment);
```

Avoid `const store = useCounterStore()` (no selector) — it re-renders on every
change.

## Persisting state

Wrap the store in the `persist` middleware with `AsyncStorage` for preferences
that should survive app restarts (the pattern in `theme-store.ts`):

```ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      /* state + actions */
    }),
    { name: "settings", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
```

- Persistence is **async**: on first render the store holds its defaults until
  rehydration finishes. If a flash of the default would be wrong (like theme),
  gate UI on hydration — see `useThemeSync`'s use of `persist.onFinishHydration`
  / `persist.hasHydrated()`.
- For small secrets (tokens) use the secure wrapper in `src/lib/secure-storage.ts`
  instead of AsyncStorage.

## Checklist

- State is genuinely client-side and shared/persistent (not server data or form state).
- Store typed, in `src/stores/`, actions co-located, one concern per store.
- Components read via selectors, not the whole store.
- Persisted stores use `persist` + `AsyncStorage`; UI gates on hydration if needed.
