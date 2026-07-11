/**
 * Pure derivations for the Item Details screen — kept free of React/RN so they
 * unit-test as plain logic. The screen maps the returned `tone`s to theme tokens
 * and renders the labels.
 */
import type { OverviewItem, StockAdjustment } from "./types";
import { formatQty, formatMonthYear } from "./screens/location-detail-rows";

/**
 * Depth-first search for an item by id within an overview's item list. Items
 * nest via `children` (kits/containers), so a tapped sub-item is found by
 * recursing. Returns null when the id isn't in this unit's item tree.
 */
export function findOverviewItem(
  items: OverviewItem[],
  id: string,
): OverviewItem | null {
  for (const item of items) {
    if (item.id === id) return item;
    const found = findOverviewItem(item.children, id);
    if (found) return found;
  }
  return null;
}

/** Semantic tone for the on-hand status line — resolved to a theme color. */
export type OnHandTone = "error" | "warning" | "success" | "muted";

/** The on-hand card's derived state: how to color it, what to say, and how full
 *  the progress bar sits (null when there's no par target to measure against). */
export interface OnHandStatus {
  tone: OnHandTone;
  label: string;
  /** on-hand ÷ par, clamped to [0, 1]; null when the item has no par here. */
  progress: number | null;
}

/** Round away binary-float noise from a subtraction, then drop trailing zeros. */
function trimNumber(n: number): string {
  return String(Number(n.toFixed(2)));
}

/**
 * Derive the on-hand card status from an item's stock vs. its par target. The
 * `below_min`/`below_par` flags come pre-computed from the API (exclusive tiers);
 * the "N below par" figure is how far on-hand sits under the par target. With no
 * par set here, there's nothing to measure — a calm "No par set" with no bar.
 */
export function getOnHandStatus(
  item: Pick<OverviewItem, "on_hand" | "par" | "below_min" | "below_par">,
): OnHandStatus {
  const onHand = Number(item.on_hand);
  const par = item.par !== null ? Number(item.par) : null;

  if (par === null || par <= 0) {
    return { tone: "muted", label: "No par set", progress: null };
  }

  const progress = Math.max(0, Math.min(1, onHand / par));
  const belowLabel = `${trimNumber(par - onHand)} below par`;

  if (item.below_min) {
    return { tone: "error", label: `${belowLabel} — restock now`, progress };
  }
  if (item.below_par) {
    return {
      tone: "warning",
      label: `${belowLabel} — restock recommended`,
      progress,
    };
  }
  return { tone: "success", label: "At par", progress };
}

/** A stock-adjustment ledger entry shaped for one Recent-activity row. */
export interface ActivityLine {
  /** Bold title, e.g. "Maya Chen used 2" or, sans author, "Used 2" / "Added +50". */
  title: string;
  /** Reason · date, e.g. "Cardiac call · Jun 26, 2026"; null when both absent. */
  subtitle: string | null;
  /** Add vs. remove — drives the +/− icon tile color. */
  direction: "add" | "remove";
}

/**
 * Shape one stock adjustment into a Recent-activity row. Author name is read from
 * `created_by_detail` when the backend expands it (see the item-details backend
 * brief); until then rows read without a name ("Used 2"). Signed quantity mirrors
 * the ledger direction (add → "+N", remove → "N").
 */
export function describeAdjustment(adj: StockAdjustment): ActivityLine {
  const qty = formatQty(adj.quantity);
  const isAdd = adj.adjustment_type === "add";
  const verb = isAdd ? "added" : "used";
  const signedQty = isAdd ? `+${qty}` : qty;
  const author = adj.created_by_detail?.name ?? null;

  const title = author
    ? `${author} ${verb} ${signedQty}`
    : `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${signedQty}`;

  const subtitle =
    [adj.reason, formatMonthYear(adj.created_at)].filter(Boolean).join(" · ") ||
    null;

  return { title, subtitle, direction: isAdd ? "add" : "remove" };
}
