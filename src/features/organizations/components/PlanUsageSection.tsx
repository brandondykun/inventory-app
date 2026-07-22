import { Fragment } from "react";
import { View } from "react-native";

import {
  ItemIcon,
  LocationIcon,
  MembersIcon,
  UnitOfMeasureIcon,
  UnitTypeIcon,
  type AppIcon,
} from "@/components/icons";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { usageRow } from "../plan-usage";
import type { CountedResource, Subscription } from "../types";
import { PlanUsageRow } from "./PlanUsageRow";

interface PlanUsageSectionProps {
  subscription: Subscription;
  onManageMembers: () => void;
  onManageLocations: () => void;
  onManageItems: () => void;
  onManageUnitTypes: () => void;
  onManageUnitsOfMeasure: () => void;
}

interface RowConfig {
  resource: CountedResource;
  label: string;
  subtitle: string;
  Icon: AppIcon;
}

const ROWS: RowConfig[] = [
  { resource: "members", label: "Team members", subtitle: "Tap to manage", Icon: MembersIcon },
  { resource: "locations", label: "Locations", subtitle: "Tap to manage", Icon: LocationIcon },
  { resource: "items", label: "Items", subtitle: "Tap to manage", Icon: ItemIcon },
  { resource: "unit_types", label: "Sub-unit types", subtitle: "Tap to manage", Icon: UnitTypeIcon },
  { resource: "units_of_measure", label: "Units of measure", subtitle: "Tap to manage", Icon: UnitOfMeasureIcon },
];

/** The "Plan usage" section: five resource rows fed by the subscription. */
export function PlanUsageSection({
  subscription,
  onManageMembers,
  onManageLocations,
  onManageItems,
  onManageUnitTypes,
  onManageUnitsOfMeasure,
}: PlanUsageSectionProps) {
  const colors = useThemeColors();

  const onPressByResource: Partial<Record<CountedResource, () => void>> = {
    members: onManageMembers,
    locations: onManageLocations,
    items: onManageItems,
    unit_types: onManageUnitTypes,
    units_of_measure: onManageUnitsOfMeasure,
  };

  return (
    <View className="gap-2">
      <Text variant="overline" tone="muted">
        Plan usage
      </Text>
      <View className="overflow-hidden rounded-brand-card border border-border bg-card">
        {ROWS.map((row, i) => {
          const data = usageRow(subscription, row.resource);
          return (
            <Fragment key={row.resource}>
              {i > 0 ? <View className="mx-4 h-px bg-border" /> : null}
              <PlanUsageRow
                icon={<row.Icon size={20} color={colors.primary} />}
                label={row.label}
                subtitle={row.subtitle}
                used={data.used}
                capLabel={data.capLabel}
                atLimit={data.atLimit}
                onPress={onPressByResource[row.resource]}
              />
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}
