import { FlashList } from "@shopify/flash-list";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Plus, X } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { FAB } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  AddItemIcon,
  AddSubunitIcon,
  OverflowMenuIcon,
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

import { BrandTokens } from "@/theme/theme-tokens";

/**
 * Icon sources for the FAB speed-dial. Paper's `IconSource` calls a function
 * source directly with `{ size, color }`, so rendering our lucide icons this way
 * keeps the app's iconography (and avoids pulling in a Material icon font).
 */
type FabIconProps = { size: number; color: string };
const renderPlusIcon = ({ size, color }: FabIconProps) => (
  <Plus size={size} color={color} />
);
const renderCloseIcon = ({ size, color }: FabIconProps) => (
  <X size={size} color={color} />
);
const renderAddItemIcon = ({ size, color }: FabIconProps) => (
  <AddItemIcon size={size} color={color} />
);
const renderAddSubunitIcon = ({ size, color }: FabIconProps) => (
  <AddSubunitIcon size={size} color={color} />
);
const renderParTemplateIcon = ({ size, color }: FabIconProps) => (
  <ParTemplateIcon size={size} color={color} />
);

/**
 * Corner radius for the speed-dial action labels. The labels use the card fill,
 * so they take the card radius token; parsed to a number for RN's imperative
 * `borderRadius` (the tokens are px strings for Tailwind), mirroring Toast.tsx.
 */
const FAB_LABEL_RADIUS = parseInt(BrandTokens.borderRadius.button, 10);
// const FAB_LABEL_RADIUS = 10;

/**
 * Bottom padding that keeps scroll content clear of the floating FAB. The FAB is
 * a 56px button sitting 16px above the safe-area inset; adding its height plus a
 * gap on top of `insets.bottom` lands the last item just above the FAB instead
 * of behind it.
 */
const FAB_BOTTOM_CLEARANCE = 88;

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
  const [fabOpen, setFabOpen] = useState(false);
  const actionsSheetRef = useRef<BottomSheetRef>(null);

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
          // Only actionable once the location has loaded — there is nothing to
          // delete before `overview` resolves.
          headerRight: overview
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Location options"
                  hitSlop={8}
                  onPress={() => actionsSheetRef.current?.present()}
                  className="px-2 py-1 active:opacity-60"
                >
                  <OverflowMenuIcon size={24} color={colors.textMain} />
                </Pressable>
              )
            : undefined,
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
          contentContainerStyle={{
            paddingBottom: insets.bottom + FAB_BOTTOM_CLEARANCE,
          }}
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
            <LocationDetailHeader
              name={overview.name}
              unitTypeName={overview.unit_type?.name ?? null}
              itemCount={overview.subtree_item_count}
              belowMinCount={overview.subtree_below_min_count}
              belowParCount={overview.subtree_below_par_count}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: insets.bottom + FAB_BOTTOM_CLEARANCE,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Single action surface for the screen — the header bar and overflow
          menu were folded into this speed-dial. Rendered as the root view's
          last child (not via <Portal>) so its full-screen backdrop stays
          scoped to this screen and never floats over a pushed modal. Paper
          applies safe-area padding internally, so it clears the home bar. The
          FAB and each action are colored from tokens to match the app. */}
      <FAB.Group
        open={fabOpen}
        visible
        icon={fabOpen ? renderCloseIcon : renderPlusIcon}
        color={colors.primaryForeground}
        fabStyle={{ backgroundColor: colors.primary }}
        accessibilityLabel="Location actions"
        onStateChange={({ open }) => setFabOpen(open)}
        actions={[
          {
            icon: renderParTemplateIcon,
            label: "Manage par template",
            onPress: goCreateParTemplate,
            color: colors.textMain,
            labelTextColor: colors.textMain,
            style: { backgroundColor: colors.card },
            containerStyle: {
              backgroundColor: colors.card,
              borderRadius: FAB_LABEL_RADIUS,
            },
          },
          {
            icon: renderAddSubunitIcon,
            label: "Add a sub-unit",
            onPress: goCreateSubdivision,
            color: colors.textMain,
            labelTextColor: colors.textMain,
            style: { backgroundColor: colors.card },
            containerStyle: {
              backgroundColor: colors.card,
              borderRadius: FAB_LABEL_RADIUS,
            },
          },
          {
            icon: renderAddItemIcon,
            label: "Add item",
            onPress: goAddItems,
            color: colors.textMain,
            labelTextColor: colors.textMain,
            style: { backgroundColor: colors.card },
            containerStyle: {
              backgroundColor: colors.card,
              borderRadius: FAB_LABEL_RADIUS,
            },
          },
        ]}
      />

      {overview ? (
        <LocationActionsSheet
          ref={actionsSheetRef}
          orgId={orgId}
          unitId={id}
          parent={overview.parent}
          onEdit={() => {
            actionsSheetRef.current?.dismiss();
            router.push({
              pathname: "/locations/edit",
              params: { id, level: overview.parent ? "sub" : "top" },
            });
          }}
          onDeleted={() => {
            actionsSheetRef.current?.dismiss();
            router.back();
          }}
        />
      ) : null}
    </View>
  );
}
