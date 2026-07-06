import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/**
 * Shown when the post-login org-existence check fails (e.g. offline). We can't
 * safely decide onboarding-vs-app without it, so offer a retry instead of
 * routing blind.
 */
export function OrganizationGateError({
  onRetry,
  loading,
}: {
  onRetry: () => void;
  /** Show in-flight feedback (spinner + disabled) while the retry is running. */
  loading?: boolean;
}) {
  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={["top", "bottom", "left", "right"]}
    >
      <View className="flex-1 items-center justify-center gap-4 px-6">
        <Text variant="h2" className="text-center">
          Something went wrong
        </Text>
        <Text tone="muted" className="text-center">
          We couldn&apos;t check your organizations. Check your connection and
          try again.
        </Text>
        <Button label="Try again" onPress={onRetry} loading={loading} />
      </View>
    </SafeAreaView>
  );
}
