import { FlashList } from "@shopify/flash-list";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { MoreVertical } from "lucide-react-native";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AddItemIcon,
  AddSubunitIcon,
  ParTemplateIcon,
} from "@/components/icons";
import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { ItemRow } from "../components/ItemRow";
import { KitRow } from "../components/KitRow";
import { LocationActionsSheet } from "../components/LocationActionsSheet";
import { LocationDetailEmpty } from "../components/LocationDetailEmpty";
import { LocationDetailHeader } from "../components/LocationDetailHeader";
import { SubUnitCard } from "../components/SubUnitCard";
import { useUnitOverviewQuery } from "../queries";
import { buildDetailRows } from "./location-detail-rows";

/**
 * Location detail: one unit's direct items + link cards to its child units.
 * Recursive — tapping a child card opens this same screen for that child. Header
 * counts span the whole subtree so below-par is visible without drilling in.
 */
export function LocationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orgId } = useActiveOrganization();
  const overviewQuery = useUnitOverviewQuery(orgId, id);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const menuRef = useRef<BottomSheetRef>(null);

  const overview = overviewQuery.data;
  const rows = useMemo(
    () =>
      overview
        ? buildDetailRows(overview.children, overview.items, expanded)
        : [],
    [overview, expanded],
  );

  const toggle = (itemId: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });

  const goCreateSubdivision = () =>
    router.push({
      pathname: "/locations/create-subdivision",
      params: { parent: id, parentName: overview?.name ?? "" },
    });

  const goAddItems = () =>
    router.push({
      pathname: "/locations/add-items",
      params: { id, name: overview?.name ?? "" },
    });

  const goCreateParTemplate = () =>
    router.push({
      pathname: "/locations/create-par-template",
      params: { id, name: overview?.name ?? "" },
    });

  const goItem = (itemId: string) =>
    router.push({
      pathname: "/locations/items/[itemId]",
      params: { itemId, unitId: id },
    });

  const isEmpty =
    !!overview && overview.items.length === 0 && overview.children.length === 0;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: overview?.name ?? "Location",
          headerRight: () => (
            <Pressable
              onPress={() => menuRef.current?.present()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Location actions"
              className="active:opacity-60"
            >
              <MoreVertical size={22} color={colors.textMain} />
            </Pressable>
          ),
        }}
      />

      {overviewQuery.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : overviewQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-4 px-8">
          <Text tone="muted" className="text-center">
            {getErrorMessage(overviewQuery.error)}
          </Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => overviewQuery.refetch()}
          />
        </View>
      ) : !overview ? (
        // Defensive fallback: query has settled without pending/error but data
        // isn't populated yet. Narrows `overview` for the branches below.
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : isEmpty ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          <LocationDetailHeader
            name={overview.name}
            unitTypeName={overview.unit_type?.name ?? null}
            itemCount={overview.subtree_item_count}
            belowMinCount={overview.subtree_below_min_count}
            belowParCount={overview.subtree_below_par_count}
          />
          <LocationDetailEmpty
            onAddItems={goAddItems}
            onCreateSubdivision={goCreateSubdivision}
            onCreateParTemplate={goCreateParTemplate}
          />
        </ScrollView>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item: row, index }) => {
            if (row.kind === "subunit") {
              // Sub-unit cards are already self-contained bordered cards; a
              // bottom margin gives visual room between them and the item
              // block below.
              return (
                <View className="mb-3">
                  <SubUnitCard data={row.data} />
                </View>
              );
            }

            // Contiguous item/kit/subitem rows read as one grouped card, built
            // from two nested views. The OUTER view carries the border + corner
            // radius but NOT overflow-hidden: combining overflow-hidden with a
            // border and a radius makes RN clip the border stroke itself at the
            // rounded corners (the "shaved corner" artifact). The INNER view
            // carries overflow-hidden + the matching radius to clip each row's
            // square `bg-card` to the rounded shape, and has no border of its
            // own. Side + bottom borders sit on every row (separators + the
            // card's bottom edge); the first adds the top border + rounded top,
            // the last rounds the bottom.
            const isGroupStart =
              index === 0 || rows[index - 1].kind === "subunit";
            const isGroupEnd = index === rows.length - 1;
            const outerClassName = [
              "border-x border-b border-border bg-card",
              isGroupStart ? "rounded-t-brand-card border-t" : "",
              isGroupEnd ? "rounded-b-brand-card mb-3" : "",
            ]
              .filter(Boolean)
              .join(" ");
            const clipClassName = [
              "overflow-hidden",
              isGroupStart ? "rounded-t-brand-card" : "",
              isGroupEnd ? "rounded-b-brand-card" : "",
            ]
              .filter(Boolean)
              .join(" ");

            const content =
              row.kind === "subitem" ? (
                <ItemRow
                  data={row.data}
                  nested
                  onPress={() => goItem(row.data.id)}
                />
              ) : row.data.children.length > 0 ? (
                <KitRow
                  data={row.data}
                  expanded={expanded.has(row.data.id)}
                  onToggle={() => toggle(row.data.id)}
                />
              ) : (
                <ItemRow data={row.data} onPress={() => goItem(row.data.id)} />
              );

            return (
              <View className={outerClassName}>
                <View className={clipClassName}>{content}</View>
              </View>
            );
          }}
          ListHeaderComponent={
            <View>
              <LocationDetailHeader
                name={overview.name}
                unitTypeName={overview.unit_type?.name ?? null}
                itemCount={overview.subtree_item_count}
                belowMinCount={overview.subtree_below_min_count}
                belowParCount={overview.subtree_below_par_count}
              />
              {/* First-class action bar — kept above the list so it stays
                  reachable no matter how long the item list grows. The primary
                  "Add item" button flexes to fill; the two square icon buttons
                  are the same height/radius so the three read as one bar. */}
              <View className="mb-3 flex-row gap-3">
                <View className="flex-1">
                  <Button
                    label="Add item"
                    icon={
                      <AddItemIcon
                        size={18}
                        color={colors.primaryForeground}
                      />
                    }
                    onPress={goAddItems}
                  />
                </View>
                <HeaderIconAction
                  label="Add a sub-unit"
                  icon={<AddSubunitIcon size={20} color={colors.textMain} />}
                  onPress={goCreateSubdivision}
                />
                <HeaderIconAction
                  label="Create a par template"
                  icon={<ParTemplateIcon size={20} color={colors.textMain} />}
                  onPress={goCreateParTemplate}
                />
              </View>
            </View>
          }
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: insets.bottom + 24,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      <LocationActionsSheet
        ref={menuRef}
        locationName={overview?.name}
        onAddItems={goAddItems}
        onCreateSubdivision={goCreateSubdivision}
        onCreateParTemplate={goCreateParTemplate}
      />
    </View>
  );
}

/**
 * Square, icon-only companion button to the primary "Add item" action in the
 * detail header. Matches Button's height (h-12) and radius so the action bar
 * reads as one row.
 */
function HeaderIconAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center rounded-brand-btn border border-border bg-surface active:opacity-80 hover:opacity-90"
    >
      {icon}
    </Pressable>
  );
}
