import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { PressableScale } from "../components/PressableScale";
import { HeaderAction, ScreenHeader } from "../components/ScreenHeader";
import { VideoRow } from "../components/VideoRow";
import { colors, fonts, radius, shadow, space, text } from "../components/theme";
import { HistoryItem } from "../services/cache";
import { FONT_SIZES, Settings, stepFontSize } from "../services/settings";

type Props = {
  settings: Settings;
  history: HistoryItem[];
  release: string;
  onChange: (settings: Settings) => void;
  onBack: () => void;
  onOpen: (videoId: string) => void;
  onDelete: (item: HistoryItem) => void;
  onClear: () => void;
};

export function SettingsScreen({ settings, history, release, onChange, onBack, onOpen, onDelete, onClear }: Props) {
  const min = settings.fontSize <= Math.min(...FONT_SIZES); const max = settings.fontSize >= Math.max(...FONT_SIZES);
  const size = (direction: 1 | -1) => onChange({ ...settings, fontSize: stepFontSize(settings.fontSize, direction) });
  return (
    <>
      <ScreenHeader onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={text.display} accessibilityRole="header">Geçmiş ve Ayarlar</Text>

        <View style={[styles.sheet, shadow(1)]}>
          <Text style={text.heading}>Yazı boyutu</Text>
          <View style={styles.sizeRow}>
            <SizeButton label="A−" small onPress={() => size(-1)} disabled={min} accessibilityLabel="Yazıyı küçült" />
            <Text style={styles.sizeValue}>{settings.fontSize}</Text>
            <SizeButton label="A+" onPress={() => size(1)} disabled={max} accessibilityLabel="Yazıyı büyüt" />
          </View>
          <Text style={[styles.preview, { fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * 1.62) }]}>
            Metin bu büyüklükte görünecek.
          </Text>
        </View>

        <View style={[styles.sheet, styles.switchRow, shadow(1)]}>
          <View style={styles.switchText}>
            <Text style={text.heading}>[Müzik] gibi notları gizle</Text>
            <Text style={text.small}>[Alkış], [Music] gibi konuşma olmayan notlar metinden çıkarılır.</Text>
          </View>
          <Switch value={settings.hideNotes} onValueChange={hideNotes => onChange({ ...settings, hideNotes })}
            trackColor={{ true: colors.accent, false: colors.lineStrong }} thumbColor={colors.white}
            {...{ activeThumbColor: colors.white } /* react-native-web only; keeps screenshots like the phone */}
            accessibilityLabel="[Müzik] gibi notları gizle" style={styles.switch} />
        </View>

        <View style={styles.historyHead}>
          <Text style={text.title} accessibilityRole="header">Geçmiş ({history.length})</Text>
          {history.length > 0 && <HeaderAction label="Tümünü temizle" icon="delete-sweep-outline" onPress={onClear} />}
        </View>
        {history.length === 0 ? (
          <Text style={text.bodySoft}>Geçmiş boş.</Text>
        ) : (
          <View style={[styles.list, shadow(1)]}>
            {history.map((item, index) => (
              <View key={item.videoId}>
                {index > 0 && <View style={styles.divider} />}
                <VideoRow item={item} index={index} onPress={() => onOpen(item.videoId)} onLongPress={() => onDelete(item)} onDelete={() => onDelete(item)} />
              </View>
            ))}
          </View>
        )}
        <Text style={styles.version}>Sürüm v{release}</Text>
      </ScrollView>
    </>
  );
}

function SizeButton({ label, small, onPress, disabled, accessibilityLabel }: { label: string; small?: boolean; onPress: () => void; disabled: boolean; accessibilityLabel: string }) {
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={styles.sizeButton}>
      <Text style={[styles.sizeLabel, small && { fontSize: 20 }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl, gap: space.lg },
  sheet: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  sizeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  sizeButton: { width: 84, height: 60, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  sizeLabel: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.accentInk },
  sizeValue: { fontSize: 22, fontWeight: "700", color: colors.ink, fontVariant: ["tabular-nums"] },
  preview: { fontFamily: fonts.serif, color: colors.ink },
  switchRow: { flexDirection: "row", alignItems: "center" },
  switchText: { flex: 1, gap: 4 },
  switch: { transform: [{ scale: 1.2 }] },
  historyHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.md },
  list: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: "hidden" },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 116 + space.md * 2 },
  version: { textAlign: "center", color: colors.inkFaint, fontSize: 15, marginTop: space.lg },
});
