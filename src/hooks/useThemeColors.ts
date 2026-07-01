import { useColorScheme } from "nativewind";

import { BrandTokens, type ColorPalette } from "@/theme/theme-tokens";

/**
 * Returns the active scheme's raw color values from `BrandTokens`. Use this for
 * imperative props that can't take a Tailwind class — animated colors (Switch),
 * `@gorhom/bottom-sheet` style props, `placeholderTextColor`, etc. For anything
 * styleable with a class, prefer the semantic utilities (`bg-card`, `text-text`).
 */
export function useThemeColors(): ColorPalette {
  const { colorScheme } = useColorScheme();
  return colorScheme === "dark" ? BrandTokens.dark : BrandTokens.light;
}
