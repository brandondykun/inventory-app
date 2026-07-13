import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Stack for the Profile tab. Header colors are set at the navigator level
 * (mirrors the Inventory tab and the root Stack) so pushed screens get a themed
 * native header and back button without a first-frame flash.
 */
export default function Tab3Layout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: "minimal",
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.textMain,
        headerTitleStyle: { color: colors.textMain },
        // No bottom hairline under any header in this stack.
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: "Profile" }} />
      <Stack.Screen name="edit-profile" options={{ title: "Edit profile" }} />
    </Stack>
  );
}
