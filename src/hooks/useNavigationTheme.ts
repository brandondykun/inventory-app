import { DefaultTheme } from "expo-router";
import { useColorScheme } from "nativewind";

import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Builds a React Navigation theme synced to the app's design tokens and the
 * in-app (NativeWind) color scheme.
 *
 * Wrap navigators with a `<ThemeProvider value={useNavigationTheme()}>` so the
 * native header/card/tab backgrounds are already the right color on the first
 * frame. Without it, navigators fall back to React Navigation's built-in light
 * `DefaultTheme`, which flashes through for a frame — as a light header/card on
 * a stack push, or (per the SDK 56 native-tabs docs) as a background flash when
 * switching `NativeTabs`. Every navigator that can show that gap needs a provider
 * in scope; one at the root Stack does not cover the tabs navigator below it.
 */
export function useNavigationTheme() {
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();

  return {
    ...DefaultTheme,
    dark: colorScheme === "dark",
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.textMain,
      border: colors.border,
      notification: colors.primary,
    },
  };
}
