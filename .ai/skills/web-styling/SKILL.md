---
name: web-styling
description: >-
  Use whenever you build or restyle a component, add layout/animation/gestures,
  or reach for a platform API in this Expo app. This app ships to web AND
  mobile, so web is a first-class deploy target — styling and components must
  render and work in the browser, not just on iOS/Android. Covers
  cross-platform-safe styling, platform branching, web-only failure modes
  (shadows, gestures, fixed dimensions, hover/focus, native-only modules), and
  how to verify on web. Invoke this before writing UI even if the user only
  mentions "the app" or a phone.
---

# Web styling (keep web a first-class target)

This app deploys to **web and mobile from one codebase**. A change that looks
right on a phone but breaks the browser build is a regression, because web is a
real deploy target — not an afterthought. Default to cross-platform-safe
choices, and only branch by platform when a feature genuinely differs.

Pair this with the **theming** skill — all color/radius/font rules there apply
here too; this skill is about making those styles work everywhere.

## Default to NativeWind classes — they're the portable layer

NativeWind `className` styling compiles to real CSS on web and to RN styles on
native, so it's the safest default. Prefer it over `StyleSheet`/inline style
objects, and prefer the semantic tokens from the **theming** skill. Flexbox
layout, spacing, and the semantic color/radius/font utilities all behave
consistently across platforms.

## Web failure modes to design around

These are the things that pass on native and silently break (or look wrong) on
web. Check each when adding UI:

- **Native-only modules.** Many `expo-*` / RN native modules are unavailable or
  no-ops in the browser. Guard them and provide a web fallback — the existing
  pattern is `src/lib/secure-storage.ts`, which branches `Platform.OS === "web"`
  to `localStorage` instead of `expo-secure-store`. Do the same for any
  native-only capability you add.
- **Gestures & animation.** Reanimated/Gesture Handler work on web but need the
  web setup intact; wrap gesture roots as the app already does and verify
  interactions actually fire in the browser.
- **Shadows.** RN `shadow*` / `elevation` props don't map cleanly to web. Prefer
  a Tailwind `shadow-*` class (emits `box-shadow`) for cross-platform elevation.
- **Fixed pixel dimensions.** Phone-sized hardcoded widths/heights look broken on
  a wide browser window. Prefer flex, `w-full`, `max-w-*`, and percentage/auto
  sizing so layouts adapt to large viewports.
- **Hover & focus.** Mobile has no hover, but web users expect it. Add `hover:`
  and `focus:`/`focus-visible:` states for interactive elements (alongside the
  existing `active:` press states) so the web UI feels responsive.
- **Text & scrolling.** Use the app's `Text` component and RN primitives
  (`ScrollView`/`FlatList`) rather than raw DOM tags so behavior stays uniform.

## Branch by platform when behavior must differ

When a difference is real, branch explicitly rather than letting one platform
break:

```tsx
import { Platform } from "react-native";

// Inline branch (see LoginScreen/RegisterScreen KeyboardAvoidingView):
behavior={Platform.OS === "ios" ? "padding" : undefined}

// Pick a value per platform:
const gap = Platform.select({ web: 24, default: 16 });
```

For larger divergences, use platform-specific files (`Component.web.tsx` /
`Component.native.tsx`); Metro picks the right one per target. Keep the shared
prop contract identical so callers don't care which loads.

## Responsive on web

A browser window is far wider than a phone. Constrain and center main content
(`w-full max-w-*` + horizontal `mx-auto`/padding) and use Tailwind responsive
prefixes (`sm:`, `md:`, `lg:`) for layouts that should reflow on large screens,
so the web build isn't a phone-width column stranded in a wide viewport.

## Verify on web before claiming done

Styling/layout changes aren't done until checked in the browser. Run the web
target and look at the actual render and the console:

```bash
npm run web
```

Confirm: it builds with no web-only console errors, the layout adapts to a wide
window, interactive elements show hover/focus, and any native module you touched
has a working web path. If you changed something platform-sensitive, sanity-check
a native target too.
