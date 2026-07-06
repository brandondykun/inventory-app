import { Search } from "lucide-react-native";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface LocationsListHeaderProps {
  orgName?: string;
  /** Total location count; omit to hide the count line (e.g. while empty). */
  count?: number;
  search: string;
  onSearchChange: (value: string) => void;
  showSearch: boolean;
}

/**
 * Header for the locations list: organization name, total count, and the search
 * field. Rendered as the FlashList `ListHeaderComponent`.
 */
export function LocationsListHeader({
  orgName,
  count,
  search,
  onSearchChange,
  showSearch,
}: LocationsListHeaderProps) {
  const colors = useThemeColors();

  return (
    <View className="gap-3 pb-3">
      <View className="gap-1">
        <Text variant="h3" tone="primary" numberOfLines={1}>
          {orgName ?? "Your organization"}
        </Text>
        {count !== undefined && (
          <Text variant="bodySmall" tone="muted">
            {count} {count === 1 ? "location" : "locations"} · tap to view
            details
          </Text>
        )}
      </View>

      {showSearch && (
        <TextInput
          placeholder="Search locations"
          value={search}
          onChangeText={onSearchChange}
          autoCapitalize="none"
          autoCorrect={false}
          icon={<Search size={18} color={colors.textMuted} />}
        />
      )}
    </View>
  );
}
