import { Stack } from "expo-router";

/**
 * Stack for Tab 2. Add more screens to the `(tab2)` group and they'll push on
 * top of `index` while keeping the tab bar visible.
 */
export default function Tab2Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
