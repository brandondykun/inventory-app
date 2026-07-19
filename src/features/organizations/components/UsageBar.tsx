import { View } from "react-native";

/** One proportional slice of a `UsageBar`. */
export interface UsageBarSegment {
  /** Share of the bar, in `0..1`. */
  fraction: number;
  /** Resolved color (from `useThemeColors`). */
  color: string;
}

/**
 * A thin horizontal bar split into proportional colored segments over a track.
 * A small gap keeps adjacent same-colored segments legible. Zero-fraction
 * segments render nothing; with no positive segment the empty track shows.
 */
export function UsageBar({ segments }: { segments: UsageBarSegment[] }) {
  return (
    <View className="h-2 flex-row gap-0.5 overflow-hidden rounded-full bg-surface-strong">
      {segments.map((seg, i) =>
        seg.fraction > 0 ? (
          <View
            key={i}
            className="rounded-full"
            style={{ flexGrow: seg.fraction, backgroundColor: seg.color }}
          />
        ) : null,
      )}
    </View>
  );
}
