import { Stack } from "expo-router";

import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Stack for the Organization tab. Header colors are set at the navigator level (mirrors
 * the Inventory tab and the root Stack) so pushed screens get a themed native
 * header and back button without a first-frame flash.
 */
export default function Tab2Layout() {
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
      <Stack.Screen name="index" options={{ title: "Organization" }} />
      <Stack.Screen name="alerts/[alertId]" options={{ title: "Alert" }} />
      <Stack.Screen
        name="item-catalog/[itemId]"
        // fullScreenModal (not the pageSheet "modal"): matches the item screen in
        // the Inventory tab and avoids the pageSheet swipe-dismiss fighting inner
        // scrolling. The close (X) lives here so it covers every render branch
        // (loading / error / form); the screen owns the "Save" headerRight.
        options={{
          title: "Edit item",
          presentation: "fullScreenModal",
          headerLeft: () => <ModalCloseButton />,
        }}
      />
    </Stack>
  );
}
