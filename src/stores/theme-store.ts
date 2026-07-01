import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * `system` follows the device appearance; `light`/`dark` force a scheme.
 * This is the user's *preference* — the active scheme is applied to NativeWind
 * separately (see `useThemeSync`).
 */
export type ThemePreference = "light" | "dark" | "system";

interface ThemeState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: "theme-preference",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
