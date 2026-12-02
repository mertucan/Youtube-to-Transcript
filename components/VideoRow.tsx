import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { HistoryItem } from "../services/cache";
import { thumbnailUrl } from "../services/transcript";
import { formatDuration } from "../utils/cues";
import { formatSavedDate } from "../utils/dates";
import { colors, radius, space, text } from "./theme";
import { thumbnailFor } from "../services/demo";

type Props = { item: HistoryItem; index: number; onPress: () => void; onLongPress?: () => void; onDelete?: () => void };

/** One saved video: thumbnail, title, channel and date. Fades in on first appearance. */
export function VideoRow({ item, index, onPress, onLongPress, onDelete }: Props) {
  const appear = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(appear, { toValue: 1, duration: 260, delay: Math.min(index, 6) * 45, useNativeDriver: true }).start();
  }, [appear, index]);
  const duration = formatDuration(item.lengthSeconds);
  return (
    <Animated.View style={{ opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={450} accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.author}`} accessibilityHint={onLongPress ? "Açmak için dokunun, silmek için basılı tutun" : "Açmak için dokunun"}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.thumbWrap}>
          <Image source={{ uri: thumbnailFor(item.videoId) ?? thumbnailUrl(item.videoId) }} style={styles.thumb} />
          {duration && <View style={styles.duration}><Text style={styles.durationText}>{duration}</Text></View>}
        </View>
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
          {!!item.author && <Text style={text.small} numberOfLines={1}>{item.author}</Text>}
          <Text style={styles.date}>{formatSavedDate(item.savedAt)}</Text>
        </View>
        {onDelete && (
          <Pressable onPress={onDelete} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${item.title} silinsin`} style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="trash-can-outline" size={24} color={colors.inkSoft} />
          </Pressable>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md, minHeight: 92 },
  pressed: { backgroundColor: colors.scrim },
  thumbWrap: { width: 116, height: 66, borderRadius: radius.sm, overflow: "hidden", backgroundColor: colors.line },
  thumb: { width: "100%", height: "100%" },
  duration: { position: "absolute", right: 4, bottom: 4, backgroundColor: "rgba(20,22,30,0.82)", borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  durationText: { color: colors.white, fontSize: 13, fontWeight: "700" },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 23, fontWeight: "700", color: colors.ink },
  date: { fontSize: 14, lineHeight: 20, color: colors.inkFaint },
  delete: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
