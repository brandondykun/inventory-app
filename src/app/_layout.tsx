import { useReactQueryDevTools } from "@dev-plugins/react-query";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
// NOTE: the spec called for `useColorScheme` from "react-native". We use
// NativeWind's instead so the token palette follows the in-app theme toggle
// (system/light/dark preference store), not just the OS scheme — otherwise the
// CSS-variable colors and the existing `dark:` variants could disagree. Swap to
// `react-native`'s if you want the palette to track the OS scheme only.
import { useColorScheme, vars } from "nativewind";
import { useEffect } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { PaperProvider } from "react-native-paper";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ModalCloseButton } from "@/components/ui/ModalCloseButton";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthProvider, useAuth } from "@/features/auth";
import { resolveActiveOrganization } from "@/features/organizations/active-organization";
import { OrganizationGateError } from "@/features/organizations/components/OrganizationGateError";
import {
  useOrganizationsQuery,
  useSubscriptionQuery,
} from "@/features/organizations/queries";
import { useNavigationTheme } from "@/hooks/useNavigationTheme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useThemeSync } from "@/hooks/useThemeSync";
import { queryClient } from "@/lib/query-client";
import {
  useSelectedOrganizationHydrated,
  useSelectedOrganizationStore,
} from "@/stores/selected-organization-store";
import { PaperDarkTheme, PaperLightTheme } from "@/theme/paper-theme";
import { BrandTokens, type ColorPalette } from "@/theme/theme-tokens";

import "../../globals.css";

// Keep the native splash up until we know whether the user is signed in.
SplashScreen.preventAutoHideAsync();

/**
 * Maps a token palette to the CSS variables consumed by the semantic Tailwind
 * classes (`bg-background`, `text-text`, ...). Defined once per scheme at module
 * scope so the objects are stable across renders.
 */
const makeThemeVars = (palette: ColorPalette) =>
  vars({
    "--color-background": palette.background,
    "--color-surface": palette.surface,
    "--color-surface-strong": palette.surfaceStrong,
    "--color-card": palette.card,
    "--color-card-muted": palette.cardMuted,
    "--color-border": palette.border,
    "--color-border-strong": palette.borderStrong,
    "--color-text-main": palette.textMain,
    "--color-text-muted": palette.textMuted,
    "--color-primary": palette.primary,
    "--color-primary-foreground": palette.primaryForeground,
    "--color-primary-soft": palette.primarySoft,
    "--color-primary-muted": palette.primaryMuted,
    "--color-accent": palette.accent,
    "--color-success": palette.success,
    "--color-error": palette.error,
    "--color-warning": palette.warning,
    "--color-info": palette.info,
    "--color-success-soft": palette.successSoft,
    "--color-warning-soft": palette.warningSoft,
    "--color-error-soft": palette.errorSoft,
  });

const lightStyles = makeThemeVars(BrandTokens.light);
const darkStyles = makeThemeVars(BrandTokens.dark);

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const themeStyles = isDark ? darkStyles : lightStyles;
  const paperTheme = isDark ? PaperDarkTheme : PaperLightTheme;

  useReactQueryDevTools(queryClient); // NOTE: This is a dev-only plugin that allows you to inspect the query cache and see the data that is being fetched.

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* The token palette is published here as CSS variables; every semantic
          class below resolves against them, so flipping schemes re-skins the
          whole tree from one place. */}
      <View style={[{ flex: 1 }, themeStyles]}>
        <SafeAreaProvider>
          {/* Paper only backs `FAB.Group` (location detail speed-dial). The
              theme is scheme-aware so Paper's defaults track the app; it renders
              no overlay of its own here. */}
          <PaperProvider theme={paperTheme}>
            <QueryClientProvider client={queryClient}>
              <BottomSheetModalProvider>
                <ToastProvider>
                  <AuthProvider>
                    <RootNavigator />
                    <StatusBar style="auto" />
                  </AuthProvider>
                </ToastProvider>
              </BottomSheetModalProvider>
            </QueryClientProvider>
          </PaperProvider>
        </SafeAreaProvider>
      </View>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { status } = useAuth();
  const { hydrated } = useThemeSync();
  const colors = useThemeColors();

  // React Navigation themes the header's *and* the screen card's default colors
  // from whatever ThemeProvider is in scope; without one it falls back to the
  // built-in light DefaultTheme and the native header/card flash white during a
  // push. `useNavigationTheme` syncs those defaults to the active scheme/tokens
  // so they're already dark on the first frame. (The tabs navigator below needs
  // its own provider too — see `(protected)/_layout.tsx`.)
  const navTheme = useNavigationTheme();

  const signedIn = status === "signedIn";
  // Only fetch once signed in; disabled while signed out (a disabled query still
  // reports `isPending`, hence the `!signedIn` guard on `ready` below).
  const orgQuery = useOrganizationsQuery({ enabled: signedIn });

  // Mount the subscription/entitlements fetch at the root so it fires the moment
  // the active org is known — populating the cache app-wide before any screen
  // needs to gate a create. `enabled: !!orgId` keeps it idle until then, and it
  // deliberately does NOT gate `ready` below, so it loads in the background and
  // never delays app entry. Any later `useEntitlements()` reads this cache.
  //
  // Resolved the same way `useActiveOrganization` does — persisted selection
  // first, first org as fallback — so multi-org users warm the subscription for
  // the org they'll actually land on. Held until the selection has rehydrated,
  // otherwise the provisional first-org id would warm the wrong cache entry.
  // (Calling `useActiveOrganization` here instead would enable the org query
  // while signed out, defeating the guard above.)
  const selectedOrgId = useSelectedOrganizationStore((s) => s.selectedOrgId);
  const orgHydrated = useSelectedOrganizationHydrated();
  const activeOrg = resolveActiveOrganization(
    orgQuery.data?.results,
    selectedOrgId,
  );
  useSubscriptionQuery(orgHydrated ? activeOrg?.id : undefined);

  // Hold the splash until the session/theme are restored AND — when signed in —
  // the org-existence check has resolved, so onboarding never flashes before an
  // existing org is confirmed.
  const ready =
    status !== "loading" && hydrated && (!signedIn || !orgQuery.isPending);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  // While restoring session/theme or checking orgs, keep the splash visible.
  if (!ready) {
    return null;
  }

  // The org check failed (e.g. offline). Don't route blind — offer a retry.
  if (signedIn && orgQuery.isError) {
    return (
      <OrganizationGateError
        onRetry={() => orgQuery.refetch()}
        loading={orgQuery.isFetching}
      />
    );
  }

  const hasOrganization = (orgQuery.data?.count ?? 0) > 0;

  return (
    <ThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerShown: false,
          // Theme the header here at the navigator level (not per-screen) so the
          // options are on the route descriptor before the push transition runs.
          // Setting them from inside a screen via <Stack.Screen> applies them as a
          // post-mount effect, which makes the header/back button flash the default
          // light theme for a frame before flipping to dark.
          headerBackButtonDisplayMode: "minimal",
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textMain,
          headerTitleStyle: { color: colors.textMain },
          // No bottom hairline on any header (e.g. the auth screens that opt
          // their header back on). Nested stacks set this too.
          headerShadowVisible: false,
        }}
      >
        {/* Public routes — only reachable while signed out. */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/register" />
        </Stack.Protected>

        {/* Signed in but no organization yet — onboarding gate. */}
        <Stack.Protected guard={signedIn && !hasOrganization}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>

        {/* Signed in with an organization — the main app. */}
        <Stack.Protected guard={signedIn && hasOrganization}>
          <Stack.Screen name="(protected)" />
          {/* App-wide upgrade gate — root-level so it presents full-screen above
              the tab bar and any nested modal, reachable from any tab via
              `useSubscriptionGate().guard`. Not tab-specific. */}
          <Stack.Screen
            name="subscription-gate"
            options={{
              presentation: "fullScreenModal",
              // Shown header with no title/back button and no bottom hairline —
              // just an X in the top-right to dismiss the full-screen gate.
              headerShown: true,
              title: "",
              headerBackVisible: false,
              headerShadowVisible: false,
              headerRight: () => <ModalCloseButton />,
            }}
          />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
