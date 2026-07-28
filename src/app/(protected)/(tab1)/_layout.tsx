import { Stack, useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { Pressable } from "react-native";

import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";

/**
 * Stack for the Inventory tab. Screens pushed here (location detail, create)
 * keep the tab bar visible and get the native header — including its back
 * button — from this navigator.
 *
 * Header colors are set at the navigator level (not per-screen) so they're on
 * the route descriptor before the push transition runs; setting them from
 * inside a screen flashes the default light header for a frame. Mirrors the
 * root Stack in `src/app/_layout.tsx`.
 */
export default function Tab1Layout() {
  const colors = useThemeColors();

  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: "minimal",
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.textMain },
        // No bottom hairline under any header in this stack.
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "Inventory",
          headerRight: () => <AddLocationButton />,
        }}
      />
      <Stack.Screen name="locations/[id]" options={{ title: "Location" }} />
      <Stack.Screen
        name="locations/create"
        options={{ title: "Add location" }}
      />
      <Stack.Screen
        name="locations/create-subdivision"
        // fullScreenModal — the form's unit-type picker sheets need to sit above
        // the modal (see the screen's own provider). Close via the header X.
        options={{ title: "New subdivision", presentation: "fullScreenModal" }}
      />
      <Stack.Screen
        name="locations/edit"
        // fullScreenModal — same rationale as create-subdivision: the form's
        // unit-type picker sheets need to sit above the modal. The close (X)
        // lives here so it's on the route descriptor before the transition
        // runs; the screen overrides the title for sub-units.
        options={{
          title: "Edit location",
          presentation: "fullScreenModal",
          headerLeft: () => <ModalCloseButton />,
        }}
      />
      <Stack.Screen
        name="locations/add-items"
        // fullScreenModal — same rationale as the item screen below: avoids the
        // pageSheet swipe-dismiss fighting the form's bottom sheets. Close via
        // the header X / Done.
        options={{ title: "Add items", presentation: "fullScreenModal" }}
      />
      <Stack.Screen
        name="locations/create-par-template"
        // fullScreenModal. The close button lives here (not in the screen) so it
        // covers every render branch — loading / error / empty-state / manager —
        // while those sub-screens keep setting their own headerRight ("Save").
        options={{
          title: "Par template",
          presentation: "fullScreenModal",
          headerLeft: () => <ModalCloseButton />,
        }}
      />
      <Stack.Screen
        name="locations/add-par-item"
        // fullScreenModal — the form's item/unit picker sheets need to sit above
        // the modal (see the screen's own provider). Close via the header X.
        options={{ title: "Add par item", presentation: "fullScreenModal" }}
      />
      <Stack.Screen
        name="locations/items/[itemId]"
        // fullScreenModal (not the pageSheet "modal"): the pageSheet's native
        // swipe-to-dismiss couples to any scroll view inside it, so dragging a
        // scrollable bottom sheet down nudged/closed the screen behind it. A
        // full-screen modal has no such gesture, so sheets drag freely; close
        // this screen via the header X button.
        options={{ title: "Item", presentation: "fullScreenModal" }}
      />
    </Stack>
  );
}

/** Header action that gate-checks, then opens the create-location screen. */
function AddLocationButton() {
  const colors = useThemeColors();
  const router = useRouter();
  const { guard } = useSubscriptionGate();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add location"
      hitSlop={8}
      className="p-1 active:opacity-60"
      onPress={() =>
        guard("locations", () => router.push("/locations/create"))
      }
    >
      <Plus size={24} color={colors.primary} />
    </Pressable>
  );
}
