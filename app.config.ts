import type { ExpoConfig } from "expo/config";
import "tsx/cjs"; // Add this to import TypeScript files

// Relative import (not the `@/` alias): this file is evaluated by the Expo CLI
// outside Metro, so tsconfig path aliases don't resolve here. `theme-tokens.ts`
// is pure data with no imports, so it's safe to pull into the config.
import { BrandTokens } from "./src/theme/theme-tokens";

// Project identity is sourced from environment variables so this template can be
// rebranded without editing this file. Copy `.env.example` to `.env` and set
// them (see the README "Configuration" section). The `?? "..."` fallbacks let
// the app run before you've customized anything. These are read at build time by
// the Expo CLI (in Node), so they do NOT need the `EXPO_PUBLIC_` prefix.
const APP_NAME = process.env.APP_NAME ?? "Base App";
const APP_SLUG = process.env.APP_SLUG ?? "base-app";
const APP_SCHEME = process.env.APP_SCHEME ?? "baseapp";
const IOS_BUNDLE_IDENTIFIER =
  process.env.IOS_BUNDLE_IDENTIFIER ?? "com.example.app";
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? "com.example.app";
// No fallback: set EAS_PROJECT_ID in `.env` (run `eas init` to create a
// project). Left undefined so a fresh clone never points at someone else's EAS
// project.
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: APP_NAME,
  slug: APP_SLUG,
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/ios-dark.png",
  scheme: APP_SCHEME,
  userInterfaceStyle: "automatic",
  ios: {
    icon: {
      light: "./assets/images/ios-light.png",
      dark: "./assets/images/ios-dark.png",
      tinted: "./assets/images/ios-tinted.png",
    },
    bundleIdentifier: IOS_BUNDLE_IDENTIFIER,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      // Sourced from the design tokens so it stays in sync with the app theme.
      backgroundColor: BrandTokens.light.background,
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: "static",
    favicon: "./assets/images/favicon.png",
    bundler: "metro",
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        // Splash backgrounds track the theme tokens — change the token and the
        // native splash follows on the next build (no independent hex to sync).
        image: "./assets/images/splash-icon-light.png",
        imageWidth: 200,
        backgroundColor: BrandTokens.light.background,
        dark: {
          image: "./assets/images/splash-icon-dark.png",
          backgroundColor: BrandTokens.dark.background,
        },
      },
    ],
    "expo-secure-store",
    "@react-native-community/datetimepicker",
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    router: {},
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
};

export default config;
