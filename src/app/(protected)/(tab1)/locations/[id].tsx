import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function LocationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="h2" className="text-center">
        Location details
      </Text>
      <Text tone="muted" className="text-center">
        Detail screen coming soon.
      </Text>
      <Text variant="caption" tone="muted" className="text-center">
        ID: {id}
      </Text>
    </View>
  );
}
