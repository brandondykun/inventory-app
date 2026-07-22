import { Stack } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function ItemCatalogScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Catalog" }} />
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text tone="muted" className="text-center">
          Catalog — coming soon.
        </Text>
      </View>
    </>
  );
}
