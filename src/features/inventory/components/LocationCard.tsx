import { Link } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { LocationIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface LocationCardProps {
  id: string;
  name: string;
  /** Resolved unit-type label; falls back to a generic descriptor when unset. */
  unitTypeName?: string;
}

/**
 * A single location in the inventory list. The whole card is a pressable link to
 * the location's detail screen. A location icon sits in a tinted square on the
 * left; the same icon is used for every location for now.
 */
export function LocationCard({ id, name, unitTypeName }: LocationCardProps) {
  const colors = useThemeColors();

  return (
    <Link href={{ pathname: "/locations/[id]", params: { id } }} asChild>
      <Pressable className="flex-row items-center gap-4 rounded-brand-card border border-border bg-card p-4 shadow-sm hover:border-primary active:opacity-80">
        <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-surface-strong">
          <LocationIcon size={22} color={colors.primary} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="title" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="bodySmall" tone="muted" numberOfLines={1}>
            {unitTypeName ?? "Location"}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.textMuted} />
      </Pressable>
    </Link>
  );
}
