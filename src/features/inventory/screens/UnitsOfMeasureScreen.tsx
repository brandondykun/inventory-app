import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Plus, Ruler } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  CreateUomSheet,
  type CreateUomSheetRef,
} from "../components/CreateUomSheet";
import { EditUomSheet, type EditUomSheetRef } from "../components/EditUomSheet";
import { useUnitsOfMeasureQuery } from "../queries";
import type { UnitOfMeasure } from "../types";

/** Full-width hairline between rows. */
function UomRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: the result count. The search field sits outside the list in a
 * StickySearchBar. Defined at module scope and passed as an ELEMENT so it
 * doesn't remount per render.
 */
function UomListHeader({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <View className="px-4 py-3">
      <Text variant="caption" tone="muted">
        {count} {count === 1 ? "unit" : "units"}
      </Text>
    </View>
  );
}

/** One unit-of-measure row: name + abbreviation badge. */
function UomRow({
  uom,
  onPress,
}: {
  uom: UnitOfMeasure;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center justify-between gap-3 px-4 py-3 active:opacity-60"
    >
      <Text className="flex-1" numberOfLines={1}>
        {uom.name}
      </Text>
      {uom.abbreviation ? (
        <Text variant="bodySmall" tone="muted">
          {uom.abbreviation}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Searchable manager for the org's units of measure: create, edit, delete. */
export function UnitsOfMeasureScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const { guard } = useSubscriptionGate();

  const createSheetRef = useRef<CreateUomSheetRef>(null);
  const editSheetRef = useRef<EditUomSheetRef>(null);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { scrollY, listScrollProps } = useSearchBarScrollFade();

  const uomsQuery = useUnitsOfMeasureQuery(orgId, debounced);
  const refreshProps = usePullToRefresh(() => uomsQuery.refetch());
  const uoms = useMemo(() => uomsQuery.data?.results ?? [], [uomsQuery.data]);
  const totalCount = uomsQuery.data?.count ?? uoms.length;

  const openCreate = () =>
    guard("units_of_measure", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Units of measure",
          headerRight: () => (
            <View className="flex-row items-center gap-4 px-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add unit of measure"
                hitSlop={8}
                onPress={openCreate}
                className="p-1 active:opacity-60"
              >
                <Plus size={24} color={colors.primary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <View className="w-full max-w-2xl flex-1 self-center">
        <StickySearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search units of measure"
          scrollY={scrollY}
        />
        <FlashList
          data={uoms}
          keyExtractor={(uom) => uom.id}
          renderItem={({ item }) => (
            <UomRow uom={item} onPress={() => editSheetRef.current?.present(item)} />
          )}
          ItemSeparatorComponent={UomRowSeparator}
          ListHeaderComponent={
            <UomListHeader count={uoms.length > 0 ? totalCount : undefined} />
          }
          ListEmptyComponent={
            uomsQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : uomsQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(uomsQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => uomsQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center gap-1 py-12">
                <Ruler size={28} color={colors.textMuted} />
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No units match your search."
                    : "No units of measure yet — tap + to add your first."}
                </Text>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...refreshProps}
          {...listScrollProps}
          // Top-anchored list. Creating a unit inserts it at the front and the
          // refetch re-sorts; FlashList's default maintainVisibleContentPosition
          // would keep the old top row anchored and scroll the search header
          // off-screen. Disable it so the list stays pinned to the top.
          maintainVisibleContentPosition={{ disabled: true }}
        />
      </View>

      <CreateUomSheet ref={createSheetRef} orgId={orgId} onCreated={() => {}} />
      <EditUomSheet ref={editSheetRef} orgId={orgId} />
    </View>
  );
}
