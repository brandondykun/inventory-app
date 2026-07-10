import { Link } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { BelowMinIcon, BelowParIcon, SubunitIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { SubUnitSummary } from "../types";

/** A tappable card linking into a child unit's own detail screen. */
export function SubUnitCard({ data }: { data: SubUnitSummary }) {
  const colors = useThemeColors();
  const meta = [
    `${data.direct_item_count} ${data.direct_item_count === 1 ? "item" : "items"}`,
  ];
  if (data.direct_subunit_count > 0) {
    meta.push(
      `${data.direct_subunit_count} ${data.direct_subunit_count === 1 ? "sub-unit" : "sub-units"}`,
    );
  }
  return (
    <Link
      href={{ pathname: "/locations/[id]", params: { id: data.id } }}
      asChild
    >
      <Pressable className="flex-row items-center gap-3 rounded-brand-card border border-border bg-card px-4 py-3 active:opacity-70">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
          <SubunitIcon size={20} color={colors.primary} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="body" className="font-semibold">
            {data.name}
          </Text>
          <Text variant="caption" tone="muted">
            {meta.join(" · ")}
          </Text>
        </View>
        {data.below_min_count > 0 ? (
          <View className="flex-row items-center gap-1">
            <BelowMinIcon size={14} color={colors.error} />
            <Text variant="caption" tone="error" className="font-semibold">
              {data.below_min_count}
            </Text>
          </View>
        ) : null}
        {data.below_par_count > 0 ? (
          <View className="flex-row items-center gap-1">
            <BelowParIcon size={14} color={colors.warning} />
            <Text variant="caption" tone="warning" className="font-semibold">
              {data.below_par_count}
            </Text>
          </View>
        ) : null}
        <ChevronRight size={18} color={colors.textMuted} />
      </Pressable>
    </Link>
  );
}
