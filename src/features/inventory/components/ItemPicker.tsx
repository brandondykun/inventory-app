import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { ChevronDown, Plus, Search } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExpiringIcon, ItemIcon } from "@/components/icons";
import { SelectableOption } from "@/components/ui/SelectableOption";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useSubscriptionGate } from "@/features/organizations/SubscriptionGateProvider";

import { useItemsQuery } from "../queries";
import type { Item } from "../types";
import { CreateItemSheet, type CreateItemSheetRef } from "./CreateItemSheet";

export interface ItemPickerProps {
  orgId: string | undefined;
  value: string;
  /** Selected item's name for the field display (the item may not be on the
   *  currently-loaded pages, so the parent supplies its label). */
  selectedLabel: string | null;
  onChange: (item: Item) => void;
  error?: string;
}

/**
 * Item selector: a pressable field opening a sheet that searches items
 * server-side (debounced) and pages through them with an infinite list. Built
 * on the gorhom primitives (not the shared BottomSheet) so a scrollable,
 * paging `BottomSheetFlatList` can sit below a pinned search field.
 */
export function ItemPicker({
  orgId,
  value,
  selectedLabel,
  onChange,
  error,
}: ItemPickerProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  const createSheetRef = useRef<CreateItemSheetRef>(null);
  const { guard } = useSubscriptionGate();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  // Debounce the search term so each keystroke doesn't fire a request.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useItemsQuery(orgId, debounced);
  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.results) ?? [],
    [query.data],
  );

  const snapPoints = useMemo(() => ["90%"], []);
  const stateClass = error ? "border-error" : "border-border";

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  // Selecting an item from the list closes the picker and reports it up.
  const select = (item: Item) => {
    onChange(item);
    setSearch("");
    sheetRef.current?.dismiss();
  };

  // A freshly created item is reported up, but the picker was already dismissed
  // in `openCreate`. Dismissing it a second time here would leave the modal
  // stuck in gorhom's "dismissing" status (its node is unmounted, so the close
  // never completes), which then blocks it from ever reopening — so don't.
  const handleCreated = (item: Item) => {
    onChange(item);
    setSearch("");
  };

  // Present the create sheet on top (gorhom stacks it via stackBehavior="push",
  // so it opens immediately), then close the picker behind it. That leaves a
  // single modal open, so dismissing the create sheet returns straight to the
  // form rather than back through the picker.
  const openCreate = () =>
    guard("items", () => {
      createSheetRef.current?.present();
      sheetRef.current?.dismiss();
    });

  const handleDismiss = () => {
    setSearch("");
  };

  return (
    <View className="gap-1.5">
      <Text variant="label" tone="muted">
        Item
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Select item"
        onPress={() => sheetRef.current?.present()}
        className={`h-12 flex-row items-center rounded-brand-input border bg-surface px-4 active:opacity-80 ${stateClass}`}
      >
        {selectedLabel ? (
          <Text className="flex-1" numberOfLines={1}>
            {selectedLabel}
          </Text>
        ) : (
          <Text tone="muted" className="flex-1">
            Select an item
          </Text>
        )}
        <ChevronDown size={20} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        topInset={insets.top}
        onDismiss={handleDismiss}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.card }}
        handleIndicatorStyle={{ backgroundColor: colors.border }}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
      >
        <View className="flex-1 px-6 pb-8 pt-2">
          <View className="mb-4 flex-row items-center justify-between gap-3">
            <Text variant="h3">Item Catalog</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create new item"
              onPress={openCreate}
              hitSlop={8}
              className="flex-row items-center gap-1 active:opacity-60"
            >
              <Plus size={16} color={colors.primary} />
              <Text
                variant="bodySmall"
                className="font-semibold"
                style={{ color: colors.primary }}
              >
                Create new item
              </Text>
            </Pressable>
          </View>

          {/* Pinned above the list (a stable element, so it keeps focus). */}
          <View className="mb-3">
            <TextInput
              bottomSheet
              icon={<Search size={18} color={colors.textMuted} />}
              value={search}
              onChangeText={setSearch}
              placeholder="Search items"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <BottomSheetFlatList
            data={items}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <View className="pb-1.5">
                <SelectableOption
                  compact
                  selected={item.id === value}
                  onPress={() => select(item)}
                  title={item.name}
                  icon={<ItemIcon size={16} color={colors.primary} />}
                  accessory={
                    item.tracks_expiration ? (
                      <ExpiringIcon size={16} color={colors.textMuted} />
                    ) : undefined
                  }
                />
              </View>
            )}
            onEndReached={() => {
              if (query.hasNextPage && !query.isFetchingNextPage) {
                query.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
              query.isPending ? (
                <View className="items-center py-8">
                  <ActivityIndicator color={colors.textMuted} />
                </View>
              ) : query.isError ? (
                <Text tone="error" className="py-4">
                  Couldn&apos;t load items
                </Text>
              ) : (
                <Text tone="muted" className="py-4">
                  {debounced
                    ? "No items match your search."
                    : "No items yet — create your first one above."}
                </Text>
              )
            }
            ListFooterComponent={
              query.isFetchingNextPage ? (
                <View className="items-center py-4">
                  <ActivityIndicator size="small" color={colors.textMuted} />
                </View>
              ) : null
            }
          />
        </View>
      </BottomSheetModal>

      {/* Opened on top when "Create new item" is tapped; the picker then closes
          behind it, so only this sheet is left to dismiss. */}
      <CreateItemSheet
        ref={createSheetRef}
        orgId={orgId}
        onCreated={handleCreated}
      />
    </View>
  );
}
