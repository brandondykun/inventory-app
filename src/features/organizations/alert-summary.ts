import type { AlertSummary } from "./types";

/** One category of the alerts breakdown, with its share of the total. */
export interface AlertSegment {
  key: "out_of_stock" | "below_min" | "below_par" | "expiring_soon";
  label: string;
  count: number;
  /** Share of `total_count`, in `0..1`. `0` when there are no alerts. */
  fraction: number;
}

/** Whether the org has any alerts to surface. */
export function hasAlerts(summary: AlertSummary): boolean {
  return summary.total_count > 0;
}

/**
 * The four alert categories with their proportional share of the total, in
 * display order (out of stock → below min → below par → expiring). Fractions sum
 * to ~1 when there is at least one alert, and are all `0` when the org is clear
 * (guards the divide-by-zero).
 */
export function alertSegments(summary: AlertSummary): AlertSegment[] {
  const total = summary.total_count;
  const frac = (n: number) => (total > 0 ? n / total : 0);
  return [
    {
      key: "out_of_stock",
      label: "Out of stock",
      count: summary.out_of_stock_count,
      fraction: frac(summary.out_of_stock_count),
    },
    {
      key: "below_min",
      label: "Below min",
      count: summary.below_min_count,
      fraction: frac(summary.below_min_count),
    },
    {
      key: "below_par",
      label: "Below par",
      count: summary.below_par_count,
      fraction: frac(summary.below_par_count),
    },
    {
      key: "expiring_soon",
      label: "Expiring",
      count: summary.expiring_soon_count,
      fraction: frac(summary.expiring_soon_count),
    },
  ];
}
