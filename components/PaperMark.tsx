import { StyleSheet, View } from "react-native";
import { colors, shadow } from "./theme";

/** The app's motif drawn in views: a page of text with a play triangle. Used for the empty state. */
export function PaperMark({ size = 96 }: { size?: number }) {
  const s = size / 96;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.back, { width: 58 * s, height: 72 * s, borderRadius: 10 * s, transform: [{ rotate: "8deg" }, { translateX: 10 * s }] }]} />
      <View style={[styles.page, shadow(1), { width: 58 * s, height: 72 * s, borderRadius: 10 * s, padding: 10 * s, gap: 6 * s, transform: [{ rotate: "-5deg" }] }]}>
        <View style={[styles.triangle, { borderTopWidth: 8 * s, borderBottomWidth: 8 * s, borderLeftWidth: 13 * s, marginBottom: 3 * s }]} />
        {[1, 0.8, 1, 0.6].map((w, i) => <View key={i} style={[styles.line, { height: 4 * s, width: `${w * 100}%` }]} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { position: "absolute", backgroundColor: colors.accentSoft },
  page: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  triangle: { width: 0, height: 0, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: colors.accent, borderStyle: "solid" },
  line: { backgroundColor: colors.lineStrong, borderRadius: 2 },
});
