import { ThemeProvider } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";

import { useNavigationTheme } from "@/hooks/useNavigationTheme";

/**
 * Native tab bar for the signed-in area (SDK 56 `NativeTabs` — a real
 * UITabBar on iOS / BottomNavigationView on Android). It adapts to light/dark
 * automatically, so there's no manual theming here.
 *
 * Each tab is its own route group (`(tab1)`, `(tab2)`, `(tab3)`) with a nested
 * `Stack`, so a tab can grow from a single screen to many without touching this
 * file — drop a new screen into the group and push to it from within the tab.
 *
 * Icons use SF Symbols on iOS (`sf`) and Material symbols on Android (`md`),
 * both resolved natively (no icon font / extra dependency required).
 */
export default function ProtectedTabsLayout() {
  // Native tabs switch at the native layer; without a ThemeProvider around them
  // the tab container paints React Navigation's default (light) background for a
  // frame on switch, which shows as a background flash (dark/black in dark mode).
  // Sync the navigator to the active scheme/tokens so the gap is already themed.
  // The root Stack's provider does not reach this navigator. See SDK 56 docs:
  // https://docs.expo.dev/router/advanced/native-tabs/ ("white background flash").
  const navTheme = useNavigationTheme();

  return (
    <ThemeProvider value={navTheme}>
      <NativeTabs>
        <NativeTabs.Trigger name="(tab1)">
          <NativeTabs.Trigger.Icon sf="archivebox" md="inventory_2" />
          <NativeTabs.Trigger.Label>Inventory</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="(tab2)">
          <NativeTabs.Trigger.Icon sf="person.2" md="group" />
          <NativeTabs.Trigger.Label>Organization</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="(tab3)">
          <NativeTabs.Trigger.Icon
            sf="person.crop.circle"
            md="account_circle"
          />
          <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
