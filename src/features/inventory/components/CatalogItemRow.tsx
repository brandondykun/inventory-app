import { Pressable, View } from "react-native";

import { ExpiringIcon, ItemIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { Item } from "../types";

/**
 * A catalog item row for the item-catalog list: an item tile, the name, a
 * subtitle (SKU and/or an expiry badge), and the item's default unit on the
 * right. Tappable — opens the edit modal. No swipe actions (web-safe).
 */
export function CatalogItemRow({
  item,
  uomLabel,
  onPress,
}: {
  item: Item;
  uomLabel?: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const hasSubtitle = Boolean(item.sku) || item.tracks_expiration;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${item.name}`}
      onPress={onPress}
      className="flex-row items-center gap-3 bg-card px-4 py-3 active:opacity-70"
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
        <ItemIcon size={20} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold" numberOfLines={1}>
          {item.name}
        </Text>
        {hasSubtitle ? (
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
            {item.sku ? (
              <Text variant="caption" tone="muted">
                {item.sku}
              </Text>
            ) : null}
            {item.tracks_expiration ? (
              <View className="flex-row items-center gap-1">
                <ExpiringIcon size={12} color={colors.textMuted} />
                <Text variant="caption" tone="muted">
                  Expiry
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      {uomLabel ? (
        <Text variant="caption" tone="muted">
          {uomLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}
