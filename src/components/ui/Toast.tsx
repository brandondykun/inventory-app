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

/**
 * `default` — the full-width banner with title + message.
 * `micro` — a small top-right pill: variant icon + one or two words (`message`).
 *   Use for lightweight, high-frequency confirmations (e.g. "Added!").
 */
export type ToastSize = "default" | "micro";

export interface ToastOptions {
  message: string;
  title?: string;
  variant?: ToastVariant;
  /** Auto-dismiss delay in ms. Pass 0 to keep it until dismissed. */
  duration?: number;
  /** Visual form of the toast. Defaults to `default`. */
  size?: ToastSize;
}

/** The variant's accent color from the active palette. Shared by both toast forms. */
function accentFor(
  colors: ReturnType<typeof useThemeColors>,
  variant: ToastVariant,
): string {
  return {
    info: colors.info,
    success: colors.success,
    error: colors.error,
    warning: colors.warning,
  }[variant];
}

interface ToastContextValue {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION = 3500;
/** Micro toasts are glanceable confirmations, so they clear faster by default. */
const MICRO_DURATION = 2000;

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
    info: accentFor(colors, "info"),
    success: accentFor(colors, "success"),
    error: accentFor(colors, "error"),
    warning: accentFor(colors, "warning"),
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

/**
 * Compact top-right pill: the variant icon (smaller) + one or two words, tinted
 * with the variant's accent color over the theme background. For quick, frequent
 * confirmations where the full banner would be heavy-handed.
 *
 * The enclosing `AnimatedContainer` spans the full width and centers its child;
 * `alignSelf: "flex-end"` overrides that to pin the pill to the right edge. The
 * variant rides in on `props` (the `micro` config type is variant-agnostic).
 */
function MicroToast({
  text1,
  props,
}: ToastConfigParams<{ variant?: ToastVariant }>) {
  const colors = useThemeColors();
  const variant = props?.variant ?? "info";
  const accent = accentFor(colors, variant);
  const Icon = variantIcons[variant];

  return (
    <Pressable
      accessibilityRole="alert"
      onPress={() => RNToast.hide()}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        alignSelf: "flex-end",
        marginRight: 16,
        backgroundColor: colors.background,
        borderColor: accent,
        borderWidth: 1,
        borderRadius: 999,
        paddingVertical: 8,
        paddingHorizontal: 14,
        shadowColor: "#000",
        shadowOpacity: 0.2,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 6,
      }}
    >
      <Icon size={16} color={accent} strokeWidth={2.25} />
      <Text
        variant="bodySmall"
        numberOfLines={1}
        className="font-semibold"
        style={{ color: accent }}
      >
        {text1}
      </Text>
    </Pressable>
  );
}

/** Maps each app variant to the themed renderer. */
const toastConfig: ToastConfig = {
  info: (params) => <ThemedToast {...params} variant="info" />,
  success: (params) => <ThemedToast {...params} variant="success" />,
  error: (params) => <ThemedToast {...params} variant="error" />,
  warning: (params) => <ThemedToast {...params} variant="warning" />,
  // Variant-agnostic; the semantic variant arrives via `props` (see show()).
  micro: (params) => <MicroToast {...params} />,
};

/**
 * A secondary Toast render target for screens presented as native modals
 * (`presentation: "fullScreenModal"`). Native modals are presented in their own
 * view hierarchy *above* the root, so the root `<RNToast>` renders behind them
 * and toasts triggered from a modal look like they never appear.
 *
 * `react-native-toast-message` keeps a stack of mounted instances and shows the
 * last-mounted one (see its `getRef`), so mounting this inside a modal screen
 * makes toasts render above that modal. It pops off the stack when the screen
 * unmounts, handing control back to the root instance automatically. Drop one at
 * the root of every full-screen modal screen.
 *
 * Unlike the root `<RNToast>` (whose container spans the whole screen), this
 * renders inside the modal's content view — which already sits *below* the native
 * header, so the top safe-area inset is spent. Offsetting by `insets.top` here
 * would drop the toast a full status-bar height below the header; a small fixed
 * offset instead hugs the top of the content, just under the header. The native
 * header can't be painted over from inside the screen, so that's as high as a
 * modal toast can sit.
 */
const MODAL_TOAST_TOP_OFFSET = 12;

export function ModalToastOutlet() {
  return <RNToast config={toastConfig} topOffset={MODAL_TOAST_TOP_OFFSET} />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  const value = useMemo<ToastContextValue>(
    () => ({
      show: ({
        message,
        title,
        variant = "info",
        duration,
        size = "default",
      }: ToastOptions) => {
        const isMicro = size === "micro";
        // `??` (not `||`) so an explicit `0` (keep until dismissed) survives.
        const visibleFor =
          duration ?? (isMicro ? MICRO_DURATION : DEFAULT_DURATION);
        RNToast.show({
          // Micro toasts share one variant-agnostic renderer; the variant is
          // passed through `props`. Full toasts use the per-variant renderers.
          type: isMicro ? "micro" : variant,
          text1: isMicro ? message : title,
          text2: isMicro ? undefined : message,
          position: "top",
          props: isMicro ? { variant } : undefined,
          autoHide: visibleFor > 0,
          visibilityTime: visibleFor > 0 ? visibleFor : undefined,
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
