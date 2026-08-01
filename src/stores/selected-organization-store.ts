import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface SelectedOrganizationState {
  /**
   * The org the user last had active, or `null` before they've ever had one.
   * Only the **id** is stored — the organization itself is server state and
   * lives in the React Query cache, so persisting the object would give us a
   * second copy to keep fresh.
   *
   * A stored id is a *preference*, not a guarantee: the user may have been
   * removed from that org since. `resolveActiveOrganization` reconciles it
   * against the fetched list on every read.
   */
  selectedOrgId: string | null;
  setSelectedOrgId: (id: string | null) => void;
}

export const useSelectedOrganizationStore = create<SelectedOrganizationState>()(
  persist(
    (set) => ({
      selectedOrgId: null,
      setSelectedOrgId: (selectedOrgId) => set({ selectedOrgId }),
    }),
    {
      name: "selected-organization",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

// Hydration lifecycle as an external store — same approach as `useThemeSync`.
// `useSyncExternalStore` re-reads on every render, so there's no race between
// "already hydrated" and "hydrates later".
const subscribeHydration = (onChange: () => void) =>
  useSelectedOrganizationStore.persist.onFinishHydration(onChange);
const getHydrated = () => useSelectedOrganizationStore.persist.hasHydrated();
const getHydratedServer = () => false;

/**
 * Whether the persisted selection has been read back from storage yet.
 *
 * Matters because rehydration is async: until it finishes the store reports
 * `null`, which would resolve the active org to the first in the list — so a
 * consumer could fire org-scoped queries against the *wrong* org for a frame
 * and then re-fire. `useActiveOrganization` folds this into its `isPending`
 * instead.
 */
export function useSelectedOrganizationHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydration,
    getHydrated,
    getHydratedServer,
  );
}
