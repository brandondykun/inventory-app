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
  /** Subordinate card fill — one step of contrast from `card`, for cards/rows
   * resting on a sheet (e.g. option cards). Stays light in light mode. */
  cardMuted: string;
  /** Hairline borders and dividers. */
  border: string;
  /** More visible border for raised surfaces (sits above `surfaceStrong`). */
  borderStrong: string;
  /** Primary text. */
  textMain: string;
  /** Secondary / de-emphasized text. */
  textMuted: string;
  /** Brand color for primary actions. */
  primary: string;
  /** Text/icon color on top of `primary`. */
  primaryForeground: string;
  /** Subtle primary-tinted fill for selected/active containers. */
  primarySoft: string;
  /** Stronger primary-tinted fill for icon tiles, badges, and chips. */
  primaryMuted: string;
  /** Secondary brand accent. */
  accent: string;
  /** Status colors. */
  success: string;
  error: string;
  warning: string;
  info: string;
  /** Subtle status-tinted fills for badges/pills (paired with the matching
   *  status text color, e.g. `successSoft` behind `success`). */
  successSoft: string;
  warningSoft: string;
  errorSoft: string;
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
    background: "#f9fafb",
    surface: "#f3f4f6",
    surfaceStrong: "#e5e7eb",
    card: "#ffffff",
    cardMuted: "#f3f4f6", // gray 100 — subtle raised fill on the white sheet
    border: "#d1d5db",
    borderStrong: "#cbd5e1", // slate 300 — visible on cardMuted (#f3f4f6)
    textMain: "#030712",
    textMuted: "#4b5563",
    primary: "#4f46e5",
    primaryForeground: "#ffffff",
    primarySoft: "#eef2ff", // indigo 50
    primaryMuted: "#c7d2fe", // indigo 200 — a distinct chip on light cards
    accent: "#6366f1",
    success: "#16a34a",
    error: "#dc2626",
    warning: "#d97706",
    info: "#2563eb",
    successSoft: "#dcfce7", // green 100
    warningSoft: "#fef3c7", // amber 100
    errorSoft: "#fee2e2", // red 100
    switchTrack: "#d1d5db",
  } satisfies ColorPalette,

  /** Dark palette — same keys, dark-optimized values. */
  dark: {
    background: "#030712", // gray 950
    surface: "#111827", // gray 900
    surfaceStrong: "#1f2937", // gray 800
    card: "#111827", // gray 900
    cardMuted: "#1f2937", // gray 800 — raised off the near-black sheet
    border: "#1f2937",
    borderStrong: "#374151", // gray 700 — visible on cardMuted (#1f2937)
    textMain: "#f3f4f6",
    textMuted: "#9ca3af",
    primary: "#6366f1",
    primaryForeground: "#ffffff",
    primarySoft: "#1b1e3b", // dark navy-indigo tint over the near-black bg
    primaryMuted: "#312e81", // indigo 900
    accent: "#818cf8",
    success: "#4ade80",
    error: "#f87171",
    warning: "#fbbf24",
    info: "#60a5fa",
    successSoft: "#0b2a1a", // deep green tint over the near-black bg
    warningSoft: "#332711", // deep amber tint
    errorSoft: "#3a1e1e", // deep red tint
    switchTrack: "#4b5563",
  } satisfies ColorPalette,
} as const;

export type BrandTokenSet = typeof BrandTokens;
