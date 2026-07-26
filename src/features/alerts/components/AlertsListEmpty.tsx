import { ActivityIndicator, useWindowDimensions, View } from "react-native";

import { AtParIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface AlertsListEmptyProps {
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
}

/**
 * The FlashList `ListEmptyComponent` for alerts: covers loading, error, and the
 * "all clear" state. Alerts are system-raised, so an empty list is good news —
 * no create prompt, just reassurance.
 */
export function AlertsListEmpty({
  isPending,
  isError,
  errorMessage,
  onRetry,
}: AlertsListEmptyProps) {
  const colors = useThemeColors();
  // Fill most of the viewport so the empty/loading states sit centered rather
  // than crowding under the list header.
  const { height } = useWindowDimensions();
  const minHeight = Math.max(320, height * 0.55);

  if (isPending) {
    return (
      <View style={{ minHeight }} className="items-center justify-center">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={{ minHeight }} className="items-center justify-center gap-4">
        <Text tone="muted" className="text-center">
          {errorMessage}
        </Text>
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </View>
    );
  }

  return (
    <View
      style={{ minHeight }}
      className="items-center justify-center gap-4 px-6"
    >
      <View className="h-16 w-16 items-center justify-center rounded-full bg-success-soft">
        <AtParIcon size={30} color={colors.success} />
      </View>
      <Text variant="title" className="text-center">
        All clear
      </Text>
      <Text tone="muted" className="text-center">
        No active alerts. Low-stock and expiring items will show up here.
      </Text>
    </View>
  );
}
