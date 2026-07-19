import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { PlanIcon } from "@/components/icons";
import { HIGHLIGHT_SURFACE } from "@/components/ui/Callout";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

interface CurrentPlanCardProps {
  planName: string | undefined;
  onPress: () => void;
}

/** Highlighted card showing the org's current plan; taps to plan management. */
export function CurrentPlanCard({ planName, onPress }: CurrentPlanCardProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Manage plan"
      className={`flex-row items-center gap-3 rounded-brand-card border p-4 active:opacity-70 ${HIGHLIGHT_SURFACE}`}
    >
      <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-primary-muted">
        <PlanIcon size={22} color={colors.primary} />
      </View>
      <View className="flex-1">
        <Text variant="overline" tone="muted">
          Current plan
        </Text>
        <Text variant="title">{planName ?? "—"}</Text>
      </View>
      <View className="flex-row items-center gap-1">
        <Text variant="label" tone="primary">
          Manage plan
        </Text>
        <ChevronRight size={18} color={colors.primary} />
      </View>
    </Pressable>
  );
}
