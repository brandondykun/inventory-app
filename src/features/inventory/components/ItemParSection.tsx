import { useRef } from "react";
import { Pressable, View } from "react-native";

import { EditIcon } from "@/components/icons";
import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { StatTile } from "@/components/ui/StatTile";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { useUnitParTemplateQuery } from "../queries";
import { formatQty } from "../screens/location-detail-rows";
import type { OverviewItem } from "../types";
import { ParEditSheet } from "./ParEditSheet";

export interface ItemParSectionProps {
  item: OverviewItem;
  orgId: string | undefined;
  unitId: string;
}

/**
 * The Item Details "Par level" card: a pressable card showing this item's min and
 * par as labeled tiles (or "Set par level" when none exists yet) that opens the
 * edit sheet. Uses the same `StatTile` treatment as the alert detail screen's
 * condition hero, so the same two numbers read the same way in both places. The
 * template fetch resolves the exact scoped line (with its id + template id) that
 * the sheet PATCHes; while it loads the card stays non-pressable. The displayed
 * values come from the overview `item`, which the sheet's mutations invalidate,
 * so they refresh after a save.
 */
export function ItemParSection({ item, orgId, unitId }: ItemParSectionProps) {
  const colors = useThemeColors();
  const sheetRef = useRef<BottomSheetRef>(null);

  const templateQuery = useUnitParTemplateQuery(orgId, unitId);
  const line =
    templateQuery.data?.lines.find(
      (l) => l.item === item.id && l.scope_unit === unitId,
    ) ?? null;

  const uom = item.unit_of_measure?.abbreviation ?? "";
  const unit = uom ? ` ${uom}` : "";

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Edit par level"
        disabled={templateQuery.isPending}
        onPress={() => sheetRef.current?.present()}
        className="mt-4 rounded-brand-card border border-border bg-card p-4 active:opacity-70"
      >
        <View className="flex-row items-center justify-between">
          <Text variant="bodySmall" tone="muted">
            Par level
          </Text>
          {/* Pencil, not a chevron: this card opens an edit sheet in place, and
              a chevron would promise navigation to another screen. */}
          <EditIcon size={16} color={colors.textMuted} />
        </View>

        {item.par !== null ? (
          // Min keeps its tile when unset so the pair stays a stable two-column
          // grid, and so an absent min reads as something you can fill in rather
          // than as a missing row. The tints carry the same meaning they do in
          // stock status elsewhere — amber is the restock floor, green is the
          // target — so an unset min stays untinted rather than claiming a
          // threshold that doesn't exist.
          <View className="mt-3 flex-row gap-3">
            <StatTile
              label="Min"
              value={
                item.min !== null ? `${formatQty(item.min)}${unit}` : "Not set"
              }
              tone={item.min !== null ? "warning" : "neutral"}
              muted={item.min === null}
            />
            <StatTile
              label="Par"
              value={`${formatQty(item.par)}${unit}`}
              tone="success"
            />
          </View>
        ) : (
          <Text variant="h4" tone="muted" className="mt-1">
            Set par level
          </Text>
        )}
      </Pressable>

      <ParEditSheet
        ref={sheetRef}
        orgId={orgId}
        unitId={unitId}
        item={item}
        line={line}
        templateId={templateQuery.data?.id}
        onClose={() => sheetRef.current?.dismiss()}
      />
    </>
  );
}
