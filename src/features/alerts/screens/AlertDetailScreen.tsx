import { Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

/**
 * Placeholder alert detail screen. Reads the `alertId` route param (proving the
 * list → detail navigation) and shows a coming-soon message; the real detail
 * view (fetching the single alert) is a follow-up.
 */
export function AlertDetailScreen() {
  const { alertId } = useLocalSearchParams<{ alertId: string }>();

  return (
    <>
      <Stack.Screen options={{ title: "Alert" }} />
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text tone="muted" className="text-center">
          Alert details — coming soon.
        </Text>
        <Text variant="caption" tone="muted" className="mt-2 text-center">
          {alertId}
        </Text>
      </View>
    </>
  );
}
