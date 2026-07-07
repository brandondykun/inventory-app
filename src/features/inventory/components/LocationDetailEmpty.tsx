import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** Shown when a unit has no items and no sub-units. */
export function LocationDetailEmpty({
  onAddItems,
  onCreateSubdivision,
}: {
  onAddItems: () => void;
  onCreateSubdivision: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-4 px-8 py-16">
      <Text variant="h3" className="text-center">
        Nothing here yet
      </Text>
      <Text tone="muted" className="text-center">
        Add items to this location, or divide it into sub-units to organize
        where things live.
      </Text>
      <View className="w-full max-w-xs gap-3">
        <Button label="Add items" variant="primary" onPress={onAddItems} />
        <Button
          label="Create a subdivision"
          variant="secondary"
          onPress={onCreateSubdivision}
        />
      </View>
    </View>
  );
}
