/**
 * React Native Paper theme derived from our design tokens.
 *
 * We only use Paper for `FAB.Group` (the speed-dial on the location detail
 * screen). Paper is Material Design with its own MD3 palette, so left alone it
 * would inject stock-Material purple. These themes map the handful of MD3 color
 * roles Paper actually renders (primary FAB, stacked-action surfaces, label
 * text, ripple, backdrop) onto `BrandTokens`, so anything Paper draws matches
 * the app in both schemes. The FAB itself is still colored explicitly via props
 * at the call site; this keeps the *defaults* (and dark mode) correct.
 *
 * Selected by scheme in the root layout and handed to `PaperProvider`.
 */
import {
  MD3DarkTheme,
  MD3LightTheme,
  type MD3Theme,
} from "react-native-paper";

import { BrandTokens, type ColorPalette } from "@/theme/theme-tokens";

/** Neutral scrim behind an open speed dial. No token maps to this; a
 * semi-transparent black reads correctly over both light and dark content. */
const SPEED_DIAL_SCRIM = "rgba(0, 0, 0, 0.5)";

const makePaperTheme = (base: MD3Theme, palette: ColorPalette): MD3Theme => ({
  ...base,
  colors: {
    ...base.colors,
    primary: palette.primary,
    onPrimary: palette.primaryForeground,
    primaryContainer: palette.primary,
    onPrimaryContainer: palette.primaryForeground,
    surface: palette.card,
    onSurface: palette.textMain,
    surfaceVariant: palette.surface,
    onSurfaceVariant: palette.textMuted,
    background: palette.background,
    backdrop: SPEED_DIAL_SCRIM,
  },
});

export const PaperLightTheme = makePaperTheme(MD3LightTheme, BrandTokens.light);
export const PaperDarkTheme = makePaperTheme(MD3DarkTheme, BrandTokens.dark);
