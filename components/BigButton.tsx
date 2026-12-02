import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { PressableScale } from "./PressableScale";
import { colors, radius, shadow, space, text } from "./theme";

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type Variant = "primary" | "secondary" | "quiet" | "success";
type Props = {
  label: string; icon?: IconName; onPress: () => void; variant?: Variant;
  large?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityHint?: string;
};

const LOOK: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.accent, fg: colors.white },
  success: { bg: colors.success, fg: colors.white },
  secondary: { bg: colors.surface, fg: colors.accentInk, border: colors.lineStrong },
  quiet: { bg: colors.accentSoft, fg: colors.accentInk },
};

/** Icon + text button, at least 56 pt high. */
export function BigButton({ label, icon, onPress, variant = "primary", large, disabled, style, accessibilityHint }: Props) {
  const look = LOOK[variant];
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint}
      style={[styles.button, large && styles.large, { backgroundColor: look.bg, borderColor: look.border ?? look.bg }, (variant === "primary" || variant === "success") && shadow(large ? 2 : 1), style]}>
      {icon && (large
        ? <View style={styles.iconBubble}><MaterialCommunityIcons name={icon} size={26} color={look.fg} /></View>
        : <MaterialCommunityIcons name={icon} size={24} color={look.fg} />)}
      <Text style={[text.button, { color: look.fg }, large && styles.largeLabel]} numberOfLines={1}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: space.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  large: { minHeight: 76, borderRadius: radius.lg, paddingHorizontal: space.md, justifyContent: "flex-start", gap: space.md },
  largeLabel: { fontSize: 21, flexShrink: 1 },
  iconBubble: { width: 50, height: 50, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
});
