import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { ItemIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { OverviewItem } from "../types";

/** A container item (has sub-items). Tapping toggles its sub-item rows. */
export function KitRow({
  data,
  expanded,
  onToggle,
}: {
  data: OverviewItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  const colors = useThemeColors();
  const n = data.children.length;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className="flex-row items-center gap-3 bg-card px-4 py-3 active:opacity-70"
    >
      {/* Same tag tile as ItemRow so top-level rows stay aligned within a
          grouped card — a kit is still an item, just one with sub-items. */}
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
        <ItemIcon size={20} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold">
          {data.name}
        </Text>
        <Text variant="caption" tone="muted">
          {n} {n === 1 ? "sub-item" : "sub-items"} to track
        </Text>
      </View>
      {expanded ? (
        <ChevronUp size={18} color={colors.textMuted} />
      ) : (
        <ChevronDown size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}
