import { View } from "react-native";

import { Text } from "./Text";

export interface StatTileProps {
  label: string;
  value: string;
  /**
   * Render the value in the muted tone — for a placeholder like "Not set"
   * rather than a real number.
   */
  muted?: boolean;
}

/**
 * A labeled tile for a key reference number (Min, Par, a threshold). Larger and
 * higher-contrast than a pill so the value reads at a glance rather than as
 * fine print. Takes `flex-1`, so a row of them shares the width evenly —
 * intended for a `flex-row gap-3` inside a card.
 */
export function StatTile({ label, value, muted = false }: StatTileProps) {
  return (
    <View className="flex-1 rounded-brand-input bg-surface-strong px-3 py-2.5">
      <Text variant="overline" tone="muted">
        {label}
      </Text>
      <Text variant="h4" tone={muted ? "muted" : "default"} className="mt-0.5">
        {value}
      </Text>
    </View>
  );
}
