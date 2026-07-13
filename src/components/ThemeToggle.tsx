import { Pressable, Text, View } from "react-native";

import { useThemeStore, type ThemePreference } from "@/stores/theme-store";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// Equivalent of Tailwind's `shadow-sm`, applied via `style` rather than a
// conditional `shadow-*` className. NativeWind re-parses shadow utilities at
// render time, and toggling one inside Expo Router races the navigation
// context — see nativewind/nativewind#1557. An inline style sidesteps that.
const selectedShadow = {
  shadowColor: "#000",
  shadowOpacity: 0.1,
  shadowRadius: 2,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;

export function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  return (
    <View className="flex-row gap-1 rounded-brand-input bg-surface-strong p-1">
      {OPTIONS.map((option) => {
        const selected = theme === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setTheme(option.value)}
            className={`flex-1 items-center rounded-lg py-2 ${
              selected ? "bg-primary" : ""
            }`}
            style={selected ? selectedShadow : undefined}
          >
            <Text
              className={`text-sm font-medium ${
                selected ? "text-primary-foreground" : "text-text-muted"
              }`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
