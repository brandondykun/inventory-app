---
name: theming
description: >-
  Use whenever you add or restyle UI, pick a color/radius/font, or touch the
  theme system in this Expo app. Covers the design-token source of truth
  (src/theme/theme-tokens.ts), the two sanctioned ways to apply color (semantic
  Tailwind classes vs the useThemeColors hook), light/dark support, and the
  exact steps to add a new token. Invoke this before writing any styling so new
  features stay consistent and re-skinnable — even if the user didn't say
  "theme."
---

# Theming

This app is **fully tokenized and re-skinnable**: editing one file
(`src/theme/theme-tokens.ts`) re-skins the entire app, and every screen supports
light and dark automatically. New styling must read from the tokens so it
inherits both of these properties. Hardcoded colors break re-skinning and
silently look wrong in the other color scheme.

## How the system fits together

`src/theme/theme-tokens.ts` (`BrandTokens`) is the single source of truth. From
there, values reach components by two paths:

1. **Colors** flow through CSS variables. The root layout
   (`src/app/_layout.tsx`) publishes the active palette as `--color-*` variables
   with NativeWind's `vars()`, and `tailwind.config.js` maps each semantic class
   (`bg-background`, `text-text`, …) to `var(--color-*)`. Flipping the scheme
   re-publishes the variables, so the whole tree re-skins from one place.
2. **Geometry** (radius, fonts) is static and pulled straight from the tokens at
   build time into `tailwind.config.js` (`rounded-brand-btn`, `font-brand-body`).

The active scheme is driven manually (not by `media`): `useThemeSync` calls
NativeWind's `colorScheme.set()` from the persisted preference in
`src/stores/theme-store.ts`.

## Rule 1 — prefer semantic Tailwind classes

For anything styleable with a `className`, use the semantic utilities. They
resolve to the active palette automatically, so you never branch on light/dark.

| Need             | Class                                               |
| ---------------- | --------------------------------------------------- |
| Base background  | `bg-background`                                     |
| Inset control    | `bg-surface` / `bg-surface-strong`                  |
| Card / sheet     | `bg-card`                                           |
| Border / divider | `border-border`                                     |
| Primary text     | `text-text`                                         |
| Muted text       | `text-text-muted`                                   |
| Primary action   | `bg-primary` + `text-primary-foreground`            |
| Accent / status  | `bg-accent`, `text-success`, `text-error`, …        |
| Corner radius    | `rounded-brand-btn` / `-card` / `-input` / `-toast` |
| Font             | `font-brand-heading` / `font-brand-body`            |

`src/components/ui/Button.tsx` is the reference pattern — variant→class maps,
all colors semantic, no hex literals in the layout.

**Never** write a raw hex value or a literal color name (`bg-[#2563eb]`,
`bg-blue-600`, `color: "#0f172a"`) in a component. If you reach for one, the
token you need is either already there or should be added (see below).

## Rule 2 — use `useThemeColors()` only for imperative color props

Some props can't take a class: animated colors (Reanimated `interpolateColor` in
`Switch`/`Checkbox`), `@gorhom/bottom-sheet` style props, `placeholderTextColor`,
chart libraries, etc. For those, read the raw active palette:

```tsx
import { useThemeColors } from "@/hooks/useThemeColors";

const colors = useThemeColors(); // BrandTokens.light or .dark for the active scheme
// colors.primary, colors.textMuted, colors.border, ...
<TextInput placeholderTextColor={colors.textMuted} />;
```

This keeps imperative colors theme-aware too. Reach for it only when a class
genuinely can't express the style — otherwise Rule 1 wins.

> Known gap to imitate correctly: `Button.tsx`'s `ActivityIndicator` still passes
> literal `#fff`/`#64748b`. That's the anti-pattern this rule exists to prevent —
> in new code use `useThemeColors()` there instead of copying the literals.

## Adding a new color token

Keep all four places in sync — the build assumes `light` and `dark` share one
shape, and a class only works if every layer knows the variable.

1. **`src/theme/theme-tokens.ts`** — add the key to the `ColorPalette` interface
   (with a doc comment), then add a value to **both** `light` and `dark`.
2. **`src/app/_layout.tsx`** — add the `"--color-<name>": palette.<key>` line in
   `makeThemeVars`.
3. **`tailwind.config.js`** — add the color under `theme.extend.colors` mapping
   to `var(--color-<name>)`. Use a nested `DEFAULT`/variant object if the token
   has variants (see `surface`, `text`, `primary`).
4. Use it as a semantic class (`bg-<name>`) or via `useThemeColors().<key>`.

Adding a **radius or font** is simpler — they're static: add to
`BrandTokens.borderRadius`/`fonts`, then expose under
`borderRadius`/`fontFamily` in `tailwind.config.js`. No `vars()` entry needed.

## Light/dark checklist for new UI

- Used only semantic classes / `useThemeColors()` — no hex, no `bg-blue-*`.
- Any new token added to **both** palettes with identical keys.
- Sanity-checked both schemes (the app can flip via the theme store).

Styling also has to survive web deployment — see the **web-styling** skill for
cross-platform constraints that apply alongside these theming rules.
