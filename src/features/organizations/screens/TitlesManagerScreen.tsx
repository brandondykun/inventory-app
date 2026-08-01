import { FlashList } from "@shopify/flash-list";
import { Stack } from "expo-router";
import { Info, Plus } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TitleIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import {
  StickySearchBar,
  useSearchBarScrollFade,
} from "@/components/ui/StickySearchBar";
import { Text } from "@/components/ui/Text";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  CreateTitleSheet,
  type CreateTitleSheetRef,
} from "../components/CreateTitleSheet";
import {
  EditTitleSheet,
  type EditTitleSheetRef,
} from "../components/EditTitleSheet";
import {
  TitlePermissionsInfoSheet,
  type TitlePermissionsInfoSheetRef,
} from "../components/TitlePermissionsInfoSheet";
import { useActiveOrganization, usePermissions } from "../hooks";
import { useTitlesQuery } from "../queries";
import type { MemberTitle } from "../types";
import { useSubscriptionGate } from "../use-subscription-gate";

/** Full-width hairline between rows. */
function TitleRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: the result count. The search field sits outside the list in a
 * StickySearchBar. Defined at module scope and passed as an ELEMENT so it
 * doesn't remount per render.
 */
function TitleListHeader({ count }: { count: number | undefined }) {
  if (count === undefined) return null;
  return (
    <View className="px-4 py-3">
      <Text variant="caption" tone="muted">
        {count} {count === 1 ? "title" : "titles"}
      </Text>
    </View>
  );
}

/**
 * One title row. Without `onPress` (a non-admin) it renders as plain text
 * rather than a dead Pressable, so there's no press feedback promising an
 * editor that won't open.
 */
function TitleRow({
  title,
  onPress,
}: {
  title: MemberTitle;
  onPress?: () => void;
}) {
  if (!onPress) {
    return (
      <View className="px-4 py-3">
        <Text numberOfLines={1}>{title.name}</Text>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="px-4 py-3 active:opacity-60"
    >
      <Text numberOfLines={1}>{title.name}</Text>
    </Pressable>
  );
}

/**
 * Searchable manager for the org's titles. Reading is open to any member, so
 * this screen renders for everyone; create/edit/delete are admin-only and gated
 * on `canManageTitles()`, with non-admins getting an explanatory info sheet
 * where the add button would be.
 */
export function TitlesManagerScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { orgId } = useActiveOrganization();
  const { canManageTitles, isPending: rolePending } = usePermissions();
  const { guard } = useSubscriptionGate();
  const canManage = canManageTitles();

  const createSheetRef = useRef<CreateTitleSheetRef>(null);
  const editSheetRef = useRef<EditTitleSheetRef>(null);
  const infoSheetRef = useRef<TitlePermissionsInfoSheetRef>(null);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { scrollY, listScrollProps } = useSearchBarScrollFade();

  const titlesQuery = useTitlesQuery(orgId, debounced);
  const refreshProps = usePullToRefresh(() => titlesQuery.refetch());
  const titles = useMemo(
    () => titlesQuery.data?.results ?? [],
    [titlesQuery.data],
  );
  const totalCount = titlesQuery.data?.count ?? titles.length;

  // Only create is plan-gated: the API deliberately lets an over-limit org
  // rename and prune, so the edit sheet stays ungated.
  const openCreate = () =>
    guard("titles", () => createSheetRef.current?.present());

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "Titles",
          // While the role is still resolving, `canManageTitles()` denies by
          // default and this renders nothing — the deliberate deny-while-unknown
          // convention from `permissions.ts`. Showing a control and yanking it
          // away reads as a bug; showing it a beat late reads as loading.
          headerRight: () =>
            rolePending ? null : (
              <View className="flex-row items-center gap-4 px-2">
                {canManage ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add title"
                    hitSlop={8}
                    onPress={openCreate}
                    className="p-1 active:opacity-60"
                  >
                    <Plus size={24} color={colors.primary} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Who can manage titles"
                    hitSlop={8}
                    onPress={() => infoSheetRef.current?.present()}
                    className="p-1 active:opacity-60"
                  >
                    <Info size={22} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            ),
        }}
      />

      <View className="w-full max-w-2xl flex-1 self-center">
        <StickySearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search titles"
          scrollY={scrollY}
        />
        <FlashList
          data={titles}
          keyExtractor={(title) => title.id}
          renderItem={({ item }) => (
            <TitleRow
              title={item}
              onPress={
                canManage ? () => editSheetRef.current?.present(item) : undefined
              }
            />
          )}
          ItemSeparatorComponent={TitleRowSeparator}
          ListHeaderComponent={
            <TitleListHeader
              count={titles.length > 0 ? totalCount : undefined}
            />
          }
          ListEmptyComponent={
            titlesQuery.isPending && !!orgId ? (
              <View className="items-center py-12">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : titlesQuery.isError ? (
              <View className="items-center gap-3 py-12">
                <Text tone="muted" className="text-center">
                  {getErrorMessage(titlesQuery.error)}
                </Text>
                <Button
                  label="Try again"
                  variant="secondary"
                  onPress={() => titlesQuery.refetch()}
                />
              </View>
            ) : (
              <View className="items-center gap-1 py-12">
                <TitleIcon size={28} color={colors.textMuted} />
                <Text tone="muted" className="text-center">
                  {debounced
                    ? "No titles match your search."
                    : canManage
                      ? "No titles yet — tap + to add your first."
                      : "No titles yet."}
                </Text>
              </View>
            )
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...refreshProps}
          {...listScrollProps}
          // Top-anchored list. Creating a title inserts it and the refetch
          // re-sorts; FlashList's default maintainVisibleContentPosition would
          // keep the old top row anchored and scroll the search header
          // off-screen. Disable it so the list stays pinned to the top.
          maintainVisibleContentPosition={{ disabled: true }}
        />
      </View>

      <CreateTitleSheet ref={createSheetRef} orgId={orgId} />
      <EditTitleSheet ref={editSheetRef} orgId={orgId} />
      <TitlePermissionsInfoSheet ref={infoSheetRef} />
    </View>
  );
}
