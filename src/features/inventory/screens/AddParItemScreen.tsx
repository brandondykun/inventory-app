import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  FLOATING_CLOSE_CLEARANCE,
  FloatingCloseButton,
} from "@/components/ui/FloatingCloseButton";
import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { Text } from "@/components/ui/Text";
import { ModalToastOutlet } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";

import {
  AddParLineForm,
  type AddedParLineSummary,
} from "../components/AddParLineForm";

/**
 * Add items to a unit's par template, one at a time, staying on-screen. Each
 * successful add appends to the "added this session" list. "Done" returns to the
 * manager, which refetches via the create-line invalidation.
 */
export function AddParItemScreen() {
  const { id, name } = useLocalSearchParams<{
    id: string;
    name?: string;
  }>();
  const colors = useThemeColors();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const [added, setAdded] = useState<AddedParLineSummary[]>([]);

  const onDone = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  // Presented as a native full-screen modal (see the tab1 layout), so give it its
  // own gesture root + sheet provider — otherwise the form's item/unit picker
  // sheets would render behind the modal — and a header close button, since a
  // modal has no back button.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <View className="flex-1 bg-background">
          <Stack.Screen
            options={{
              headerLeft: () => <ModalCloseButton onPress={onDone} />,
            }}
          />
          <ScrollView
            className="flex-1"
            contentContainerClassName="flex-grow px-6 pb-8 pt-6 gap-6"
            contentContainerStyle={{ paddingBottom: FLOATING_CLOSE_CLEARANCE }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <View className="gap-1">
              <Text variant="h3">Add to par template</Text>
              {name ? (
                <Text tone="muted">The ideal list for {name}</Text>
              ) : (
                <Text tone="muted">
                  Set the target quantities for this location.
                </Text>
              )}
            </View>

            <AddParLineForm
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
                          par {entry.par}
                          {entry.min ? ` · min ${entry.min}` : ""}
                          {entry.unitAbbreviation
                            ? ` · ${entry.unitAbbreviation}`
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
