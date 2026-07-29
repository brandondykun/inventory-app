import { FlashList } from "@shopify/flash-list";
import { Stack, useRouter } from "expo-router";
import { Info } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddItemIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import {
  StickySearchBar,
  useSearchBarScrollFade,
} from "@/components/ui/StickySearchBar";
import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CatalogInfoSheet,
  type CatalogInfoSheetRef,
} from "../components/CatalogInfoSheet";
import { CatalogItemRow } from "../components/CatalogItemRow";
import {
  CreateItemSheet,
  type CreateItemSheetRef,
} from "../components/CreateItemSheet";
import { useItemsQuery, useUnitsOfMeasureQuery } from "../queries";
import type { Item } from "../types";

/** Full-width hairline between rows. */
function CatalogRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: the result count. Defined at module scope and passed to FlashList
 * as an ELEMENT (not an inline component) so it doesn't remount per render.
 */
function CatalogListHeader({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <View className="px-4 py-3">
      <Text variant="caption" tone="muted">
        {count} {count === 1 ? "item" : "items"}
      </Text>
    </View>
  );
}

/** The Catalog: a searchable, paginated manager for every item in the org. */
export function ItemCatalogScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const { guard } = useSubscriptionGate();

  const createSheetRef = useRef<CreateItemSheetRef>(null);
  const infoSheetRef = useRef<CatalogInfoSheetRef>(null);

  // Debounce the search term so each keystroke doesn't fire a request.
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const itemsQuery = useItemsQuery(orgId, debounced);
  const uomsQuery = useUnitsOfMeasureQuery(orgId);

  // Items carry only a default_unit_of_measure UUID; resolve it to an
  // abbreviation via the org's units-of-measure list.
  const uomLabels = useMemo(() => {
    const map = new Map<string, string>();
    uomsQuery.data?.results.forEach((uom) =>
      map.set(uom.id, uom.abbreviation || uom.name),
    );
    return map;
  }, [uomsQuery.data]);

  const items = useMemo(
    () => itemsQuery.data?.pages.flatMap((page) => page.results) ?? [],
    [itemsQuery.data],
  );
  const totalCount = itemsQuery.data?.pages[0]?.count ?? items.length;

  const loadMore = () => {
    if (itemsQuery.hasNextPage && !itemsQuery.isFetchingNextPage) {
      itemsQuery.fetchNextPage();
    }
  };

  const { scrollY, listScrollProps } = useSearchBarScrollFade();

  // Rows resolve their unit label through the UoM map, so a pull has to reload
  // the units alongside the items or a newly assigned unit's label stays blank.
  const refreshProps = usePullToRefresh(() =>
    Promise.all([itemsQuery.refetch(), uomsQuery.refetch()]),
  );

  const openItem = (item: Item) =>
    router.push({
      pathname: "/item-catalog/[itemId]",
      params: { itemId: item.id },
    });
  const openCreate = () =>
    guard("items", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Catalog",
          headerRight: () => (
            <View className="flex-row items-center gap-4 px-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About the catalog"
                hitSlop={8}
                onPress={() => infoSheetRef.current?.present()}
                className="p-1 active:opacity-60"
              >
                <Info size={22} color={colors.textMain} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add item"
                hitSlop={8}
                onPress={openCreate}
                className="p-1 active:opacity-60"
              >
                <AddItemIcon size={24} color={colors.primary} />
              </Pressable>
            </View>
          ),
        }}
      />

      {/* Bounded + centered so the list isn't a full-width column on web. */}
      <View className="w-full max-w-2xl flex-1 self-center">
        <StickySearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search items"
          scrollY={scrollY}
        />
        <FlashList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <CatalogItemRow
              item={item}
              uomLabel={
                item.default_unit_of_measure
                  ? uomLabels.get(item.default_unit_of_measure)
                  : undefined
              }
              onPress={() => openItem(item)}
            />
          )}
          ItemSeparatorComponent={CatalogRowSeparator}
          ListHeaderComponent={
            <CatalogListHeader
              count={items.length > 0 ? totalCount : undefined}
            />
          }
          ListEmptyComponent={
            itemsQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : itemsQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(itemsQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => itemsQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center py-12">
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No items match your search."
                    : "No items yet — tap + to add your first."}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            itemsQuery.isFetchingNextPage ? (
              <View className="py-6">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          {...refreshProps}
          {...listScrollProps}
          // Top-anchored list that paginates at the bottom — MVCP would pin a
          // filtered item and scroll the search header off on clear.
          maintainVisibleContentPosition={{ disabled: true }}
          contentContainerStyle={{
            paddingBottom: insets.bottom + 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Created items refetch the lists via the create mutation's invalidation,
          so onCreated has nothing more to do here. */}
      <CreateItemSheet
        ref={createSheetRef}
        orgId={orgId}
        onCreated={() => {}}
      />
      <CatalogInfoSheet ref={infoSheetRef} />
    </View>
  );
}
