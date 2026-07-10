import { Stack, useRouter } from "expo-router";
import { Bell, Copy, Plus, SlidersHorizontal } from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddItemIcon, ParTemplateIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";

export interface ParTemplateEmptyStateProps {
  orgId: string | undefined;
  unitId: string;
  unitName?: string;
}

/**
 * Shown when a unit has no par items yet: explains the concept and hosts the
 * entry points. "Add your first item" opens the add-item flow, which creates the
 * scoped line (auto-creating the root template server-side). "Copy from another
 * location" is a deferred follow-up.
 */
export function ParTemplateEmptyState({
  orgId,
  unitId,
  unitName,
}: ParTemplateEmptyStateProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const startTemplate = () =>
    router.push({
      pathname: "/locations/add-par-item",
      params: { id: unitId, name: unitName ?? "" },
    });

  const comingSoon = () =>
    toast.show({
      variant: "info",
      title: "Coming soon",
      message: "Copying a par template from another location isn't ready yet.",
    });

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: "",
          headerRight: () => (
            // Nothing to persist until items exist; disabled to match the layout.
            <Pressable disabled accessibilityRole="button" hitSlop={8}>
              <Text tone="muted" className="text-base font-medium">
                Save
              </Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-1.5 pt-2">
          <Text variant="h1">Par Template</Text>
          <Text tone="muted" variant="bodyLarge">
            The ideal list of what should be stocked in this location.
          </Text>
        </View>

        <View className="flex-grow items-center justify-center gap-6 py-8">
          <View className="h-24 w-24 items-center justify-center rounded-3xl bg-primary-soft">
            <ParTemplateIcon size={40} color={colors.primary} />
          </View>

          <View className="w-full max-w-md gap-2">
            <Text variant="h3" className="text-center">
              Build your par template
            </Text>
            <Text tone="muted" variant="bodyLarge" className="text-center">
              A par template is the ideal list of everything that should be in
              this location. Add items and set target quantities — then every
              count is checked against them so anything low or missing gets
              flagged.
            </Text>
          </View>

          <View className="w-full max-w-md gap-4 rounded-brand-card border border-border bg-card p-5">
            <FeatureRow
              icon={<AddItemIcon size={20} color={colors.primary} />}
              lead="Add the items"
              rest=" you want kept here."
            />
            <FeatureRow
              icon={<SlidersHorizontal size={20} color={colors.primary} />}
              lead="Set a target quantity"
              rest=" for each one."
            />
            <FeatureRow
              icon={<Bell size={20} color={colors.primary} />}
              lead="Get flagged"
              rest=" when stock runs low."
            />
          </View>
        </View>

        <View className="w-full max-w-md gap-3 self-center">
          <Button
            label="Add your first item"
            icon={<Plus size={20} color={colors.primaryForeground} />}
            onPress={startTemplate}
            disabled={!orgId}
          />
          <Button
            label="Copy from another location"
            variant="ghost"
            icon={<Copy size={18} color={colors.primary} />}
            onPress={comingSoon}
          />
        </View>
      </ScrollView>
    </View>
  );
}

interface FeatureRowProps {
  icon: React.ReactNode;
  lead: string;
  rest: string;
}

function FeatureRow({ icon, lead, rest }: FeatureRowProps) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="w-5 items-center">{icon}</View>
      <Text variant="body" className="flex-1">
        <Text className="font-semibold">{lead}</Text>
        {rest}
      </Text>
    </View>
  );
}
