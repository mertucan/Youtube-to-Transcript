import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, space } from "./theme";

/** Top bar with a large "Geri" button and an optional action on the right. */
export function ScreenHeader({ onBack, right }: { onBack: () => void; right?: ReactNode }) {
  return (
    <View style={styles.bar}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Geri" hitSlop={6} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="chevron-left" size={32} color={colors.ink} />
        <Text style={styles.backText}>Geri</Text>
      </Pressable>
      {right}
    </View>
  );
}

/** Small text button used in headers ("Yenile", "Tümünü temizle"). */
export function HeaderAction({ label, icon, onPress, disabled }: { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [styles.action, pressed && styles.pressed, disabled && { opacity: 0.45 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.accentInk} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm, paddingVertical: space.xs, minHeight: 60 },
  back: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingRight: space.lg, paddingLeft: space.xs, borderRadius: 26 },
  backText: { fontSize: 19, fontWeight: "700", color: colors.ink },
  action: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48, paddingHorizontal: space.md, borderRadius: 24 },
  actionText: { fontSize: 17, fontWeight: "700", color: colors.accentInk },
  pressed: { backgroundColor: colors.scrim },
});
