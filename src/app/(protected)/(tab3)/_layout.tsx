import { Stack } from "expo-router";

/**
 * Stack for Tab 3. Add more screens to the `(tab3)` group and they'll push on
 * top of `index` while keeping the tab bar visible.
 */
export default function Tab3Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
