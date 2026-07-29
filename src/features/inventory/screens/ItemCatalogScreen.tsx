import { FlashList } from "@shopify/flash-list";
import { Stack, useRouter } from "expo-router";
import { Info, Search } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddItemIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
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

/** Scroll distance over which the hairline ramps from invisible to solid. */
const HAIRLINE_FADE_DISTANCE = 48;

/**
 * The search field, pinned above the list rather than scrolling with it —
 * FlashList v2 has no sticky-header support, so staying visible means living
 * outside the list.
 *
 * The hairline only earns its keep once rows are passing underneath, so its
 * opacity tracks scroll offset directly: absent at rest, fully drawn once the
 * list has moved HAIRLINE_FADE_DISTANCE, and proportional in between, so it
 * follows the finger rather than snapping at a threshold. It's a separate
 * absolutely-positioned layer rather than a border on the bar itself, which
 * keeps this a plain opacity animation instead of interpolating a color toward
 * the background.
 */
function CatalogSearchBar({
  search,
  onSearchChange,
  scrollY,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  scrollY: SharedValue<number>;
}) {
  const colors = useThemeColors();
  // Clamped, so over-scrolling past either end holds at 0 or 1 instead of
  // inverting the fade on the top bounce.
  const hairlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [0, HAIRLINE_FADE_DISTANCE],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View className="bg-background px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={search}
        onChangeText={onSearchChange}
        placeholder="Search items"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 1,
            backgroundColor: colors.border,
          },
          hairlineStyle,
        ]}
      />
    </View>
  );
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

  // Feeds the search bar's hairline fade. A shared value rather than state: the
  // offset changes every frame while scrolling, and this way the bar re-styles on
  // the UI thread without re-rendering the screen or the list.
  const scrollY = useSharedValue(0);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.value = event.nativeEvent.contentOffset.y;
  };

  // Tracked locally rather than read off itemsQuery.isRefetching: that flag also
  // trips on background refetches the user didn't ask for, and it wouldn't wait
  // on the units query. Rows resolve their unit label through the UoM map, so a
  // pull refetches both or the labels stay stale.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const onRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([itemsQuery.refetch(), uomsQuery.refetch()]);
    } finally {
      setIsRefreshing(false);
    }
  };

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
        <CatalogSearchBar
          search={search}
          onSearchChange={setSearch}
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
          onRefresh={onRefresh}
          refreshing={isRefreshing}
          onScroll={handleScroll}
          scrollEventThrottle={16}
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
