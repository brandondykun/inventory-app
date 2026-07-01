import { View, type ViewProps } from "react-native";

export interface CardProps extends ViewProps {
  className?: string;
}

/**
 * A surface for grouping related content. Handles padding (via sub-components),
 * rounded corners, themed background/border, and a subtle shadow.
 *
 * Compose with the sub-components for consistent internal spacing:
 *
 *   <Card>
 *     <Card.Header><Text variant="title">Title</Text></Card.Header>
 *     <Card.Content><Text>Body…</Text></Card.Content>
 *     <Card.Footer><Button label="Action" /></Card.Footer>
 *   </Card>
 */
function CardRoot({ className, ...props }: CardProps) {
  return (
    <View
      className={`overflow-hidden rounded-brand-card border border-border bg-card shadow-sm ${
        className ?? ""
      }`}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: CardProps) {
  return <View className={`gap-1 p-4 pb-2 ${className ?? ""}`} {...props} />;
}

function CardContent({ className, ...props }: CardProps) {
  return <View className={`gap-2 p-4 pt-2 ${className ?? ""}`} {...props} />;
}

function CardFooter({ className, ...props }: CardProps) {
  return (
    <View
      className={`flex-row items-center gap-3 p-4 pt-2 ${className ?? ""}`}
      {...props}
    />
  );
}

export const Card = Object.assign(CardRoot, {
  Header: CardHeader,
  Content: CardContent,
  Footer: CardFooter,
});
