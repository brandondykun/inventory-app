import { Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";

import {
  AddItemIcon,
  AddSubunitIcon,
  ItemIcon,
  ParTemplateIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Shown when a unit has no items and no sub-units. Guides the first action three
 * ways: add an item, subdivide the location, or set up a par template. Rendered
 * inside the screen's ScrollView, so it sizes to content rather than filling.
 */
export function LocationDetailEmpty({
  onAddItems,
  onCreateSubdivision,
  onCreateParTemplate,
}: {
  onAddItems: () => void;
  onCreateSubdivision: () => void;
  onCreateParTemplate: () => void;
}) {
  const colors = useThemeColors();

  return (
    <View className="gap-5 px-4 pt-2">
      {/* Primary empty state: where items will appear. */}
      <View className="items-center gap-4 rounded-brand-card border border-dashed border-border px-6 py-10">
        <View className="h-20 w-20 items-center justify-center rounded-2xl bg-primary-soft">
          <ItemIcon size={32} color={colors.primary} />
        </View>
        <View className="gap-1.5">
          <Text variant="h4" className="text-center">
            Your items will display here
          </Text>
          <Text tone="muted" className="text-center">
            Add the things you keep in this location and track their counts over
            time.
          </Text>
        </View>
        <View className="shadow-lg">
          <Button
            label="Add an item"
            onPress={onAddItems}
            icon={<AddItemIcon size={16} color={colors.primaryForeground} />}
          />
        </View>
      </View>

      {/* Secondary path: subdivide this location. */}
      <Pressable
        onPress={onCreateSubdivision}
        accessibilityRole="button"
        accessibilityLabel="Add a sub-unit"
        className="flex-row items-center gap-3 rounded-brand-card border border-border bg-card px-4 py-4 active:opacity-70"
      >
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary-soft">
          <AddSubunitIcon size={20} color={colors.primary} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="body" className="font-semibold">
            Add a sub-unit
          </Text>
          <Text variant="bodySmall" tone="muted">
            Subdivide this location — like a closet in a room or a storage bin
            in a vehicle.
          </Text>
        </View>
        <Plus size={20} color={colors.textMuted} />
      </Pressable>

      {/* Par template callout. */}
      <View className="gap-2">
        <Text variant="overline" tone="muted" className="px-1">
          Par template
        </Text>
        <View className="gap-4 rounded-brand-card border border-border bg-card p-4">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary-soft">
              <ParTemplateIcon size={20} color={colors.primary} />
            </View>
            <Text variant="title" className="flex-1">
              Create a par template
            </Text>
          </View>
          <Text tone="muted">
            A par template is the ideal list of everything that should be in
            this location. Set target quantities once, and we&apos;ll flag
            anything running low or missing during counts.
          </Text>
          <Button
            label="Set up par template"
            onPress={onCreateParTemplate}
            icon={
              <ParTemplateIcon size={20} color={colors.primaryForeground} />
            }
          />
        </View>
      </View>
    </View>
  );
}
