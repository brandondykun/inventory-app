import { useLocalSearchParams, useRouter } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";

import { AddItemForm, type AddedItemSummary } from "../components/AddItemForm";

/**
 * Stock a location: add one item at a time, staying on-screen. Each successful
 * add appends to the "added this session" list below the form. "Done" returns
 * to the location, which refetches via the stock-adjustment invalidation.
 */
export function AddItemsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const [added, setAdded] = useState<AddedItemSummary[]>([]);

  const onDone = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6 gap-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View className="gap-1">
          <Text variant="h3">Add items</Text>
          {name ? (
            <Text tone="muted">Stocking {name}</Text>
          ) : (
            <Text tone="muted">Add items to this location.</Text>
          )}
        </View>

        <AddItemForm
          orgId={orgId}
          unitId={id}
          onAdded={(summary) => setAdded((prev) => [summary, ...prev])}
          onDone={onDone}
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
                      {entry.expirationDate
                        ? ` · exp ${entry.expirationDate}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
