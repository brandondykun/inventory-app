import {
  Boxes,
  MapPinOff,
  Refrigerator,
  Truck,
  Warehouse,
} from "lucide-react-native";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

/** Illustrative examples of what a "location" can be. Non-interactive. */
const EXAMPLES = [
  { label: "Kitchen", Icon: Refrigerator },
  { label: "Garage", Icon: Warehouse },
  { label: "Storage", Icon: Boxes },
  { label: "Truck 1", Icon: Truck },
] as const;

/**
 * Shown when an organization has no locations yet. Explains what a location is
 * and hints at examples; the create action itself lives on the screen so it can
 * be pinned to the bottom.
 */
export function LocationsEmptyState() {
  const colors = useThemeColors();

  return (
    <View className="flex-1 items-center justify-center gap-6 px-2">
      <View className="h-20 w-20 items-center justify-center rounded-brand-card bg-surface-strong">
        <MapPinOff size={36} color={colors.primary} />
      </View>

      <View className="gap-2">
        <Text variant="h3" className="text-center">
          No locations yet
        </Text>
        <Text tone="muted" className="text-center">
          A location is a subunit of your organization - a room, vehicle, or
          site where your items actually live. You can further subdivide
          locations to match any inventory configuration. Add locations to start
          tracking what&apos;s where.
        </Text>
      </View>

      <View className="flex-row flex-wrap justify-center gap-2">
        {EXAMPLES.map(({ label, Icon }) => (
          <View
            key={label}
            className="flex-row items-center gap-2 rounded-full border border-border bg-surface px-4 py-2"
          >
            <Icon size={16} color={colors.textMuted} />
            <Text variant="label">{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
