import { Fragment } from "react";
import { View } from "react-native";

import { LocationIcon, UnitTypeIcon, type AppIcon } from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { usageRow } from "../plan-usage";
import type { Subscription } from "../types";
import { PlanUsageRow } from "./PlanUsageRow";

interface UnitTypesUsageSectionProps {
  subscription: Subscription;
  /** Per-level counts; `undefined` while the list query is still loading. */
  locationTypeCount: number | undefined;
  subUnitTypeCount: number | undefined;
  onManageLocationTypes: () => void;
  onManageUnitTypes: () => void;
}

interface RowConfig {
  key: string;
  label: string;
  Icon: AppIcon;
}

const ROWS: RowConfig[] = [
  { key: "location_types", label: "Location types", Icon: LocationIcon },
  { key: "unit_types", label: "Sub-unit types", Icon: UnitTypeIcon },
];

/**
 * Unit types usage: location types and sub-unit types draw from a single pooled
 * `unit_types` limit, so the shared `used / cap` sits in the section header and
 * each row shows only its own per-level count. Two entry points, one pool.
 */
export function UnitTypesUsageSection({
  subscription,
  locationTypeCount,
  subUnitTypeCount,
  onManageLocationTypes,
  onManageUnitTypes,
}: UnitTypesUsageSectionProps) {
  const colors = useThemeColors();
  const pool = usageRow(subscription, "unit_types");

  const countByKey: Record<string, number | undefined> = {
    location_types: locationTypeCount,
    unit_types: subUnitTypeCount,
  };
  const onPressByKey: Record<string, () => void> = {
    location_types: onManageLocationTypes,
    unit_types: onManageUnitTypes,
  };

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline justify-between">
        <Text variant="overline" tone="muted">
          Unit types
        </Text>
        <View className="flex-row items-baseline">
          <Text variant="label" tone={pool.atLimit ? "warning" : "default"}>
            {pool.used}
          </Text>
          <Text variant="caption" tone="muted">
            {" / "}
            {pool.capLabel}
          </Text>
        </View>
      </View>
      <View className="overflow-hidden rounded-brand-card border border-border bg-card">
        {ROWS.map((row, i) => {
          const count = countByKey[row.key];
          return (
            <Fragment key={row.key}>
              {i > 0 ? <View className="mx-4 h-px bg-border" /> : null}
              <PlanUsageRow
                icon={<row.Icon size={20} color={colors.primary} />}
                label={row.label}
                subtitle="Tap to manage"
                used={count ?? "—"}
                atLimit={false}
                onPress={onPressByKey[row.key]}
              />
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}
