import { View } from "react-native";

import { Text } from "./Text";

/** Color families a tile can carry, mapped to theme tokens below. */
export type StatTileTone = "neutral" | "warning" | "success";

type ToneStyle = {
  /** Tinted tile background (semantic Tailwind class). */
  container: string;
  /** Value color, expressed as a `Text` tone. */
  text: "default" | "warning" | "success";
  /** Label color. Tinted tiles carry the tone through the label too; the
   *  untinted tile keeps the muted label so it stays a quiet caption. */
  label: "muted" | "warning" | "success";
};

const toneStyles: Record<StatTileTone, ToneStyle> = {
  neutral: { container: "bg-surface-strong", text: "default", label: "muted" },
  warning: { container: "bg-warning-soft", text: "warning", label: "warning" },
  success: { container: "bg-success-soft", text: "success", label: "success" },
};

export interface StatTileProps {
  label: string;
  value: string;
  /** Tint family for the background + value. Defaults to the untinted fill. */
  tone?: StatTileTone;
  /**
   * Render the value in the muted tone — for a placeholder like "Not set"
   * rather than a real number. Overrides the tone's value color.
   */
  muted?: boolean;
}

/**
 * A labeled tile for a key reference number (Min, Par, a threshold). Larger and
 * higher-contrast than a pill so the value reads at a glance rather than as
 * fine print. Takes `flex-1`, so a row of them shares the width evenly —
 * intended for a `flex-row gap-3` inside a card.
 */
export function StatTile({
  label,
  value,
  tone = "neutral",
  muted = false,
}: StatTileProps) {
  const style = toneStyles[tone];

  return (
    <View
      className={`flex-1 rounded-brand-input px-3 py-2.5 ${style.container}`}
    >
      <Text variant="overline" tone={style.label}>
        {label}
      </Text>
      <Text variant="h4" tone={muted ? "muted" : style.text} className="mt-0.5">
        {value}
      </Text>
    </View>
  );
}
