// src/app/(onboarding)/_layout.tsx
import { Stack } from "expo-router";

/** Onboarding stack (header hidden) — currently just the create-org gate. */
export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
