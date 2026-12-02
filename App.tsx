import * as Clipboard from "expo-clipboard";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, BackHandler, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors, space } from "./components/theme";
import { useShareIntent } from "./hooks/useShareIntent";
import { HomeScreen } from "./screens/HomeScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { Job, TranscriptScreen } from "./screens/TranscriptScreen";
import { HistoryItem, SavedVideo, clearHistory, listHistory, removeSaved } from "./services/cache";
import { DEMO_HISTORY, DEMO_VIDEOS, demoPage } from "./services/demo";
import { fetchVideo, openVideo, selectTrack } from "./services/library";
import { installCrashLogging } from "./services/log";
import { DEFAULT_SETTINGS, Settings, TranscriptView, getSettings, saveSettings } from "./services/settings";
import { currentRelease, findNewRelease, installNewRelease, setUpUpdates } from "./services/updates";
import { UserFacingError, toUserFacing } from "./utils/errors";
import { parseYoutubeLinks } from "./utils/youtubeLink";

installCrashLogging();

type Page = "home" | "transcript" | "settings";
const demo = demoPage();

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Literata_400Regular: require("./assets/fonts/Literata_400Regular.ttf"),
    Literata_700Bold: require("./assets/fonts/Literata_700Bold.ttf"),
  });
  const [page, setPage] = useState<Page>(initialPage());
  const [job, setJob] = useState<Job>(initialJob());
  const [history, setHistory] = useState<HistoryItem[]>(demo && demo !== "empty" ? DEMO_HISTORY : []);
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS, view: demo === "timed" ? "timed" : DEFAULT_SETTINGS.view });
  const [trackLoading, setTrackLoading] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [newRelease, setNewRelease] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  // Each new request gets a number; results of an older request (left with "Geri") are ignored.
  const generation = useRef(0);
  const pageRef = useRef(page); pageRef.current = page;
  /** What "Tekrar Dene" does: read the clipboard again, or retry the same text. */
  const retryRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (demo) return;
    void listHistory().then(setHistory);
    void getSettings().then(setSettings);
  }, []);

  const changeSettings = (next: Settings) => { setSettings(next); void saveSettings(next); };
  const refreshHistory = () => void listHistory().then(setHistory);

  /** Fetches every link in the text one after another; opens the first one that worked. */
  const run = useCallback(async (input: string, retry: () => void) => {
    const id = ++generation.current;
    const links = parseYoutubeLinks(input);
    setPage("transcript");
    if (!links.length) { setJob({ status: "error", error: new UserFacingError("invalid-link") }); retryRef.current = retry; return; }
    const opened: { video: SavedVideo; fromCache: boolean }[] = []; const failed: UserFacingError[] = [];
    for (const [index, link] of links.entries()) {
      if (id !== generation.current) return;
      setJob({ status: "loading", videoId: link.videoId, index, total: links.length });
      const progress = (message: string | null) => {
        if (id === generation.current) setJob({ status: "loading", videoId: link.videoId, index, total: links.length, message: message ?? undefined });
      };
      try { opened.push(await openVideo(link.videoId, progress)); }
      catch (error) { failed.push(toUserFacing(error)); }
      refreshHistory();
    }
    if (id !== generation.current) return;
    const first = opened[0];
    retryRef.current = retry;
    if (!first) { setJob({ status: "error", error: failed[0] ?? new UserFacingError("format") }); return; }
    setJob({ status: "ready", ...first });
    if (failed.length) {
      Alert.alert(`${failed.length} videonun metni alınamadı`, [...new Set(failed.map(f => f.message))].join("\n\n"));
    } else if (opened.length > 1) {
      Alert.alert(`${opened.length} videonun metni hazır`, "Hepsi Son Videolar listesinde. İlki şimdi açıldı.");
    }
  }, []);
  const paste = useCallback(async () => {
    let clip = "";
    try { clip = await Clipboard.getStringAsync(); } catch { /* treated as an empty clipboard */ }
    await run(clip, () => void paste());
  }, [run]);
  const submitText = useCallback((input: string) => { void run(input, () => void run(input, () => undefined)); }, [run]);
  const openSaved = (videoId: string) => submitText(`https://youtu.be/${videoId}`);

  useShareIntent(useCallback((shared: string) => { void run(shared, () => void run(shared, () => undefined)); }, [run]));

  const goHome = useCallback(() => { generation.current++; setPage("home"); setTrackLoading(null); setRefreshing(false); }, []);

  const refresh = async () => {
    if (job.status !== "ready") return;
    const video = job.video; const id = ++generation.current;
    setRefreshing(true);
    try {
      const fresh = await fetchVideo(video.videoId, video.selectedTrackId);
      if (id === generation.current) setJob({ status: "ready", video: fresh, fromCache: false });
      refreshHistory();
    } catch (error) {
      if (id === generation.current) Alert.alert("Yenilenemedi", toUserFacing(error).message);
    } finally { if (id === generation.current) setRefreshing(false); }
  };

  const chooseTrack = async (trackId: string) => {
    if (job.status !== "ready" || trackId === job.video.selectedTrackId) return;
    const video = job.video;
    if (demo) { if (video.lines[trackId]) setJob({ ...job, video: { ...video, selectedTrackId: trackId } }); return; }
    const id = generation.current;
    setTrackLoading(trackId);
    try {
      const updated = await selectTrack(video, trackId);
      if (id === generation.current) setJob({ status: "ready", video: updated, fromCache: false });
    } catch (error) {
      if (id === generation.current) Alert.alert("Bu dil açılamadı", toUserFacing(error).message);
    } finally { if (id === generation.current) setTrackLoading(null); }
  };

  const confirmDelete = (item: HistoryItem) => Alert.alert("Silinsin mi?", `"${item.title}" geçmişten silinecek.`, [
    { text: "Vazgeç", style: "cancel" },
    { text: "Sil", style: "destructive", onPress: () => void removeSaved(item.videoId).then(setHistory) },
  ]);
  const confirmClear = () => Alert.alert("Tüm geçmiş silinsin mi?", "Kaydedilen bütün metinler silinecek.", [
    { text: "Vazgeç", style: "cancel" },
    { text: "Tümünü Sil", style: "destructive", onPress: () => void clearHistory().then(setHistory) },
  ]);

  // Android back button: back to Home; leave the app only from Home.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pageRef.current === "home") return false;
      goHome(); return true;
    });
    return () => subscription.remove();
  }, [goHome]);

  // Updates: set up once, check at start and whenever the app comes back to the screen.
  useEffect(() => {
    void setUpUpdates();
    const check = () => void findNewRelease().then(setNewRelease);
    check();
    const subscription = AppState.addEventListener("change", state => { if (state === "active") check(); });
    return () => subscription.remove();
  }, []);
  const installUpdate = () => {
    setUpdating(true);
    void installNewRelease().catch(() => { setUpdating(false); Alert.alert("Güncellenemedi", "İnternet bağlantısını kontrol edip tekrar dene."); });
  };

  if (!fontsLoaded && !fontError) return <View style={styles.center}><ActivityIndicator size="large" color={colors.accent} /></View>;
  if (updating) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.accent} /><Text style={styles.updatingText}>Uygulama güncelleniyor…</Text></View>;
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
        <StatusBar style="dark" />
        {page === "home" && (
          <HomeScreen history={history} newRelease={newRelease ?? (demo === "home" ? "1.0.1" : null)} onInstallUpdate={installUpdate}
            onPaste={() => void paste()} onSubmitText={submitText} onOpen={openSaved} onDelete={confirmDelete} onSettings={() => setPage("settings")} />
        )}
        {page === "transcript" && (
          <TranscriptScreen job={job} settings={settings} trackLoading={trackLoading} refreshing={refreshing}
            onBack={goHome} onRetry={() => retryRef.current()} onRefresh={() => void refresh()} onSelectTrack={id => void chooseTrack(id)}
            onChangeView={(view: TranscriptView) => changeSettings({ ...settings, view })} />
        )}
        {page === "settings" && (
          <SettingsScreen settings={settings} history={history} release={currentRelease} onChange={changeSettings} onBack={goHome}
            onOpen={openSaved} onDelete={confirmDelete} onClear={confirmClear} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function initialPage(): Page {
  if (demo === "settings") return "settings";
  return demo === "plain" || demo === "timed" || demo === "loading" || demo === "error" ? "transcript" : "home";
}
function initialJob(): Job {
  const sample = DEMO_VIDEOS[0];
  if ((demo === "plain" || demo === "timed") && sample) return { status: "ready", video: sample, fromCache: true };
  if (demo === "error") return { status: "error", error: new UserFacingError("no-captions") };
  return { status: "loading", videoId: sample?.videoId ?? "", index: 0, total: 1 };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg, backgroundColor: colors.background },
  updatingText: { fontSize: 20, fontWeight: "700", color: colors.ink },
});
