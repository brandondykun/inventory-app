import { View } from "react-native";

import { BelowMinIcon, BelowParIcon, ItemIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { OverviewItem } from "../types";
import { formatQty, itemSubtitle } from "../screens/location-detail-rows";

/** A leaf item row: name + subtitle on the left, on-hand/par + uom on the right. */
export function ItemRow({
  data,
  nested = false,
}: {
  data: OverviewItem;
  nested?: boolean;
}) {
  const colors = useThemeColors();
  const subtitle = itemSubtitle(data);
  const qty =
    data.par !== null
      ? `${formatQty(data.on_hand)}/${formatQty(data.par)}`
      : formatQty(data.on_hand);
  return (
    <View
      className={`flex-row items-center gap-3 bg-card px-4 py-3 ${nested ? "pl-10" : ""}`}
    >
      {/* Top-level items carry a tag tile; nested sub-items stay indent-only so
          they read as belonging to their kit (matches the reference design). */}
      {nested ? null : (
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
          <ItemIcon size={20} color={colors.primary} />
        </View>
      )}
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold">
          {data.name}
        </Text>
        {data.below_min ? (
          <View className="flex-row items-center gap-1">
            <BelowMinIcon size={12} color={colors.error} />
            <Text variant="caption" tone="error" className="font-semibold">
              Below min
            </Text>
          </View>
        ) : data.below_par ? (
          <View className="flex-row items-center gap-1">
            <BelowParIcon size={12} color={colors.warning} />
            <Text variant="caption" tone="warning" className="font-semibold">
              Below par
            </Text>
          </View>
        ) : subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="items-end">
        <Text variant="body" className="font-semibold">
          {qty}
        </Text>
        {data.unit_of_measure ? (
          <Text variant="caption" tone="muted">
            {data.unit_of_measure.abbreviation}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
