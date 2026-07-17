import { useLocalSearchParams } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useEntitlements } from "@/features/organizations/hooks";
import {
  resolveGateCopy,
  type GateCopy,
} from "@/features/organizations/subscription-gate-copy";
import type { CountedResource } from "@/features/organizations/types";
import { useModalDismiss } from "@/hooks/useModalDismiss";
import { useThemeColors } from "@/hooks/useThemeColors";

const COUNTED_RESOURCES: CountedResource[] = ["locations", "items", "members"];

function isCountedResource(value: string | undefined): value is CountedResource {
  return value !== undefined && (COUNTED_RESOURCES as string[]).includes(value);
}

/**
 * Full-screen upgrade gate, presented as a root-level `fullScreenModal` (see its
 * registration in `src/app/_layout.tsx`). Reached via
 * `useSubscriptionGate().guard` → `router.push("/subscription-gate", { resource })`
 * when the org is at its plan limit. Reads usage/limit from the cached
 * subscription and shows resource-specific copy. "Not now" / the header X dismiss
 * back to the origin screen; Upgrade is a placeholder until a plans screen exists.
 */
export default function SubscriptionGateScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const dismiss = useModalDismiss();
  const { show } = useToast();
  const { subscription } = useEntitlements();

  const params = useLocalSearchParams<{
    resource?: string;
    title?: string;
    body?: string;
    upgradeLabel?: string;
    dismissLabel?: string;
  }>();

  // A malformed / missing resource shouldn't render a broken gate — bail out.
  if (!isCountedResource(params.resource)) {
    dismiss();
    return null;
  }
  const resource = params.resource;

  // Only forward overrides that are actually present — spreading `undefined`
  // values into `resolveGateCopy` would clobber the defaults with `undefined`.
  const overrides: Partial<GateCopy> = {};
  if (params.title) overrides.title = params.title;
  if (params.body) overrides.body = params.body;
  if (params.upgradeLabel) overrides.upgradeLabel = params.upgradeLabel;
  if (params.dismissLabel) overrides.dismissLabel = params.dismissLabel;
  const copy = resolveGateCopy(resource, overrides);

  const usage = subscription?.usage[resource];
  const limit = subscription?.limits[resource];
  const showUsage = typeof usage === "number" && typeof limit === "number";

  const onUpgrade = () => {
    // TODO: route to a plans screen when one exists.
    dismiss();
    show({ message: "Plan upgrades are coming soon", variant: "info" });
  };

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="flex-row justify-end px-4 pt-2">
        <ModalCloseButton />
      </View>
      <View className="flex-1 items-center justify-center gap-4 px-8">
        <Sparkles size={56} color={colors.primary} />
        <Text variant="h3" className="text-center">
          {copy.title}
        </Text>
        <Text variant="bodyLarge" tone="muted" className="text-center">
          {copy.body}
        </Text>
        {showUsage ? (
          <Text variant="body" tone="muted" className="text-center">
            {usage} of {limit} used
          </Text>
        ) : null}
      </View>
      <View className="gap-3 px-6 pb-4">
        <Button label={copy.upgradeLabel} variant="primary" onPress={onUpgrade} />
        <Button label={copy.dismissLabel} variant="ghost" onPress={dismiss} />
      </View>
    </View>
  );
}
