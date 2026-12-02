import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { PressableScale } from "./PressableScale";
import { colors, radius, space } from "./theme";

/** Green "new version ready" strip on the home screen; tapping installs it. */
export function UpdateBanner({ release, onPress }: { release: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`Yeni sürüm hazır, v${release}. Güncellemek için dokunun.`} style={styles.banner}>
      <MaterialCommunityIcons name="arrow-up-circle" size={28} color={colors.white} />
      <View style={styles.body}>
        <Text style={styles.title}>Yeni sürüm hazır (v{release})</Text>
        <Text style={styles.sub}>Güncellemek için dokun</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: colors.success, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg, minHeight: 56 },
  body: { flex: 1 },
  title: { color: colors.white, fontSize: 18, fontWeight: "700" },
  sub: { color: colors.white, fontSize: 15, opacity: 0.92 },
});
