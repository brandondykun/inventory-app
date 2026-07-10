import { Link } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import {
  AtParIcon,
  BelowMinIcon,
  BelowParIcon,
  ExpiringIcon,
  LocationIcon,
  NoItemsIcon,
  ParTemplateIcon,
  type AppIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import {
  getLocationStatusBadges,
  getLocationSubtitle,
  type LocationBadgeKind,
} from "../location-status";

export interface LocationCardProps {
  id: string;
  name: string;
  /** Resolved unit-type label; falls back to a generic descriptor when unset. */
  unitTypeName?: string;
  /** Subtree roll-up summary; all optional (absent until the backend serves
   *  them, in which case no count or status footer renders). */
  itemCount?: number;
  belowMinCount?: number;
  belowParCount?: number;
  expiringSoonCount?: number;
  hasParTemplate?: boolean;
}

/** The registry icon for each badge kind. */
const badgeIcons: Record<LocationBadgeKind, AppIcon> = {
  "below-min": BelowMinIcon,
  "below-par": BelowParIcon,
  expiring: ExpiringIcon,
  "at-par": AtParIcon,
  "no-template": ParTemplateIcon,
  "no-items": NoItemsIcon,
};

/**
 * A single location in the inventory list. The whole card is a pressable link to
 * the location's detail screen. A location icon sits in a tinted square on the
 * left; the subtitle shows the unit type and item count, and a status footer
 * summarizes par/expiration health via tinted badges.
 */
export function LocationCard({
  id,
  name,
  unitTypeName,
  itemCount,
  belowMinCount,
  belowParCount,
  expiringSoonCount,
  hasParTemplate,
}: LocationCardProps) {
  const colors = useThemeColors();
  const subtitle = getLocationSubtitle(unitTypeName, itemCount);
  const badges = getLocationStatusBadges({
    hasParTemplate,
    belowMinCount,
    belowParCount,
    expiringSoonCount,
    itemCount,
  });

  return (
    <Link href={{ pathname: "/locations/[id]", params: { id } }} asChild>
      <Pressable className="gap-3 rounded-brand-card border border-border bg-card p-4 shadow-sm hover:border-primary active:opacity-80">
        <View className="flex-row items-center gap-4">
          <View className="h-12 w-12 items-center justify-center rounded-brand-input bg-surface-strong">
            <LocationIcon size={22} color={colors.primary} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text variant="title" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="bodySmall" tone="muted" numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <ChevronRight size={20} color={colors.textMuted} />
        </View>
        {badges.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {badges.map((badge) => (
              <StatusBadge
                key={badge.kind}
                tone={badge.tone}
                icon={badgeIcons[badge.kind]}
                label={badge.label}
              />
            ))}
          </View>
        ) : null}
      </Pressable>
    </Link>
  );
}
