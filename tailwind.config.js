const { BrandTokens } = require("./src/theme/theme-tokens.ts");

/**
 * Colors are mapped to CSS variables (`var(--color-*)`) so the palette can flip
 * between light/dark at runtime — the root layout defines those variables via
 * NativeWind's `vars()`. Geometry (radius, fonts) is static, so it's pulled
 * straight from the tokens at build time.
 *
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // Class-based dark mode (not the default `media`) so the app can drive the
  // color scheme manually via `colorScheme.set()` in `useThemeSync`.
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "var(--color-background)",
        surface: {
          DEFAULT: "var(--color-surface)",
          strong: "var(--color-surface-strong)",
        },
        card: {
          DEFAULT: "var(--color-card)",
          muted: "var(--color-card-muted)",
        },
        border: {
          DEFAULT: "var(--color-border)",
          strong: "var(--color-border-strong)",
        },
        text: {
          DEFAULT: "var(--color-text-main)",
          muted: "var(--color-text-muted)",
        },
        primary: {
          DEFAULT: "var(--color-primary)",
          foreground: "var(--color-primary-foreground)",
          soft: "var(--color-primary-soft)",
          muted: "var(--color-primary-muted)",
        },
        accent: "var(--color-accent)",
        success: {
          DEFAULT: "var(--color-success)",
          soft: "var(--color-success-soft)",
        },
        error: {
          DEFAULT: "var(--color-error)",
          soft: "var(--color-error-soft)",
        },
        warning: {
          DEFAULT: "var(--color-warning)",
          soft: "var(--color-warning-soft)",
        },
        info: "var(--color-info)",
      },
      borderRadius: {
        "brand-btn": BrandTokens.borderRadius.button,
        "brand-card": BrandTokens.borderRadius.card,
        "brand-input": BrandTokens.borderRadius.input,
        "brand-toast": BrandTokens.borderRadius.toast,
      },
      fontFamily: {
        "brand-heading": [BrandTokens.fonts.heading],
        "brand-body": [BrandTokens.fonts.body],
      },
    },
  },
  plugins: [],
};
