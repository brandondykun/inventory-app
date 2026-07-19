import { Stack } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function UnitsOfMeasureScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Units of measure" }} />
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text tone="muted" className="text-center">
          Units of measure — coming soon.
        </Text>
      </View>
    </>
  );
}
