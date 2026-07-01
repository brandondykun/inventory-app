import { Stack } from "expo-router";

/**
 * Stack for Tab 1. Add more screens to the `(tab1)` group and they'll push on
 * top of `index` while keeping the tab bar visible.
 */
export default function Tab1Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
