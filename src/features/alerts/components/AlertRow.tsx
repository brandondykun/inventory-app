import { Link } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import {
  BelowMinIcon,
  BelowParIcon,
  ExpiringIcon,
  type AppIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import { alertPresentation, type AlertKind } from "../alert-display";
import type { Alert } from "../types";

export interface AlertRowProps {
  alert: Alert;
}

/** The left-square icon for each alert kind (colored by tone at the call site). */
const kindIcons: Record<AlertKind, AppIcon> = {
  "out-of-stock": BelowMinIcon,
  "below-min": BelowMinIcon,
  "below-par": BelowParIcon,
  expiring: ExpiringIcon,
};

/**
 * A single alert in the list. The whole row is a pressable link to the alert's
 * detail screen. A tone-tinted icon square keys off the alert kind; the title is
 * the item, the subtitle its location trail, and a detail line plus a status
 * badge convey the alert at a glance.
 */
export function AlertRow({ alert }: AlertRowProps) {
  const colors = useThemeColors();
  const { kind, tone, badgeLabel, detail } = alertPresentation(alert);
  const Icon = kindIcons[kind];

  // Danger vs warning drives both the icon tint and its tinted square.
  const isDanger = tone === "danger";
  const iconColor = isDanger ? colors.error : colors.warning;
  const squareClass = isDanger ? "bg-error-soft" : "bg-warning-soft";
  const badgeIcon: AppIcon = Icon;

  return (
    <Link
      href={{ pathname: "/alerts/[alertId]", params: { alertId: alert.id } }}
      asChild
    >
      <Pressable className="gap-3 rounded-brand-card border border-border bg-card p-4 shadow-sm hover:border-primary active:opacity-80">
        <View className="flex-row items-center gap-4">
          <View
            className={`h-12 w-12 items-center justify-center rounded-brand-input ${squareClass}`}
          >
            <Icon size={22} color={iconColor} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text variant="title" numberOfLines={1}>
              {alert.item_name}
            </Text>
            <Text variant="bodySmall" tone="muted" numberOfLines={1}>
              {alert.unit_path || alert.unit_name}
            </Text>
          </View>
          <ChevronRight size={20} color={colors.textMuted} />
        </View>
        <View className="flex-row flex-wrap items-center gap-2">
          <StatusBadge tone={tone} icon={badgeIcon} label={badgeLabel} />
          <Text variant="bodySmall" tone="muted" numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}
