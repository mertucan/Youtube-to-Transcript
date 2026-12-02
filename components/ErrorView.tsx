import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { ErrorKind, UserFacingError } from "../utils/errors";
import { BigButton, IconName } from "./BigButton";
import { colors, space, text } from "./theme";

const ICONS: Record<ErrorKind, IconName> = {
  network: "wifi-off",
  "invalid-link": "link-variant-off",
  "not-found": "video-off-outline",
  restricted: "lock-outline",
  "no-captions": "subtitles-outline",
  format: "timer-sand",
  "ai-quota": "calendar-clock",
  "ai-busy": "timer-sand",
  "ai-key": "key-alert-outline",
  "ai-video": "video-off-outline",
  "no-speech": "microphone-off",
};

/** What the user can do about it. */
const HINTS: Record<ErrorKind, string> = {
  network: "Wi-Fi'yi ya da mobil veriyi açıp tekrar dene.",
  "invalid-link": "YouTube'da videonun altındaki Paylaş'a, sonra Kopyala'ya dokun. Ardından buraya dönüp tekrar dene.",
  "not-found": "Linki YouTube'dan yeniden kopyalayıp tekrar dene.",
  restricted: "Herkese açık başka bir video dene.",
  "no-captions": "Altyazısı olan videolarda metin alınabilir.",
  format: "YouTube'da bir değişiklik olmuş olabilir. Biraz sonra tekrar dene.",
  "ai-quota": "Yarın tekrar dene. Altyazılı videolar bu arada çalışmaya devam eder.",
  "ai-busy": "Bir dakika sonra tekrar dene.",
  "ai-key": "Uygulamanın yeni bir anahtarla güncellenmesi gerekiyor.",
  "ai-video": "Yapay zekâ yalnızca herkese açık videoları açabilir.",
  "no-speech": "Sadece müzik olan videolarda metin çıkmaz.",
};

type Props = { error: UserFacingError; onRetry: () => void; onHome: () => void };

export function ErrorView({ error, onRetry, onHome }: Props) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.bubble}><MaterialCommunityIcons name={ICONS[error.kind]} size={44} color={colors.accent} /></View>
      <Text style={[text.title, styles.center]}>{error.message}</Text>
      <Text style={[text.bodySoft, styles.center]}>{HINTS[error.kind]}</Text>
      <View style={styles.actions}>
        <BigButton label="Tekrar Dene" icon="refresh" onPress={onRetry} />
        <BigButton label="Ana Sayfa" icon="home-outline" variant="secondary" onPress={onHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: space.lg },
  bubble: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: space.sm },
  center: { textAlign: "center", maxWidth: 360 },
  actions: { alignSelf: "stretch", gap: space.md, marginTop: space.md },
});
