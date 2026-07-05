import { Link } from "expo-router";
import {
  BadgeCheck,
  LayoutTemplate,
  MapPin,
  Package,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

type Feature = {
  icon: LucideIcon;
  title: string;
  caption: string;
};

// Compressed to a short label + 3-word caption each — the grid should read at a
// glance, not be a wall of copy.
const FEATURES: Feature[] = [
  { icon: Package, title: "Live counts", caption: "On-hand, in real time" },
  { icon: LayoutTemplate, title: "Stock templates", caption: "Know your ideal levels" },
  { icon: Users, title: "Team access", caption: "Everyone stays in sync" },
  { icon: MapPin, title: "Any location", caption: "Rooms, vehicles, sites" },
];

export default function LandingScreen() {
  const colors = useThemeColors();
  const featureRows = [FEATURES.slice(0, 2), FEATURES.slice(2, 4)];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerClassName="grow px-6 py-8"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-lg grow gap-8 self-center">
          {/* ---- Above the fold: brand, hook, and the CTAs ---- */}
          <View className="gap-6">
            <View className="flex-row items-center gap-3">
              <View className="h-9 w-9 items-center justify-center rounded-2xl bg-primary">
                <Package size={20} color={colors.primaryForeground} />
              </View>
              <Text variant="title">RigCheck</Text>
            </View>

            <View className="gap-3">
              <Text variant="overline" tone="primary">
                Shared inventory for small teams
              </Text>
              <Text variant="h1" className="leading-tight">
                Never wonder what&apos;s in stock again.
              </Text>
              <Text variant="bodyLarge" tone="muted">
                Keep every count, location, and teammate in sync — so nothing
                runs out and nobody&apos;s left guessing.
              </Text>
            </View>

            <View className="flex-row">
              <View className="flex-row items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5">
                <BadgeCheck size={16} color={colors.success} />
                <Text variant="bodySmall" className="font-medium">
                  Free for 30 days
                </Text>
              </View>
            </View>

            <View className="gap-3">
              <Link href="/register" asChild>
                <Button label="Create free account" />
              </Link>
              <Link href="/login" asChild>
                <Button label="Sign in" variant="secondary" />
              </Link>
            </View>
          </View>

          {/* ---- Below the fold: compact, punchy feature grid ---- */}
          <View className="gap-4">
            <Text variant="title">Everything your team needs</Text>
            <View className="gap-3">
              {featureRows.map((row, index) => (
                <View key={index} className="flex-row gap-3">
                  {row.map((feature) => (
                    <FeatureTile
                      key={feature.title}
                      feature={feature}
                      iconColor={colors.primaryForeground}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>

          <Text variant="bodySmall" tone="muted" className="text-center">
            Start free for 30 days. Upgrade to Pro or Enterprise anytime —
            priced for small teams, not enterprises.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** One tile in the 2×2 feature grid: indigo icon chip, label, tiny caption. */
function FeatureTile({
  feature,
  iconColor,
}: {
  feature: Feature;
  iconColor: string;
}) {
  const Icon = feature.icon;
  return (
    <View className="flex-1 gap-3 rounded-brand-card border border-border bg-card p-4">
      <View className="h-10 w-10 items-center justify-center rounded-brand-input bg-primary">
        <Icon size={20} color={iconColor} />
      </View>
      <View className="gap-0.5">
        <Text variant="subtitle">{feature.title}</Text>
        <Text variant="caption" tone="muted">
          {feature.caption}
        </Text>
      </View>
    </View>
  );
}
