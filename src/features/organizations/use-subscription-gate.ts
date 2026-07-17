import { useRouter } from "expo-router";
import { useCallback } from "react";

import { useEntitlements } from "./hooks";
import type { GateCopy } from "./subscription-gate-copy";
import type { CountedResource } from "./types";

/**
 * Gate a resource-create action behind the org's plan limit. `guard` runs
 * `onAllowed` when another `resource` can be added (or while the subscription is
 * still loading — permissive); otherwise it routes to the full-screen gate and
 * does NOT run `onAllowed`, so a blocked user never reaches the create form.
 * `overrides` customize the gate copy for this call site.
 *
 * A plain hook, not a provider: `useEntitlements` runs only where a call site
 * uses `guard` — inside signed-in screens — so it never fetches while signed out.
 */
export function useSubscriptionGate() {
  const router = useRouter();
  const { canAddResource } = useEntitlements();

  const guard = useCallback(
    (
      resource: CountedResource,
      onAllowed: () => void,
      overrides?: Partial<GateCopy>,
    ) => {
      if (canAddResource(resource)) {
        onAllowed();
        return;
      }
      router.push({
        pathname: "/subscription-gate",
        params: { resource, ...overrides },
      });
    },
    [canAddResource, router],
  );

  return { guard };
}
