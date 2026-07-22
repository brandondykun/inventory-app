import { Stack } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function LocationManagerScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Locations" }} />
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text tone="muted" className="text-center">
          Locations — coming soon.
        </Text>
      </View>
    </>
  );
}
