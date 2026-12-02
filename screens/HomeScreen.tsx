import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BigButton } from "../components/BigButton";
import { PaperMark } from "../components/PaperMark";
import { UpdateBanner } from "../components/UpdateBanner";
import { VideoRow } from "../components/VideoRow";
import { colors, fonts, radius, shadow, space, text } from "../components/theme";
import { HistoryItem } from "../services/cache";

type Props = {
  history: HistoryItem[];
  newRelease: string | null;
  onInstallUpdate: () => void;
  onPaste: () => void;
  onSubmitText: (text: string) => void;
  onOpen: (videoId: string) => void;
  onDelete: (item: HistoryItem) => void;
  onSettings: () => void;
};

/** Shown on Home; the full list with delete buttons is in "Geçmiş ve Ayarlar". */
const HOME_LIMIT = 30;

export function HomeScreen({ history, newRelease, onInstallUpdate, onPaste, onSubmitText, onOpen, onDelete, onSettings }: Props) {
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const submit = () => { if (typed.trim()) { onSubmitText(typed); setTyped(""); setTyping(false); } };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.top}>
        <View style={styles.titleBlock}>
          <Text style={text.display} accessibilityRole="header">Kolay Transkript</Text>
          <Text style={text.bodySoft}>YouTube linkini yapıştır, metni al.</Text>
        </View>
        <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel="Geçmiş ve Ayarlar" hitSlop={6}
          style={({ pressed }) => [styles.settings, pressed && { backgroundColor: colors.accentSoft }]}>
          <MaterialCommunityIcons name="cog-outline" size={28} color={colors.ink} />
        </Pressable>
      </View>

      {newRelease && <UpdateBanner release={newRelease} onPress={onInstallUpdate} />}

      <View style={styles.start}>
        <BigButton large label="Linki Yapıştır ve Başla" icon="clipboard-text-outline" onPress={onPaste}
          accessibilityHint="Kopyaladığın YouTube linkini okur ve metni getirir" />
        <View style={styles.hint}>
          <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.inkSoft} style={styles.hintIcon} />
          <Text style={[text.small, styles.hintText]}>
            YouTube'da <Text style={styles.strong}>Paylaş → Kolay Transkript</Text> ile de gönderebilirsin.
          </Text>
        </View>

        {typing ? (
          <View style={styles.typeBox}>
            <TextInput value={typed} onChangeText={setTyped} onSubmitEditing={submit} autoFocus autoCapitalize="none" autoCorrect={false}
              keyboardType="url" returnKeyType="go" placeholder="https://youtu.be/…" placeholderTextColor={colors.inkFaint}
              style={styles.input} accessibilityLabel="YouTube linki" />
            <BigButton label="Başla" icon="arrow-right" onPress={submit} disabled={!typed.trim()} />
          </View>
        ) : (
          <Pressable onPress={() => setTyping(true)} accessibilityRole="button" style={({ pressed }) => [styles.typeToggle, pressed && { opacity: 0.6 }]}>
            <MaterialCommunityIcons name="keyboard-outline" size={22} color={colors.accentInk} />
            <Text style={styles.typeToggleText}>Linki elle yaz</Text>
          </Pressable>
        )}
      </View>

      <Text style={[text.title, styles.sectionTitle]} accessibilityRole="header">Son Videolar</Text>
      {history.length === 0 ? (
        <View style={styles.empty}>
          <PaperMark size={104} />
          <Text style={[text.bodySoft, styles.emptyText]}>Metnini aldığın videolar burada durur, internetsiz de açılır.</Text>
        </View>
      ) : (
        <View style={[styles.sheet, shadow(1)]}>
          {history.slice(0, HOME_LIMIT).map((item, index) => (
            <View key={item.videoId}>
              {index > 0 && <View style={styles.divider} />}
              <VideoRow item={item} index={index} onPress={() => onOpen(item.videoId)} onLongPress={() => onDelete(item)} />
            </View>
          ))}
          {history.length > HOME_LIMIT && (
            <Pressable onPress={onSettings} style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]} accessibilityRole="button">
              <Text style={styles.typeToggleText}>Tümünü gör ({history.length})</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.xl, paddingTop: space.lg, gap: space.lg, paddingBottom: space.xxxl },
  top: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  titleBlock: { flex: 1, gap: space.xs, paddingTop: space.sm },
  settings: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  start: { gap: space.md, marginTop: space.sm },
  hint: { flexDirection: "row", gap: space.sm, paddingHorizontal: space.xs },
  hintIcon: { marginTop: 1 },
  hintText: { flex: 1 },
  strong: { fontWeight: "700", color: colors.ink },
  typeToggle: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 48, alignSelf: "flex-start", paddingHorizontal: space.xs },
  typeToggleText: { fontSize: 17, fontWeight: "700", color: colors.accentInk },
  typeBox: { gap: space.sm },
  input: { minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.lineStrong, backgroundColor: colors.surface, paddingHorizontal: space.lg, fontSize: 18, color: colors.ink, fontFamily: fonts.sans },
  sectionTitle: { marginTop: space.lg },
  sheet: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden" },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 116 + space.md * 2 },
  more: { minHeight: 56, alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderTopColor: colors.line },
  empty: { alignItems: "center", gap: space.md, paddingVertical: space.xl, paddingHorizontal: space.lg },
  emptyText: { textAlign: "center", maxWidth: 300 },
});
