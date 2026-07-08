import { Stack, useLocalSearchParams } from "expo-router";
import { ListChecks } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Placeholder for the par-template builder, scoped to one unit/sub-unit. The
 * real flow (target quantities per item) isn't built yet; this screen exists so
 * the entry points can navigate somewhere concrete instead of a toast.
 */
export function CreateParTemplateScreen() {
  const { name } = useLocalSearchParams<{ id: string; name: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Create par template" }} />
      <View
        className="flex-1 items-center justify-center gap-4 px-8"
        style={{ paddingBottom: insets.bottom + 24 }}
      >
        <View className="h-20 w-20 items-center justify-center rounded-2xl bg-primary-soft">
          <ListChecks size={32} color={colors.primary} />
        </View>
        <View className="gap-1.5">
          <Text variant="h4" className="text-center">
            Par templates are coming soon
          </Text>
          <Text tone="muted" className="text-center">
            {name
              ? `You'll be able to set target quantities for everything that belongs in ${name}, and we'll flag anything running low during counts.`
              : "You'll be able to set target quantities for this location, and we'll flag anything running low during counts."}
          </Text>
        </View>
      </View>
    </View>
  );
}
