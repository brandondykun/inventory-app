import { Pressable, View } from "react-native";

import {
  BelowMinIcon,
  BelowParIcon,
  ExpiringIcon,
  ItemIcon,
} from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { OverviewItem } from "../types";
import {
  formatQty,
  formatShortDate,
  itemSubtitle,
} from "../screens/location-detail-rows";

/** A leaf item row: name + subtitle on the left, on-hand/par + uom on the right.
 *  Tappable when `onPress` is given (opens the item details modal). */
export function ItemRow({
  data,
  nested = false,
  onPress,
}: {
  data: OverviewItem;
  nested?: boolean;
  onPress?: () => void;
}) {
  const colors = useThemeColors();
  // Expiry gets its own segment so it renders alongside a below-min/below-par
  // status rather than being hidden by it. `subtitle` is the non-expiry
  // fallback (sku/description) shown only when there's no status.
  const expiry =
    data.tracks_expiration && data.nearest_expiration
      ? `Exp ${formatShortDate(data.nearest_expiration)}`
      : null;
  const subtitle = expiry ? null : itemSubtitle(data);
  const qty =
    data.par !== null
      ? `${formatQty(data.on_hand)}/${formatQty(data.par)}`
      : formatQty(data.on_hand);
  const className = `flex-row items-center gap-3 bg-card px-4 py-3 ${nested ? "pl-10" : ""}`;
  const Container = onPress ? Pressable : View;
  const pressProps = onPress
    ? {
        onPress,
        accessibilityRole: "button" as const,
        accessibilityLabel: `${data.name} details`,
        className: `${className} active:opacity-70`,
      }
    : { className };

  return (
    <Container {...pressProps}>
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
        {data.below_min || data.below_par || expiry || subtitle ? (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
            {expiry ? (
              <View className="flex-row items-center gap-1">
                <ExpiringIcon size={12} color={colors.textMuted} />
                <Text variant="caption" tone="muted">
                  {expiry}
                </Text>
              </View>
            ) : null}
            {data.below_min ? (
              <View className="flex-row items-center gap-1">
                <BelowMinIcon size={12} color={colors.error} />
                <Text variant="caption" tone="error" className="font-semibold">
                  min
                </Text>
              </View>
            ) : data.below_par ? (
              <View className="flex-row items-center gap-1">
                <BelowParIcon size={12} color={colors.warning} />
                <Text
                  variant="caption"
                  tone="warning"
                  className="font-semibold"
                >
                  par
                </Text>
              </View>
            ) : null}
            {subtitle && !data.below_min && !data.below_par ? (
              <Text variant="caption" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </View>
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
    </Container>
  );
}
