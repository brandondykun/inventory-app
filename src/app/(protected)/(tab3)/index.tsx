import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

export default function Tab3Screen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text variant="overline" tone="primary">
          Tab 3
        </Text>
        <Text variant="h2">Tab 3</Text>
        <Text tone="muted" className="text-center">
          This tab is ready for its own stack of screens. Add screens to the
          `(tab3)` group and push to them from here.
        </Text>
      </View>
    </SafeAreaView>
  );
}
