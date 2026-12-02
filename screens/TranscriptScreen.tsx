import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { BigButton } from "../components/BigButton";
import { ErrorView } from "../components/ErrorView";
import { PressableScale } from "../components/PressableScale";
import { HeaderAction, ScreenHeader } from "../components/ScreenHeader";
import { TextSkeleton } from "../components/Skeleton";
import { colors, fonts, radius, shadow, space, text } from "../components/theme";
import { SavedVideo } from "../services/cache";
import { thumbnailFor } from "../services/demo";
import { Settings, TranscriptView } from "../services/settings";
import { thumbnailUrl } from "../services/transcript";
import { formatClock, formatDuration, groupCaptionLines, plainText, prepareLines, timedText, toParagraphs } from "../utils/cues";
import { UserFacingError } from "../utils/errors";
import { trackLabel } from "../utils/languages";
import { watchUrl } from "../utils/youtubeLink";

export type Job =
  | { status: "loading"; videoId: string; index: number; total: number; message?: string }
  | { status: "error"; error: UserFacingError }
  | { status: "ready"; video: SavedVideo; fromCache: boolean };

type Props = {
  job: Job;
  settings: Settings;
  trackLoading: string | null;
  refreshing: boolean;
  onBack: () => void;
  onRetry: () => void;
  onRefresh: () => void;
  onSelectTrack: (trackId: string) => void;
  onChangeView: (view: TranscriptView) => void;
};

export function TranscriptScreen(props: Props) {
  const { job, onBack, onRetry } = props;
  if (job.status === "error") return <><ScreenHeader onBack={onBack} /><ErrorView error={job.error} onRetry={onRetry} onHome={onBack} /></>;
  if (job.status === "loading") return <Loading job={job} onBack={onBack} />;
  return <Ready {...props} video={job.video} />;
}

function Loading({ job, onBack }: { job: Extract<Job, { status: "loading" }>; onBack: () => void }) {
  return (
    <>
      <ScreenHeader onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.meta}>
          <Image source={{ uri: thumbnailFor(job.videoId) ?? thumbnailUrl(job.videoId) }} style={styles.thumb} />
          <View style={styles.metaBody}>
            <View style={styles.loadingRow} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.accent} />
              <Text style={[styles.loadingText, styles.loadingFlex]}>{job.message ?? "Metin alınıyor…"}</Text>
            </View>
            {job.total > 1 && <Text style={text.small}>{job.index + 1}. video, toplam {job.total}</Text>}
            {job.message && <Text style={text.small}>Uzun videolarda birkaç dakika sürebilir. Uygulamayı açık tut.</Text>}
          </View>
        </View>
        <View style={[styles.paper, shadow(1)]}><TextSkeleton lines={12} /></View>
      </ScrollView>
    </>
  );
}

function Ready({ video, settings, trackLoading, refreshing, onBack, onRefresh, onSelectTrack, onChangeView }: Props & { video: SavedVideo }) {
  const track = video.tracks.find(t => t.id === video.selectedTrackId) ?? video.tracks[0];
  const automatic = track?.automatic ?? false;
  const view = settings.view;
  const { paragraphs, cues } = useMemo(() => {
    const lines = prepareLines(video.lines[video.selectedTrackId] ?? [], settings.hideNotes);
    return { paragraphs: toParagraphs(lines, automatic), cues: groupCaptionLines(lines) };
  }, [video, settings.hideNotes, automatic]);
  const output = view === "plain" ? plainText(paragraphs) : timedText(cues, video.lengthSeconds);
  const withHours = (video.lengthSeconds ?? 0) >= 3600;
  const duration = formatDuration(video.lengthSeconds);

  const scroll = useRef<ScrollView>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [video.videoId, video.selectedTrackId]);

  const share = () => void Share.share({ message: `${video.title}\n${watchUrl(video.videoId)}\n\n${output}`, title: video.title }).catch(() => undefined);
  const fontSize = settings.fontSize;
  const body = { fontFamily: fonts.serif, fontSize, lineHeight: Math.round(fontSize * 1.62), color: colors.ink };

  return (
    <>
      <ScreenHeader onBack={onBack} right={<HeaderAction label={refreshing ? "Yenileniyor…" : "Yenile"} icon="refresh" onPress={onRefresh} disabled={refreshing} />} />
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        <View style={styles.meta}>
          <Image source={{ uri: thumbnailFor(video.videoId) ?? thumbnailUrl(video.videoId) }} style={styles.thumb} accessibilityIgnoresInvertColors />
          <View style={styles.metaBody}>
            <Text style={styles.videoTitle} numberOfLines={3} selectable>{video.title}</Text>
            {!!video.author && <Text style={text.small} numberOfLines={1}>{video.author}</Text>}
            <View style={styles.metaLine}>
              {duration && <Text style={styles.metaFaint}>{duration}</Text>}
              <Pressable onPress={() => void Linking.openURL(watchUrl(video.videoId)).catch(() => undefined)} accessibilityRole="link" hitSlop={10}>
                <Text style={styles.link}>YouTube'da Aç</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {video.tracks.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel="Altyazı dili">
            {video.tracks.map(t => {
              const selected = t.id === video.selectedTrackId; const loading = trackLoading === t.id;
              return (
                <PressableScale key={t.id} onPress={() => onSelectTrack(t.id)} disabled={!!trackLoading && !loading}
                  accessibilityRole="button" accessibilityState={{ selected }} style={[styles.chip, selected && styles.chipSelected]}>
                  {loading && <ActivityIndicator size="small" color={colors.accent} />}
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{trackLabel(t)}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.segment} accessibilityRole="tablist">
          {(["plain", "timed"] as const).map(option => {
            const selected = view === option;
            return (
              <Pressable key={option} onPress={() => onChangeView(option)} accessibilityRole="tab" accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && [styles.segmentSelected, shadow(1)]]}>
                <MaterialCommunityIcons name={option === "plain" ? "text-long" : "clock-outline"} size={20} color={selected ? colors.accentInk : colors.inkSoft} />
                <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{option === "plain" ? "Düz metin" : "Zamanlı"}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.paper, shadow(1)]}>
          {paragraphs.length === 0 ? (
            <Text style={text.bodySoft}>Bu videonun altyazısında konuşma yok, sadece [Müzik] gibi notlar var. Ayarlar'dan notları gösterebilirsin.</Text>
          ) : view === "plain" ? (
            paragraphs.map((p, i) => <Text key={i} selectable style={[body, i > 0 && { marginTop: Math.round(fontSize * 0.9) }]}>{p.text}</Text>)
          ) : (
            cues.map((c, i) => (
              <Text key={i} selectable style={[body, i > 0 && { marginTop: Math.round(fontSize * 0.45) }]}>
                <Text style={[styles.time, { fontSize: Math.max(15, fontSize - 4) }]}>{formatClock(c.startMs, withHours)}{"  "}</Text>
                {c.text}
              </Text>
            ))
          )}
        </View>
        {track?.source === "ai" && paragraphs.length > 0 ? (
          <Text style={[text.small, styles.note]}>Bu videonun altyazısı olmadığı için metin yapay zekâyla videodan çıkarıldı; bazı kelimeler ve zamanlar hatalı olabilir.</Text>
        ) : automatic && paragraphs.length > 0 && (
          <Text style={[text.small, styles.note]}>Bu metin YouTube'un otomatik altyazısından alındı; noktalama ve bazı kelimeler hatalı olabilir.</Text>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <CopyButton text={output} disabled={!paragraphs.length} />
        <BigButton label="Paylaş" icon="share-variant" variant="secondary" onPress={share} disabled={!paragraphs.length} style={styles.shareButton} />
      </View>
    </>
  );
}

/** "Tümünü Kopyala" turns green with a tick for two seconds after copying. */
function CopyButton({ text: value, disabled }: { text: string; disabled?: boolean }) {
  const [copied, setCopied] = useState(false);
  const pop = useRef(new Animated.Value(1)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const copy = async () => {
    await Clipboard.setStringAsync(value);
    setCopied(true);
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };
  return (
    <PressableScale onPress={() => void copy()} disabled={disabled} accessibilityRole="button" accessibilityLabel={copied ? "Kopyalandı" : "Tümünü Kopyala"}
      accessibilityLiveRegion="polite" style={[styles.copy, shadow(2), copied && styles.copied]}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <MaterialCommunityIcons name={copied ? "check-circle" : "content-copy"} size={26} color={colors.white} />
      </Animated.View>
      <Text style={[text.button, styles.copyText]}>{copied ? "Kopyalandı ✓" : "Tümünü Kopyala"}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxl, gap: space.lg },
  meta: { flexDirection: "row", gap: space.md, alignItems: "flex-start", paddingHorizontal: space.xs },
  thumb: { width: 132, height: 74, borderRadius: radius.sm, backgroundColor: colors.line },
  metaBody: { flex: 1, gap: 3 },
  videoTitle: { fontFamily: fonts.serifBold, fontSize: 19, lineHeight: 25, color: colors.ink },
  metaLine: { flexDirection: "row", alignItems: "center", gap: space.lg, marginTop: 2 },
  metaFaint: { fontSize: 15, color: colors.inkFaint, fontWeight: "600" },
  link: { fontSize: 15, color: colors.accentInk, fontWeight: "700", textDecorationLine: "underline" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32 },
  loadingText: { fontSize: 19, fontWeight: "700", color: colors.ink },
  loadingFlex: { flexShrink: 1 },
  chips: { gap: space.sm, paddingHorizontal: space.xs },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontSize: 16, fontWeight: "700", color: colors.inkSoft },
  chipTextSelected: { color: colors.white },
  segment: { flexDirection: "row", backgroundColor: "#E9EBF2", borderRadius: radius.md, padding: 4 },
  segmentItem: { flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", minHeight: 48, borderRadius: 12 },
  segmentSelected: { backgroundColor: colors.surface },
  segmentText: { fontSize: 17, fontWeight: "700", color: colors.inkSoft },
  segmentTextSelected: { color: colors.accentInk },
  paper: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: 22, paddingVertical: 26 },
  time: { fontFamily: fonts.sansMedium, fontWeight: "700", color: colors.accentInk, fontVariant: ["tabular-nums"] },
  note: { paddingHorizontal: space.sm, color: colors.inkFaint },
  bottomBar: { flexDirection: "row", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.line },
  copy: { flex: 1, minHeight: 60, borderRadius: radius.md, backgroundColor: colors.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.md },
  copied: { backgroundColor: colors.success },
  copyText: { color: colors.white, fontSize: 20 },
  shareButton: { minHeight: 60, paddingHorizontal: space.lg },
});
