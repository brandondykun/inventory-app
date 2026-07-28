import { ChevronRight } from "lucide-react-native";
import { useRef } from "react";
import { Pressable, View } from "react-native";

import { type BottomSheetRef } from "@/components/ui/BottomSheet";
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
 * The Item Details "Par level" card: a pressable row showing this item's min/par
 * (or "Set par level" when none exists yet) that opens the edit sheet. The
 * template fetch resolves the exact scoped line (with its id + template id) that
 * the sheet PATCHes; while it loads the row stays non-pressable. The card's
 * displayed values come from the overview `item`, which the sheet's mutations
 * invalidate, so they refresh after a save.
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
  const parText =
    item.par !== null
      ? [
          item.min !== null ? `Min ${formatQty(item.min)}` : null,
          `Par ${formatQty(item.par)}${uom ? ` ${uom}` : ""}`,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Set par level";

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Edit par level"
        disabled={templateQuery.isPending}
        onPress={() => sheetRef.current?.present()}
        className="mt-4 flex-row items-center justify-between rounded-brand-card border border-border bg-card px-4 py-3.5 active:opacity-70"
      >
        <Text variant="body" tone="muted">
          Par level
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Text
            variant="body"
            className="font-semibold"
            tone={item.par !== null ? "default" : "muted"}
          >
            {parText}
          </Text>
          <ChevronRight size={18} color={colors.textMuted} />
        </View>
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
