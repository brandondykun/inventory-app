import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { Text } from "@/components/ui/Text";
import { ModalToastOutlet } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";

import { AddItemForm, type AddedItemSummary } from "../components/AddItemForm";

/**
 * Stock a location: add one item at a time, staying on-screen. Each successful
 * add appends to the "added this session" list below the form. "Done" (or the
 * header close button) returns to the location, which refetches via the
 * stock-adjustment invalidation.
 */
export function AddItemsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const colors = useThemeColors();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const [added, setAdded] = useState<AddedItemSummary[]>([]);

  const onDone = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  // This screen is presented as a native modal (see the tab1 layout). A native
  // modal is its own view controller above the app root, so the root-level
  // BottomSheetModalProvider's portal — and its gesture root — don't reach into
  // it: the form's pickers (item, unit, expiration + their create sheets) would
  // render *behind* the modal. Give the modal its own gesture root + sheet
  // provider so every sheet surfaces on top of this screen.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen
            options={{
              headerLeft: () => (
                <Pressable
                  onPress={onDone}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  className="active:opacity-60"
                >
                  <X size={24} color={colors.textMain} />
                </Pressable>
              ),
            }}
          />

          <ScrollView
            className="flex-1"
            contentContainerClassName="flex-grow px-6 pb-8 pt-6 gap-6"
            contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            {/* No "Add items" heading — the nav header already carries that title. The
                location name is not in the nav title, so it stays as one muted line. */}
            <Text tone="muted">
              {name ? `Stocking ${name}` : "Add items to this location."}
            </Text>

            <AddItemForm
              orgId={orgId}
              unitId={id}
              onAdded={(summary) => setAdded((prev) => [summary, ...prev])}
            />

            {added.length > 0 ? (
              <View className="gap-2">
                <Text variant="overline" tone="muted" className="px-1">
                  Added this session ({added.length})
                </Text>
                <View className="gap-2">
                  {added.map((entry) => (
                    <View
                      key={entry.key}
                      className="flex-row items-center gap-3 rounded-brand-card border border-border bg-card px-4 py-3"
                    >
                      <CheckCircle2 size={18} color={colors.primary} />
                      <View className="flex-1">
                        <Text className="font-semibold" numberOfLines={1}>
                          {entry.itemName}
                        </Text>
                        <Text variant="bodySmall" tone="muted">
                          {entry.quantity} {entry.unitAbbreviation}
                          {entry.expirationDate ? ` · exp ${entry.expirationDate}` : ""}
                          {entry.par
                            ? ` · par ${entry.par}${entry.min ? ` / min ${entry.min}` : ""}`
                            : ""}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <FloatingCloseButton label="Done" onPress={onDone} />

          <ModalToastOutlet />
        </View>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
