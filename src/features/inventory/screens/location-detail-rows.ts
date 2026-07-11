import type { OverviewItem, SubUnitSummary } from "../types";

/** A single FlashList row. `item` is a leaf or a kit header; `subitem` is a
 *  nested child shown only while its kit is expanded. */
export type DetailRow =
  | { key: string; kind: "subunit"; data: SubUnitSummary }
  | { key: string; kind: "item"; data: OverviewItem }
  | { key: string; kind: "subitem"; data: OverviewItem; parentId: string };

/** Flatten child units then items into rows. A kit's sub-items are appended
 *  right after it only when its id is in `expanded`. */
export function buildDetailRows(
  children: SubUnitSummary[],
  items: OverviewItem[],
  expanded: Set<string>,
): DetailRow[] {
  const rows: DetailRow[] = [];
  for (const child of children) {
    rows.push({ key: `subunit:${child.id}`, kind: "subunit", data: child });
  }
  for (const item of items) {
    rows.push({ key: `item:${item.id}`, kind: "item", data: item });
    if (item.children.length > 0 && expanded.has(item.id)) {
      for (const sub of item.children) {
        rows.push({
          key: `subitem:${sub.id}`,
          kind: "subitem",
          data: sub,
          parentId: item.id,
        });
      }
    }
  }
  return rows;
}

/** Format a decimal string for display, dropping trailing zeros ("2.00" -> "2"). */
export function formatQty(value: string): string {
  return String(Number(value));
}

/** "2026-08-17" -> "8/17/26" — compact numeric date for tight rows. */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
    timeZone: "UTC",
  });
}

/** "2026-07-01" -> "Jul 1, 2026". */
export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Subtitle for an item row: nearest expiry for expiration-tracked items,
 *  else sku/description, else null. */
export function itemSubtitle(item: OverviewItem): string | null {
  if (item.tracks_expiration && item.nearest_expiration) {
    return `Exp ${formatMonthYear(item.nearest_expiration)}`;
  }
  return item.sku || item.description || null;
}
