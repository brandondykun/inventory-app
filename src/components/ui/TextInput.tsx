import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { Eye, EyeOff } from "lucide-react-native";
import { useColorScheme } from "nativewind";
import { useRef, useState, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  TextInput as RNTextInput,
  View,
  type TextInputProps as RNTextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";
import { BrandTokens } from "@/theme/theme-tokens";

import { Text } from "./Text";

// On web the inner RNTextInput renders a real DOM <input>, which paints the
// browser's default focus outline. The wrapper View already shows the focus ring
// (border-primary), so we hide the input's own outline to keep it invisible.
// `outlineStyle` is a web-only style prop react-native-web understands but RN's
// types don't, hence the cast; it's omitted entirely on native.
const webHideOutline =
  Platform.OS === "web"
    ? ({ outlineStyle: "none" } as unknown as TextStyle)
    : undefined;

// The multiline wrapper is a Pressable (so tapping the empty area focuses the
// input). On web that would otherwise paint a pointer cursor over a text field;
// force the text caret so it still reads as an input. `cursor` is a web-only
// style react-native-web understands but RN's types don't, hence the cast.
const webTextCursor =
  Platform.OS === "web"
    ? ({ cursor: "text" } as unknown as ViewStyle)
    : undefined;

export interface TextInputProps extends RNTextInputProps {
  label?: string;
  error?: string;
  /** Optional element rendered inside the input, to the left of the text. */
  icon?: ReactNode;
  /**
   * Render the gorhom `BottomSheetTextInput` instead of the plain RN input, so
   * the keyboard shifts the sheet to keep this field visible. Use only for
   * inputs inside a `BottomSheet`.
   */
  bottomSheet?: boolean;
}

export function TextInput({
  label,
  error,
  icon,
  secureTextEntry,
  bottomSheet = false,
  ...props
}: TextInputProps) {
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  // Cast to the RN input type for JSX; BottomSheetTextInput accepts the same
  // props and forwards its ref to the underlying TextInput.
  const InputComponent = (
    bottomSheet ? BottomSheetTextInput : RNTextInput
  ) as typeof RNTextInput;
  const inputRef = useRef<RNTextInput>(null);
  const [isFocused, setIsFocused] = useState(false);
  // When the field is a password (`secureTextEntry`), let the user reveal the
  // plain text via the trailing eye toggle. Hidden while obscured.
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = Boolean(secureTextEntry);
  // Multiline fields (e.g. a description textarea) can't live in the fixed-height
  // single-line row; grow the container and top-align instead.
  const isMultiline = Boolean(props.multiline);
  // Imperative prop (not a className), so read the muted token directly.
  const placeholderColor =
    colorScheme === "dark"
      ? BrandTokens.dark.textMuted
      : BrandTokens.light.textMuted;

  // Error always wins; otherwise a focused field shows the primary color so the
  // active input is obvious. Border width stays constant (no layout shift), and
  // the colored ring is cross-platform safe (border + shadow via classes).
  const stateClass = error
    ? "border-error"
    : isFocused
      ? "border-primary"
      : "border-border";

  // Row container holds the border/background so the optional icon sits inside
  // the field, left of the text. Shared by the single-line and multiline
  // branches below.
  const containerClassName = `flex-row rounded-brand-input border bg-surface px-4 ${
    isMultiline ? "min-h-[112px] items-start py-3" : "h-12 items-center"
  } ${stateClass}`;

  const fieldContent = (
    <>
      {icon ? (
        <View className={`mr-2 shrink-0${isMultiline ? " mt-0.5" : ""}`}>
          {icon}
        </View>
      ) : null}
      <InputComponent
        ref={inputRef}
        className="flex-1 text-text"
        placeholderTextColor={`${placeholderColor}B3`}
        {...props}
        // A revealed password field must turn off `secureTextEntry`; when the
        // field isn't a password this is just `false`.
        secureTextEntry={isPassword && !isPasswordVisible}
        onFocus={(e) => {
          setIsFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          props.onBlur?.(e);
        }}
        // `text-base` also sets lineHeight: 24, which makes single-line text
        // jump down on the first keystroke. Set the font size on its own (no
        // lineHeight) so the text stays vertically centered. Caller `style`
        // still wins via the array merge.
        style={[
          { fontSize: 16 },
          // NativeWind's className doesn't reach the third-party sheet input, so
          // set the fill/flex and text color imperatively for that variant.
          bottomSheet ? { flex: 1, color: colors.textMain } : null,
          isMultiline ? { textAlignVertical: "top" } : null,
          webHideOutline,
          props.style,
        ]}
      />
      {isPassword ? (
        <Pressable
          // Keep focus on the input when toggling on web instead of letting
          // the button steal it.
          onPress={() => setIsPasswordVisible((v) => !v)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            isPasswordVisible ? "Hide password" : "Show password"
          }
          className="ml-2 shrink-0 rounded-full p-1 opacity-70 hover:opacity-100 active:opacity-100"
        >
          {isPasswordVisible ? (
            <EyeOff size={20} color={colors.textMuted} />
          ) : (
            <Eye size={20} color={colors.textMuted} />
          )}
        </Pressable>
      ) : null}
    </>
  );

  return (
    <View className="gap-1.5">
      {label ? (
        <Text variant="label" tone="muted">
          {label}
        </Text>
      ) : null}
      {isMultiline ? (
        // A multiline input sizes to its text, so the empty space below the
        // placeholder belongs to this wrapper, not the input — tapping there
        // (the obvious target) would otherwise do nothing. Make the wrapper
        // press-to-focus so any tap in the field focuses the input. Single-line
        // fields fill their row already and need no wrapper handler.
        // `accessible={false}` keeps the inner input as the sole a11y control
        // instead of grouping the wrapper into a single focusable node.
        <Pressable
          onPress={() => inputRef.current?.focus()}
          accessible={false}
          className={containerClassName}
          style={webTextCursor}
        >
          {fieldContent}
        </Pressable>
      ) : (
        <View className={containerClassName}>{fieldContent}</View>
      )}
      {error ? (
        <Text variant="bodySmall" tone="error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
