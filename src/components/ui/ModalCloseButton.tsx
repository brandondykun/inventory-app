import { useRouter } from "expo-router";
import { X } from "lucide-react-native";
import { Pressable } from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

export interface ModalCloseButtonProps {
  /**
   * Override the dismiss behaviour. Defaults to popping back (or replacing to the
   * root when there's no history, e.g. deep links).
   */
  onPress?: () => void;
}

/**
 * Header close (X) button for full-screen modal screens, which have no native
 * back button. Place it in the header's left slot via `headerLeft`.
 */
export function ModalCloseButton({ onPress }: ModalCloseButtonProps) {
  const colors = useThemeColors();
  const router = useRouter();

  const dismiss =
    onPress ??
    (() => {
      if (router.canGoBack()) router.back();
      else router.replace("/");
    });

  return (
    <Pressable
      onPress={dismiss}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Close"
      className="active:opacity-60"
    >
      <X size={24} color={colors.textMain} />
    </Pressable>
  );
}
