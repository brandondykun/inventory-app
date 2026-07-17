import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { type BottomSheetRef } from "@/components/ui/BottomSheet";
import { useToast } from "@/components/ui/Toast";

import { SubscriptionGateModal } from "./components/SubscriptionGateModal";
import { useEntitlements } from "./hooks";
import { resolveGateCopy, type GateCopy } from "./subscription-gate-copy";
import type { CountedResource } from "./types";

interface GateState {
  copy: GateCopy;
  usage?: number;
  limit?: number | null;
}

interface SubscriptionGateContextValue {
  /**
   * Run `onAllowed` when the org can add another `resource`; otherwise open the
   * upgrade gate and do NOT run `onAllowed`. `overrides` customize the modal
   * copy for this call site.
   */
  guard: (
    resource: CountedResource,
    onAllowed: () => void,
    overrides?: Partial<GateCopy>,
  ) => void;
}

const SubscriptionGateContext =
  createContext<SubscriptionGateContextValue | null>(null);

/**
 * Mounts one shared upgrade-gate modal and exposes `useSubscriptionGate`. Place
 * it inside the QueryClient / BottomSheetModal / Toast providers so the hook can
 * read entitlements and the modal can present.
 */
export function SubscriptionGateProvider({
  children,
}: {
  children: ReactNode;
}) {
  const modalRef = useRef<BottomSheetRef>(null);
  const [state, setState] = useState<GateState | null>(null);
  const { canAddResource, subscription } = useEntitlements();
  const { show } = useToast();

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
      setState({
        copy: resolveGateCopy(resource, overrides),
        usage: subscription?.usage[resource],
        limit: subscription?.limits[resource],
      });
      modalRef.current?.present();
    },
    [canAddResource, subscription],
  );

  const handleUpgrade = useCallback(() => {
    // TODO: route to a plans screen when one exists.
    modalRef.current?.dismiss();
    show({ message: "Plan upgrades are coming soon", variant: "info" });
  }, [show]);

  const handleDismiss = useCallback(() => modalRef.current?.dismiss(), []);

  const value = useMemo(() => ({ guard }), [guard]);

  return (
    <SubscriptionGateContext.Provider value={value}>
      {children}
      <SubscriptionGateModal
        ref={modalRef}
        copy={state?.copy ?? null}
        usage={state?.usage}
        limit={state?.limit}
        onUpgrade={handleUpgrade}
        onDismiss={handleDismiss}
      />
    </SubscriptionGateContext.Provider>
  );
}

/** Access the shared subscription gate. Must be under a `SubscriptionGateProvider`. */
export function useSubscriptionGate(): SubscriptionGateContextValue {
  const ctx = useContext(SubscriptionGateContext);
  if (!ctx) {
    throw new Error(
      "useSubscriptionGate must be used within a SubscriptionGateProvider",
    );
  }
  return ctx;
}
