/**
 * Centralized design tokens — the single source of truth for the app's skin.
 *
 * Edit the values here to re-skin the entire app. Everything theme-related reads
 * from this file via one of two paths:
 *
 *  1. **Class-based colors** (`bg-background`, `text-text`, ...). The Tailwind
 *     config maps each color to a CSS variable (`var(--color-*)`), and the root
 *     layout publishes the active scheme's values into those variables with
 *     NativeWind's `vars()`. Flipping schemes re-skins the whole tree.
 *  2. **Raw color values** for imperative props that can't take a class — e.g.
 *     Reanimated's `interpolateColor`, `@gorhom/bottom-sheet` style props,
 *     `placeholderTextColor`. These read the active palette through
 *     `useThemeColors()`, which returns `BrandTokens.light` / `BrandTokens.dark`
 *     directly.
 *
 * Keep the keys of `light` and `dark` identical — both the Tailwind config and
 * the root layout assume the two palettes share one shape.
 */

/** Color keys shared by the light and dark palettes. */
export interface ColorPalette {
  /** App base background. */
  background: string;
  /** Subtle inset fill for controls (inputs, secondary buttons, segmented track). */
  surface: string;
  /** Raised/selected control fill, sits above `surface`. */
  surfaceStrong: string;
  /** Elevated container background (cards, sheets, toasts). */
  card: string;
  /** Hairline borders and dividers. */
  border: string;
  /** Primary text. */
  textMain: string;
  /** Secondary / de-emphasized text. */
  textMuted: string;
  /** Brand color for primary actions. */
  primary: string;
  /** Text/icon color on top of `primary`. */
  primaryForeground: string;
  /** Secondary brand accent. */
  accent: string;
  /** Status colors. */
  success: string;
  error: string;
  warning: string;
  info: string;
  /** Off-state track for the `Switch` (on-state uses `primary`). */
  switchTrack: string;
}

export const BrandTokens = {
  /** Corner radii. Plain CSS px strings — NativeWind parses them to numbers. */
  borderRadius: {
    button: "12px",
    card: "16px",
    input: "12px",
    toast: "16px",
  },

  /** Font families. "System" maps to San Francisco / Roboto on each platform. */
  fonts: {
    heading: "System",
    body: "System",
  },

  /** Light palette (slate / blue). */
  light: {
    background: "#f8fafc",
    surface: "#f1f5f9",
    surfaceStrong: "#ffffff",
    card: "#ffffff",
    border: "#e2e8f0",
    textMain: "#0f172a",
    textMuted: "#64748b",
    primary: "#2563eb",
    primaryForeground: "#ffffff",
    accent: "#6366f1",
    success: "#16a34a",
    error: "#dc2626",
    warning: "#d97706",
    info: "#2563eb",
    switchTrack: "#cbd5e1",
  } satisfies ColorPalette,

  /** Dark palette — same keys, dark-optimized values. */
  dark: {
    background: "#0f172a",
    surface: "#1e293b",
    surfaceStrong: "#334155",
    card: "#1e293b",
    border: "#334155",
    textMain: "#f8fafc",
    textMuted: "#94a3b8",
    primary: "#3b82f6",
    primaryForeground: "#ffffff",
    accent: "#818cf8",
    success: "#4ade80",
    error: "#f87171",
    warning: "#fbbf24",
    info: "#60a5fa",
    switchTrack: "#475569",
  } satisfies ColorPalette,
} as const;

export type BrandTokenSet = typeof BrandTokens;
