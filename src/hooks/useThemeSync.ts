import { colorScheme } from "nativewind";
import { useEffect, useSyncExternalStore } from "react";

import { useThemeStore } from "@/stores/theme-store";

// Subscribe to the persist middleware's hydration lifecycle as an external
// store. `useSyncExternalStore` reads the current value on every render, so
// there's no race between "already hydrated" and "hydrates later".
const subscribeHydration = (onChange: () => void) =>
  useThemeStore.persist.onFinishHydration(onChange);
const getHydrated = () => useThemeStore.persist.hasHydrated();
const getHydratedServer = () => false;

/**
 * Applies the persisted theme preference to NativeWind and reports when the
 * store has finished rehydrating from storage.
 *
 * Persistence is async, so on the first render the store still holds its
 * default. Callers can keep the splash screen up until `hydrated` is true to
 * avoid a flash of the wrong theme.
 */
export function useThemeSync(): { hydrated: boolean } {
  const theme = useThemeStore((state) => state.theme);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getHydrated,
    getHydratedServer,
  );

  useEffect(() => {
    colorScheme.set(theme);
  }, [theme]);

  return { hydrated };
}
