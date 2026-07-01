import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react-native";
import { createContext, use, useMemo, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import RNToast, {
  type ToastConfig,
  type ToastConfigParams,
} from "react-native-toast-message";

import { useThemeColors } from "@/hooks/useThemeColors";
import { BrandTokens } from "@/theme/theme-tokens";

import { Text } from "./Text";

/** Radius token is a CSS px string; parse to the number RN's `style` expects. */
const TOAST_RADIUS = parseInt(BrandTokens.borderRadius.toast, 10);

const variantIcons: Record<ToastVariant, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  error: CircleAlert,
  warning: TriangleAlert,
};

export type ToastVariant = "info" | "success" | "error" | "warning";

export interface ToastOptions {
  message: string;
  title?: string;
  variant?: ToastVariant;
  /** Auto-dismiss delay in ms. Pass 0 to keep it until dismissed. */
  duration?: number;
}

interface ToastContextValue {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION = 3500;

/**
 * Themed renderer shared by every toast variant. `react-native-toast-message`
 * owns the positioning, entry/exit animation and swipe-to-dismiss; this just
 * paints the surface using the active theme palette so toasts re-skin with the
 * rest of the app in dark mode.
 */
function ThemedToast({
  variant,
  text1,
  text2,
}: ToastConfigParams<unknown> & { variant: ToastVariant }) {
  const colors = useThemeColors();

  const accent: Record<ToastVariant, string> = {
    info: colors.info,
    success: colors.success,
    error: colors.error,
    warning: colors.warning,
  };

  const Icon = variantIcons[variant];

  return (
    <Pressable
      accessibilityRole="alert"
      onPress={() => RNToast.hide()}
      style={{
        width: "92%",
        flexDirection: "row",
        gap: 14,
        alignItems: "center",
        backgroundColor: colors.card,
        borderColor: accent[variant],
        borderWidth: 1,
        borderRadius: TOAST_RADIUS,
        paddingVertical: 16,
        paddingHorizontal: 18,
        shadowColor: "#000",
        shadowOpacity: 0.35,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 10,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        {text1 ? (
          <Text
            variant="title"
            numberOfLines={1}
            style={{ color: accent[variant] }}
          >
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={2}>
            {text2}
          </Text>
        ) : null}
      </View>
      <Icon size={28} color={accent[variant]} strokeWidth={2} />
    </Pressable>
  );
}

/** Maps each app variant to the themed renderer. */
const toastConfig: ToastConfig = {
  info: (params) => <ThemedToast {...params} variant="info" />,
  success: (params) => <ThemedToast {...params} variant="success" />,
  error: (params) => <ThemedToast {...params} variant="error" />,
  warning: (params) => <ThemedToast {...params} variant="warning" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  const value = useMemo<ToastContextValue>(
    () => ({
      show: ({
        message,
        title,
        variant = "info",
        duration = DEFAULT_DURATION,
      }: ToastOptions) => {
        RNToast.show({
          type: variant,
          text1: title,
          text2: message,
          position: "top",
          autoHide: duration > 0,
          visibilityTime: duration > 0 ? duration : undefined,
        });
      },
      hide: () => RNToast.hide(),
    }),
    [],
  );

  return (
    <ToastContext value={value}>
      {children}
      <RNToast config={toastConfig} topOffset={insets.top + 8} />
    </ToastContext>
  );
}

export function useToast(): ToastContextValue {
  const context = use(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
