import { FlashList } from "@shopify/flash-list";
import { Stack, useRouter } from "expo-router";
import { Check, ChevronLeft } from "lucide-react-native";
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
import { useToast } from "@/components/ui/Toast";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import {
  DiscardChangesSheet,
  type DiscardChangesSheetRef,
} from "../components/DiscardChangesSheet";
import { useActiveOrganization } from "../hooks";
import { sameTitleSet, titleIdsOf } from "../membership";
import { useUpdateMyTitlesMutation } from "../mutations";
import { useMyMembershipQuery, useTitlesQuery } from "../queries";
import type { MemberTitle } from "../types";

/** Full-width hairline between rows. */
function TitleRowSeparator() {
  return <View className="h-px bg-border" />;
}

/**
 * List header: how many titles are staged. This is the only place the count of
 * *hidden* selections stays visible — search filters server-side, so a selected
 * title that doesn't match the current term is off-screen but still selected.
 */
function SelectedCountHeader({ count }: { count: number }) {
  return (
    <View className="px-4 py-3">
      <Text variant="caption" tone="muted">
        {count} selected
      </Text>
    </View>
  );
}

/** One selectable title row. Multi-select, so it reports as a checkbox. */
function SelectableTitleRow({
  title,
  selected,
  disabled,
  onToggle,
}: {
  title: MemberTitle;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ disabled, checked: selected }}
      accessibilityLabel={title.name}
      disabled={disabled}
      onPress={onToggle}
      className={`flex-row items-center gap-3 px-4 py-3 ${
        disabled ? "opacity-50" : "active:opacity-60"
      }`}
    >
      <Text className="flex-1" numberOfLines={1}>
        {title.name}
      </Text>
      {selected ? <Check size={20} color={colors.primary} /> : null}
    </Pressable>
  );
}

/**
 * Assign the org's titles to *yourself*. The API allows a member to replace
 * their own title set (titles carry no permissions), so this screen needs no
 * role gate — but it must never offer create/rename/delete: managing the org's
 * title set is admin-only and lives in `TitlesManagerScreen`.
 *
 * The selection is staged locally and committed with a single PUT. The endpoint
 * replaces the whole set, so save-per-tap would fire overlapping writes; an
 * explicit Save sends exactly one.
 */
export function MyTitlesScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { orgId } = useActiveOrganization();

  const membershipQuery = useMyMembershipQuery(orgId);
  const membership = membershipQuery.membership;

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

  // `null` means "not seeded yet", which keeps the dirty check honest: before
  // the membership loads there is nothing to compare against, so nothing is
  // dirty. Seeding once (rather than on every membership change) is what stops
  // a background refetch from clobbering edits in progress.
  const assigned = useMemo(() => titleIdsOf(membership), [membership]);
  const [selected, setSelected] = useState<string[] | null>(null);
  useEffect(() => {
    if (selected !== null || !membership) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(titleIdsOf(membership));
  }, [membership, selected]);

  const selectedIds = selected ?? assigned;
  // Members and titles queries race independently. A tap landing before
  // membership loads would set `selected` non-null with an empty `assigned`,
  // making dirty true and rendering Save with an unresolved user id. Additionally,
  // once `selected` is non-null, the seeding effect's guard prevents it from ever
  // running, losing already-held titles. The `toggle` guard and `!!membership`
  // check below close this: toggle can't go non-null before seeding, and the
  // invariant is explicit in the code rather than only implied by timing.
  const dirty =
    !!membership && selected !== null && !sameTitleSet(selected, assigned);

  const saveMutation = useUpdateMyTitlesMutation(orgId, membership?.user.id);

  const toggle = (id: string) => {
    if (!membership) return;
    setSelected((prev) => {
      const base = prev ?? assigned;
      return base.includes(id)
        ? base.filter((titleId) => titleId !== id)
        : [...base, id];
    });
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const discardSheetRef = useRef<DiscardChangesSheetRef>(null);

  // Guards the header back button only. Android hardware back and browser back
  // are not intercepted: `usePreventRemove` isn't in expo-router's public API,
  // and losing an unsaved staged selection is non-destructive.
  const onBack = () => {
    if (dirty) discardSheetRef.current?.present();
    else goBack();
  };

  const onSave = () =>
    saveMutation.mutate(
      { titles: selectedIds },
      {
        onSuccess: () => {
          toast.show({ variant: "success", message: "Saved", size: "micro" });
          goBack();
        },
        onError: (error) =>
          toast.show({ variant: "error", message: getErrorMessage(error) }),
      },
    );

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "My titles",
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={8}
              onPress={onBack}
              className="p-1 active:opacity-60"
            >
              <ChevronLeft size={24} color={colors.textMain} />
            </Pressable>
          ),
          // Save appears only once the selection actually differs — a Save that
          // is always present but usually a no-op invites pointless writes.
          headerRight: () =>
            !dirty ? null : saveMutation.isPending ? (
              <View className="px-3">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save titles"
                hitSlop={8}
                onPress={onSave}
                className="p-1 active:opacity-60"
              >
                <Text variant="label" tone="primary">
                  Save
                </Text>
              </Pressable>
            ),
        }}
      />

      {membershipQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text tone="muted" className="text-center">
            {getErrorMessage(membershipQuery.error)}
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            onPress={() => membershipQuery.refetch()}
          />
        </View>
      ) : !membershipQuery.isPending && !membership ? (
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text tone="muted" className="text-center">
            We couldn’t find your membership in this organization.
          </Text>
          <Button
            variant="secondary"
            label="Try again"
            onPress={() => membershipQuery.refetch()}
          />
        </View>
      ) : (
        <View className="w-full max-w-2xl flex-1 self-center">
          <StickySearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search titles"
            scrollY={scrollY}
          />
          {selected !== null ? (
            <SelectedCountHeader count={selectedIds.length} />
          ) : null}
          <FlashList
            data={titles}
            keyExtractor={(title) => title.id}
            renderItem={({ item }) => (
              <SelectableTitleRow
                title={item}
                selected={selectedIds.includes(item.id)}
                disabled={!membership}
                onToggle={() => toggle(item.id)}
              />
            )}
            ItemSeparatorComponent={TitleRowSeparator}
            ListEmptyComponent={
              (titlesQuery.isPending || membershipQuery.isPending) &&
              !!orgId ? (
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
                      : "No titles in this organization yet."}
                  </Text>
                  {debounced ? null : (
                    <Text
                      variant="bodySmall"
                      tone="muted"
                      className="text-center"
                    >
                      An admin adds titles from the Titles screen.
                    </Text>
                  )}
                </View>
              )
            }
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            {...refreshProps}
            {...listScrollProps}
            // Top-anchored list, same reasoning as the titles manager: the
            // default maintainVisibleContentPosition would scroll the search
            // header off-screen when the list re-sorts.
            maintainVisibleContentPosition={{ disabled: true }}
          />
        </View>
      )}

      <DiscardChangesSheet ref={discardSheetRef} onDiscard={goBack} />
    </View>
  );
}
