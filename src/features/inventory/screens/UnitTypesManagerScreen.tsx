import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Plus, Search } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UnitTypeIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useSubscriptionGate } from "@/features/organizations/use-subscription-gate";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CreateUnitTypeSheet,
  type CreateUnitTypeSheetRef,
} from "../components/CreateUnitTypeSheet";
import {
  EditUnitTypeSheet,
  type EditUnitTypeSheetRef,
} from "../components/EditUnitTypeSheet";
import { useUnitTypesQuery } from "../queries";
import type { UnitLevel, UnitType } from "../types";

/** Level-specific copy for the two managers (top-level "location" vs "sub-unit"). */
interface ManagerCopy {
  title: string;
  searchPlaceholder: string;
  addLabel: string;
  emptySearch: string;
  empty: string;
}

const COPY: Record<UnitLevel, ManagerCopy> = {
  top: {
    title: "Location types",
    searchPlaceholder: "Search location types",
    addLabel: "Add location type",
    emptySearch: "No location types match your search.",
    empty: "No location types yet — tap + to add your first.",
  },
  sub: {
    title: "Sub-unit types",
    searchPlaceholder: "Search sub-unit types",
    addLabel: "Add sub-unit type",
    emptySearch: "No sub-unit types match your search.",
    empty: "No sub-unit types yet — tap + to add your first.",
  },
};

/** Full-width hairline between rows. */
function UnitTypeRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: search field + result count. Defined at module scope and passed
 * as an ELEMENT so the input keeps focus across keystrokes (no remount).
 */
function UnitTypeListHeader({
  count,
  search,
  placeholder,
  onSearchChange,
}: {
  count: number | undefined;
  search: string;
  placeholder: string;
  onSearchChange: (value: string) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pb-3 pt-4">
      <TextInput
        icon={<Search size={18} color={colors.textMuted} />}
        value={search}
        onChangeText={onSearchChange}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {count !== undefined ? (
        <Text variant="caption" tone="muted">
          {count} {count === 1 ? "type" : "types"}
        </Text>
      ) : null}
    </View>
  );
}

/** One unit-type row: name + optional description second line. */
function UnitTypeRow({
  unitType,
  onPress,
}: {
  unitType: UnitType;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="gap-0.5 px-4 py-3 active:opacity-60"
    >
      <Text numberOfLines={1}>{unitType.name}</Text>
      {unitType.description ? (
        <Text variant="bodySmall" tone="muted" numberOfLines={1}>
          {unitType.description}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Searchable manager for one level of the org's unit types: create, edit,
 * delete. `level` selects top-level "location types" or nested "sub-unit types"
 * — both are the same resource server-side, so they share this screen, the
 * level-aware create/edit sheets, and the `unit_types` plan gate.
 */
export function UnitTypesManagerScreen({ level }: { level: UnitLevel }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const { guard } = useSubscriptionGate();
  const copy = COPY[level];

  const createSheetRef = useRef<CreateUnitTypeSheetRef>(null);
  const editSheetRef = useRef<EditUnitTypeSheetRef>(null);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const typesQuery = useUnitTypesQuery(orgId, level, debounced);
  const types = useMemo(() => typesQuery.data?.results ?? [], [typesQuery.data]);
  const totalCount = typesQuery.data?.count ?? types.length;

  const openCreate = () =>
    guard("unit_types", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: copy.title,
          headerRight: () => (
            <View className="flex-row items-center gap-4 px-2">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.addLabel}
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
          data={types}
          keyExtractor={(unitType) => unitType.id}
          renderItem={({ item }) => (
            <UnitTypeRow
              unitType={item}
              onPress={() => editSheetRef.current?.present(item)}
            />
          )}
          ItemSeparatorComponent={UnitTypeRowSeparator}
          ListHeaderComponent={
            <UnitTypeListHeader
              count={types.length > 0 ? totalCount : undefined}
              search={search}
              placeholder={copy.searchPlaceholder}
              onSearchChange={setSearch}
            />
          }
          ListEmptyComponent={
            typesQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : typesQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(typesQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => typesQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center gap-1 py-12">
                <UnitTypeIcon size={28} color={colors.textMuted} />
                <Text tone="muted" className="text-center">
                  {debounced ? copy.emptySearch : copy.empty}
                </Text>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          // Top-anchored list. Creating a type inserts it and the refetch
          // re-sorts; FlashList's default maintainVisibleContentPosition would
          // keep the old top row anchored and scroll the search header
          // off-screen. Disable it so the list stays pinned to the top.
          maintainVisibleContentPosition={{ disabled: true }}
        />
      </View>

      <CreateUnitTypeSheet
        ref={createSheetRef}
        orgId={orgId}
        level={level}
        onCreated={() => {}}
      />
      <EditUnitTypeSheet ref={editSheetRef} orgId={orgId} level={level} />
    </View>
  );
}
