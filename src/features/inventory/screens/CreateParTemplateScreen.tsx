import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { getErrorMessage } from "@/lib/api-error";

import { ParTemplateEmptyState } from "../components/ParTemplateEmptyState";
import { ParTemplateManager } from "../components/ParTemplateManager";
import { useUnitParTemplateQuery } from "../queries";

/**
 * Par-template screen for one unit. Fetches the unit's effective template (its
 * top-level root's template) and shows only the lines scoped to THIS unit. While
 * loading a spinner, on error a retry, when this unit has no scoped lines the
 * empty state (adding an item auto-creates/extends the template), and otherwise
 * the manager (edit min/par, add, remove items).
 */
export function CreateParTemplateScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { orgId } = useActiveOrganization();
  const templateQuery = useUnitParTemplateQuery(orgId, id);

  if (templateQuery.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }

  if (templateQuery.isError) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
        <Text tone="muted" className="text-center">
          {getErrorMessage(templateQuery.error)}
        </Text>
        <Button
          label="Try again"
          variant="secondary"
          onPress={() => templateQuery.refetch()}
        />
      </View>
    );
  }

  const template = templateQuery.data;
  // The endpoint returns the root's template (which may hold lines for sibling
  // units); this screen manages only the lines scoped to this unit.
  const lines = template?.lines.filter((line) => line.scope_unit === id) ?? [];

  if (!template || lines.length === 0) {
    return <ParTemplateEmptyState orgId={orgId} unitId={id} unitName={name} />;
  }

  return (
    <ParTemplateManager
      orgId={orgId}
      unitId={id}
      unitName={name}
      templateId={template.id}
      lines={lines}
    />
  );
}
