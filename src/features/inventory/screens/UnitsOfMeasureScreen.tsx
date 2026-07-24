import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Plus, Ruler, Search } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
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
 * List header: search field + result count. Defined at module scope and passed
 * as an ELEMENT so the input keeps focus across keystrokes (no remount).
 */
function UomListHeader({
  count,
  search,
  onSearchChange,
}: {
  count: number | undefined;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={search}
        onChangeText={onSearchChange}
        placeholder="Search units of measure"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {count !== undefined ? (
        <Text variant="caption" tone="muted">
          {count} {count === 1 ? "unit" : "units"}
        </Text>
      ) : null}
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

  const uomsQuery = useUnitsOfMeasureQuery(orgId, debounced);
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
        <FlashList
          data={uoms}
          keyExtractor={(uom) => uom.id}
          renderItem={({ item }) => (
            <UomRow uom={item} onPress={() => editSheetRef.current?.present(item)} />
          )}
          ItemSeparatorComponent={UomRowSeparator}
          ListHeaderComponent={
            <UomListHeader
              count={uoms.length > 0 ? totalCount : undefined}
              search={search}
              onSearchChange={setSearch}
            />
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
