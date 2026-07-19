import { TriangleAlert } from "lucide-react-native";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { alertSegments, hasAlerts } from "../alert-summary";
import type { AlertSummary } from "../types";
import { UsageBar } from "./UsageBar";

interface AlertsSummaryCardProps {
  summary: AlertSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onPress: () => void;
}

/** Dashboard card summarizing the org's open inventory alerts. */
export function AlertsSummaryCard({
  summary,
  isPending,
  isError,
  onPress,
}: AlertsSummaryCardProps) {
  const colors = useThemeColors();

  // Category → color. Expiring shares the amber warning tone with below-par per
  // the approved design; the labeled chips disambiguate the two.
  const segmentColor: Record<string, string> = {
    out_of_stock: colors.error,
    below_par: colors.warning,
    expiring_soon: colors.warning,
  };

  function renderBody() {
    if (isPending) {
      return (
        <View className="h-20 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      );
    }
    if (isError || !summary) {
      return <Text tone="muted">Couldn’t load alerts right now.</Text>;
    }
    if (!hasAlerts(summary)) {
      return (
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-success-soft">
            <TriangleAlert size={22} color={colors.success} />
          </View>
          <View className="flex-1">
            <Text variant="title">No alerts need attention</Text>
            <Text variant="bodySmall" tone="muted">
              Everything’s in good shape.
            </Text>
          </View>
        </View>
      );
    }

    const segments = alertSegments(summary);
    const locations = summary.locations_affected_count;
    return (
      <View className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-error-soft">
            <TriangleAlert size={22} color={colors.error} />
          </View>
          <View className="flex-1">
            <View className="flex-row flex-wrap items-baseline gap-1.5">
              <Text variant="h3">{summary.total_count}</Text>
              <Text variant="title">alerts need attention</Text>
            </View>
            <Text variant="bodySmall" tone="muted">
              Across {locations} {locations === 1 ? "location" : "locations"}
            </Text>
          </View>
        </View>
        <UsageBar
          segments={segments.map((s) => ({
            fraction: s.fraction,
            color: segmentColor[s.key],
          }))}
        />
        <View className="flex-row flex-wrap gap-x-4 gap-y-1">
          {segments.map((s) => (
            <View key={s.key} className="flex-row items-center gap-1.5">
              <View
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: segmentColor[s.key] }}
              />
              <Text variant="label">{s.count}</Text>
              <Text variant="bodySmall" tone="muted">
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="View alerts"
      className="rounded-brand-card border border-border bg-card p-4 active:opacity-70"
    >
      {renderBody()}
    </Pressable>
  );
}
