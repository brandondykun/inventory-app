import { View } from "react-native";

import { Text } from "@/components/ui/Text";

/** Big title + subtree roll-up line (unit type · N items · M below min · K below par). */
export function LocationDetailHeader({
  name,
  unitTypeName,
  itemCount,
  belowMinCount,
  belowParCount,
}: {
  name: string;
  unitTypeName: string | null;
  itemCount: number;
  belowMinCount: number;
  belowParCount: number;
}) {
  const meta = [
    unitTypeName,
    itemCount === 0
      ? "No items yet"
      : `${itemCount} ${itemCount === 1 ? "item" : "items"}`,
  ].filter(Boolean);
  return (
    <View className="gap-1 px-4 pb-3 pt-2">
      <Text variant="h1">{name}</Text>
      <Text variant="bodySmall" tone="muted">
        {meta.join(" · ")}
        {belowMinCount > 0 ? (
          <Text variant="bodySmall" tone="error" className="font-semibold">
            {` · ${belowMinCount} below min`}
          </Text>
        ) : null}
        {belowParCount > 0 ? (
          <Text variant="bodySmall" tone="warning" className="font-semibold">
            {` · ${belowParCount} below par`}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}
