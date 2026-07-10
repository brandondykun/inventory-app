import { FlashList } from "@shopify/flash-list";
import { useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { LocationCard } from "../components/LocationCard";
import { LocationListSeparator } from "../components/LocationListSeparator";
import { LocationsListEmpty } from "../components/LocationsListEmpty";
import { LocationsListHeader } from "../components/LocationsListHeader";
import { useInventoryUnitsQuery, useUnitTypesQuery } from "../queries";

/** Inventory tab landing screen: a paginated, searchable list of locations. */
export function InventoryScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { organization, orgId } = useActiveOrganization();
  const unitsQuery = useInventoryUnitsQuery(orgId);
  const unitTypesQuery = useUnitTypesQuery(orgId);
  const [search, setSearch] = useState("");

  // Units carry only a unit_type UUID; resolve it to a label via the types list.
  const unitTypeNames = useMemo(() => {
    const map = new Map<string, string>();
    unitTypesQuery.data?.results.forEach((type) => map.set(type.id, type.name));
    return map;
  }, [unitTypesQuery.data]);

  // Flatten the loaded pages into one list for rendering.
  const units = useMemo(
    () => unitsQuery.data?.pages.flatMap((page) => page.results) ?? [],
    [unitsQuery.data],
  );
  const totalCount = unitsQuery.data?.pages[0]?.count ?? units.length;
  const hasLocations = units.length > 0;

  // Search filters the pages loaded so far (the API has no search param), so a
  // match on a not-yet-loaded page only appears once more pages are fetched.
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return units;
    return units.filter((unit) => {
      const typeName = unit.unit_type
        ? (unitTypeNames.get(unit.unit_type) ?? "")
        : "";
      return (
        unit.name.toLowerCase().includes(query) ||
        typeName.toLowerCase().includes(query)
      );
    });
  }, [units, search, unitTypeNames]);

  const loadMore = () => {
    if (unitsQuery.hasNextPage && !unitsQuery.isFetchingNextPage) {
      unitsQuery.fetchNextPage();
    }
  };

  return (
    <View className="flex-1 bg-background">
      {/* Bounded + centered so the list isn't a full-width column on web. */}
      <View className="w-full max-w-2xl flex-1 self-center">
        <FlashList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <LocationCard
              id={item.id}
              name={item.name}
              unitTypeName={
                item.unit_type ? unitTypeNames.get(item.unit_type) : undefined
              }
              itemCount={item.item_count}
              belowMinCount={item.below_min_count}
              belowParCount={item.below_par_count}
              expiringSoonCount={item.expiring_soon_count}
              hasParTemplate={item.has_par_template}
            />
          )}
          ItemSeparatorComponent={LocationListSeparator}
          // Element (not an inline function component) so the search input keeps
          // focus across keystrokes instead of the header remounting.
          ListHeaderComponent={
            <LocationsListHeader
              orgName={organization?.name}
              count={hasLocations ? totalCount : undefined}
              search={search}
              onSearchChange={setSearch}
              showSearch={hasLocations}
            />
          }
          ListEmptyComponent={
            <LocationsListEmpty
              isPending={unitsQuery.isPending && !!orgId}
              isError={unitsQuery.isError}
              errorMessage={getErrorMessage(unitsQuery.error)}
              onRetry={() => unitsQuery.refetch()}
              isSearching={search.trim().length > 0}
              search={search}
            />
          }
          ListFooterComponent={
            unitsQuery.isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          // On by default in FlashList v2, it anchors to a visible item when the
          // data changes. With search filtering that pins an item from the
          // filtered view and scrolls the header (search input) off-screen when
          // the query is cleared. This list is top-anchored and paginates at the
          // bottom, so it doesn't need MVCP.
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: insets.bottom + 24,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}
