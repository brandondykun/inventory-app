import { Link } from "expo-router";
import { ActivityIndicator, useWindowDimensions, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { Plus } from "lucide-react-native";
import { LocationsEmptyState } from "./LocationsEmptyState";

export interface LocationsListEmptyProps {
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  onRetry: () => void;
  isSearching: boolean;
  search: string;
}

/**
 * The FlashList `ListEmptyComponent` for locations: covers loading, error,
 * no-search-matches, and the first-run "no locations yet" prompt.
 */
export function LocationsListEmpty({
  isPending,
  isError,
  errorMessage,
  onRetry,
  isSearching,
  search,
}: LocationsListEmptyProps) {
  const colors = useThemeColors();
  // Fill most of the viewport so the empty/loading states sit centered rather
  // than crowding under the list header.
  const { height } = useWindowDimensions();
  const minHeight = Math.max(320, height * 0.55);

  if (isPending) {
    return (
      <View style={{ minHeight }} className="items-center justify-center">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={{ minHeight }} className="items-center justify-center gap-4">
        <Text tone="muted" className="text-center">
          {errorMessage}
        </Text>
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </View>
    );
  }

  // Locations exist but the search matched none of the loaded pages.
  if (isSearching) {
    return (
      <View style={{ minHeight }} className="items-center justify-center">
        <Text tone="muted" className="text-center">
          No locations match “{search.trim()}”.
        </Text>
      </View>
    );
  }

  // No locations at all — explain the concept and prompt to create the first.
  // The empty state grows to fill and center, with the button beneath it.
  return (
    <View style={{ minHeight }} className="gap-4">
      <LocationsEmptyState />
      <Link href="/locations/create" asChild>
        <Button
          label="Add your first location"
          icon={<Plus size={18} color={colors.primaryForeground} />}
        />
      </Link>
    </View>
  );
}
