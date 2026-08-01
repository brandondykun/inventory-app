import type { CountedResource } from "./types";

/** Copy shown by the subscription gate modal for one blocked action. */
export interface GateCopy {
  title: string;
  body: string;
  upgradeLabel: string;
  dismissLabel: string;
}

const DEFAULTS: Record<CountedResource, Pick<GateCopy, "title" | "body">> = {
  locations: {
    title: "Location limit reached",
    body: "You've reached the number of locations your plan allows. Upgrade to add more.",
  },
  items: {
    title: "Item limit reached",
    body: "You've reached the number of items your plan allows. Upgrade to add more.",
  },
  members: {
    title: "Member limit reached",
    body: "You've reached the number of members your plan allows. Upgrade to invite more.",
  },
  titles: {
    title: "Title limit reached",
    body: "You've reached the number of titles your plan allows. Upgrade to add more.",
  },
  units_of_measure: {
    title: "Unit-of-measure limit reached",
    body: "You've reached the number of units of measure your plan allows. Upgrade to add more.",
  },
  // Location types and sub-unit types share one `unit_types` pool, so the copy
  // stays level-neutral ("unit types") — it's shown from both managers and the
  // add-a-location flow.
  unit_types: {
    title: "Unit-type limit reached",
    body: "You've reached the number of unit types your plan allows. Upgrade to add more.",
  },
};

const BUTTON_DEFAULTS = {
  upgradeLabel: "Upgrade plan",
  dismissLabel: "Not now",
} as const;

/**
 * Resolve the copy for a blocked resource action, letting a call site override
 * any field. Defaults come first so overrides win; untouched fields are kept.
 */
export function resolveGateCopy(
  resource: CountedResource,
  overrides?: Partial<GateCopy>,
): GateCopy {
  return { ...DEFAULTS[resource], ...BUTTON_DEFAULTS, ...overrides };
}
