import { Fragment } from "react";
import { View } from "react-native";

import {
  ItemIcon,
  LocationIcon,
  MembersIcon,
  TitleIcon,
  UnitOfMeasureIcon,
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
  onManageTitles: () => void;
  onManageLocations: () => void;
  onManageItems: () => void;
  onManageUnitsOfMeasure: () => void;
}

interface RowConfig {
  key: string;
  resource: CountedResource;
  label: string;
  subtitle: string;
  Icon: AppIcon;
}

// Unit types (location + sub-unit) live in their own section — they share one
// pooled limit, which a flat per-resource row can't represent honestly.
const ROWS: RowConfig[] = [
  { key: "members", resource: "members", label: "Team members", subtitle: "Tap to manage", Icon: MembersIcon },
  { key: "titles", resource: "titles", label: "Titles", subtitle: "Tap to manage", Icon: TitleIcon },
  { key: "locations", resource: "locations", label: "Locations", subtitle: "Tap to manage", Icon: LocationIcon },
  { key: "items", resource: "items", label: "Items", subtitle: "Tap to manage", Icon: ItemIcon },
  { key: "units_of_measure", resource: "units_of_measure", label: "Units of measure", subtitle: "Tap to manage", Icon: UnitOfMeasureIcon },
];

/** The "Plan usage" section: four resource rows fed by the subscription. */
export function PlanUsageSection({
  subscription,
  onManageMembers,
  onManageTitles,
  onManageLocations,
  onManageItems,
  onManageUnitsOfMeasure,
}: PlanUsageSectionProps) {
  const colors = useThemeColors();

  const onPressByKey: Record<string, () => void> = {
    members: onManageMembers,
    titles: onManageTitles,
    locations: onManageLocations,
    items: onManageItems,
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
            <Fragment key={row.key}>
              {i > 0 ? <View className="mx-4 h-px bg-border" /> : null}
              <PlanUsageRow
                icon={<row.Icon size={20} color={colors.primary} />}
                label={row.label}
                subtitle={row.subtitle}
                used={data.used}
                capLabel={data.capLabel}
                atLimit={data.atLimit}
                onPress={onPressByKey[row.key]}
              />
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}
