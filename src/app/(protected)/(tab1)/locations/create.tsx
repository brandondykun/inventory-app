import { View } from "react-native";

import { Text } from "@/components/ui/Text";

export default function CreateLocationScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background px-6">
      <Text variant="h2" className="text-center">
        Add a location
      </Text>
      <Text tone="muted" className="text-center">
        The create-location form is coming soon.
      </Text>
    </View>
  );
}
