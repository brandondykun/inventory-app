import { Apple } from "lucide-react-native";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * "or" divider followed by the Google/Apple buttons, shared by the login and
 * register screens. `action` sets the verb ("Sign in" vs "Sign up"). These are
 * visual placeholders until OAuth is wired up.
 *
 * Renders a fragment so the surrounding screen's `gap-*` controls the spacing.
 */
export function SocialAuthButtons({
  action,
}: {
  action: "Sign in" | "Sign up";
}) {
  const colors = useThemeColors();

  return (
    <>
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-border" />
        <Text tone="muted" variant="bodySmall">
          or
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>

      <View className="gap-3">
        <SocialButton
          label={`${action} with Google`}
          icon={<Text className="text-xl font-bold text-text">G</Text>}
        />
        <SocialButton
          label={`${action} with Apple`}
          icon={
            <Apple size={16} color={colors.textMain} fill={colors.textMain} />
          }
        />
      </View>
    </>
  );
}

/** Full-width secondary button with a leading brand/logo slot. */
function SocialButton({ label, icon }: { label: string; icon: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      className="h-12 flex-row items-center justify-center gap-3 rounded-brand-btn border border-border bg-surface hover:opacity-90 active:opacity-80"
    >
      {icon}
      <Text className="text-base font-semibold text-text">{label}</Text>
    </Pressable>
  );
}
