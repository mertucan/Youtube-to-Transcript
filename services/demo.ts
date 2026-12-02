import { Platform } from "react-native";
import { CaptionLine } from "../utils/cues";
import { HistoryItem, SavedVideo } from "./cache";

/**
 * Sample data for the README screenshots, rendered from the web build
 * (`npm run screenshots`). Active only on the web with `?demo=<page>` in the
 * address; the phone app never uses it. The videos, channels and text are
 * made up; the thumbnails are drawn here.
 */
export type DemoPage = "home" | "empty" | "plain" | "timed" | "settings" | "loading" | "error";
const PAGES: DemoPage[] = ["home", "empty", "plain", "timed", "settings", "loading", "error"];

export function demoPage(): DemoPage | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const page = new URLSearchParams(window.location.search).get("demo") as DemoPage | null;
  return page && PAGES.includes(page) ? page : null;
}

// Raw markup: react-native-web encodes "data:image/svg+xml;utf8," URIs itself.
const svg = (body: string) => `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270">${body}</svg>`;
const THUMBS: Record<string, string> = {
  demoEkmek01: svg(`<rect width="480" height="270" fill="#E9B872"/><rect y="190" width="480" height="80" fill="#8A5A2B"/><ellipse cx="240" cy="175" rx="150" ry="62" fill="#B86B2A"/><ellipse cx="240" cy="160" rx="140" ry="52" fill="#D98E40"/><path d="M150 150 q20-22 40 0 M210 140 q20-22 40 0 M270 150 q20-22 40 0" stroke="#F4D3A0" stroke-width="8" fill="none" stroke-linecap="round"/>`),
  demoDomate1: svg(`<rect width="480" height="270" fill="#BFE3C0"/><rect y="200" width="480" height="70" fill="#6B4B2E"/><path d="M240 200 V90" stroke="#2F7D3A" stroke-width="10"/><ellipse cx="200" cy="120" rx="40" ry="18" fill="#3F9A4B" transform="rotate(-25 200 120)"/><ellipse cx="282" cy="105" rx="42" ry="18" fill="#3F9A4B" transform="rotate(25 282 105)"/><circle cx="300" cy="160" r="30" fill="#D9412B"/><circle cx="185" cy="165" r="24" fill="#E8603F"/>`),
  demoOrgu001: svg(`<rect width="480" height="270" fill="#F3C6D3"/><circle cx="190" cy="150" r="70" fill="#B5446E"/><path d="M130 130 q60 30 120 0 M125 160 q65 30 130 0 M140 190 q50 20 100 0" stroke="#E07FA3" stroke-width="7" fill="none"/><path d="M290 70 L370 230" stroke="#6B4E3D" stroke-width="9" stroke-linecap="round"/><path d="M330 60 L330 235" stroke="#6B4E3D" stroke-width="9" stroke-linecap="round"/>`),
  demoMaas001: svg(`<rect width="480" height="270" fill="#CFE0F5"/><rect x="140" y="50" width="200" height="180" rx="18" fill="#FFFFFF"/><rect x="165" y="75" width="150" height="40" rx="8" fill="#2E5E99"/><g fill="#9DB7DA">${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${165 + c * 52}" y="${130 + r * 32}" width="42" height="24" rx="6"/>`).join("")).join("")}</g>`),
};
export const thumbnailFor = (videoId: string): string | null => THUMBS[videoId] ?? null;

const HOUR = 3_600_000;
const NOW = Date.now();

/** Builds caption lines with realistic timing from sentences. */
function lines(sentences: string[], automatic: boolean): CaptionLine[] {
  let t = 2400;
  return sentences.flatMap((sentence, i) => {
    const words = sentence.split(" "); const chunks: string[] = [];
    for (let w = 0; w < words.length; w += automatic ? 6 : 9) chunks.push(words.slice(w, w + (automatic ? 6 : 9)).join(" "));
    const out = chunks.map(text => { const line = { startMs: t, durationMs: text.length * 62, text }; t += text.length * 64; return line; });
    t += i % 4 === 3 ? 2200 : 300;
    return out;
  });
}

const BREAD_TR = [
  "[Müzik]",
  "Merhaba arkadaşlar, bugün sizlerle evde ekşi mayalı köy ekmeği yapacağız.",
  "Hiç zor değil, sadece biraz sabır istiyor.",
  "Önce mayamızı bir gece önceden besliyoruz; yarım su bardağı un ve yarım su bardağı ılık su yeterli.",
  "Sabah baktığınızda kabarmış ve üstü küçük kabarcıklarla dolmuş olmalı.",
  "Şimdi geniş bir kaba beş su bardağı un alıyoruz.",
  "Üzerine bir buçuk tatlı kaşığı tuz ekliyoruz.",
  "Mayamızı ve üç su bardağı ılık suyu yavaş yavaş ilave ederek karıştırıyoruz.",
  "Hamur ilk başta ele yapışacak, bu çok normal, sakın un eklemeyin.",
  "Kabın ağzını örtüp yarım saat dinlendiriyoruz.",
  "Sonra elimizi ıslatıp hamuru kenarlarından alıp ortaya katlıyoruz.",
  "Bunu yarım saat arayla dört kez yapıyoruz; hamur her seferinde biraz daha toparlanacak.",
  "[Alkış]",
  "Fırınımızı döküm tencereyle birlikte iki yüz elli dereceye ısıtıyoruz.",
  "Hamuru unlanmış tezgaha alıp yuvarlak şekil veriyoruz ve üstüne bıçakla derin bir çizik atıyoruz.",
  "Kapağı kapalı olarak yirmi dakika, kapağı açık olarak da yirmi beş dakika pişiriyoruz.",
  "Ekmeği fırından çıkarınca en az bir saat soğumasını bekleyin, yoksa içi hamur gibi kalır.",
  "Afiyet olsun, beğendiyseniz yorumlarda yazın.",
];
const BREAD_EN = [
  "[Music]", "hello friends today we are going to make sourdough village bread at home",
  "it is not hard at all it just takes a little patience",
  "first we feed our starter the night before half a cup of flour and half a cup of warm water is enough",
  "in the morning it should have risen and be full of small bubbles",
];

export const DEMO_VIDEOS: SavedVideo[] = [
  {
    videoId: "demoEkmek01", title: "Ekşi Mayalı Köy Ekmeği: Yoğurmadan, Taş Fırın Tadında", author: "Ayten'in Mutfağı",
    lengthSeconds: 754, savedAt: NOW - 0.4 * HOUR, selectedTrackId: ".tr",
    tracks: [
      { id: ".tr", languageCode: "tr", name: "Turkish", automatic: false },
      { id: "a.tr", languageCode: "tr", name: "Turkish (auto-generated)", automatic: true },
      { id: ".en", languageCode: "en", name: "English", automatic: false },
    ],
    lines: { ".tr": lines(BREAD_TR, false), ".en": lines(BREAD_EN, true) },
  },
  { videoId: "demoDomate1", title: "Balkonda Domates Yetiştirmek: Fideden Hasada", author: "Bahçe Günlüğü", lengthSeconds: 1122, savedAt: NOW - 26 * HOUR, selectedTrackId: "a.tr", tracks: [], lines: {} },
  { videoId: "demoMaas001", title: "Emekli Maaşı Nasıl Hesaplanır? Adım Adım Anlatım", author: "Sade Ekonomi", lengthSeconds: 1435, savedAt: NOW - 3 * 24 * HOUR, selectedTrackId: "a.tr", tracks: [], lines: {} },
  { videoId: "demoOrgu001", title: "Yeni Başlayanlar İçin Şiş Örgü Atkı", author: "İlmek İlmek", lengthSeconds: 2410, savedAt: NOW - 9 * 24 * HOUR, selectedTrackId: "a.tr", tracks: [], lines: {} },
];

export const DEMO_HISTORY: HistoryItem[] = DEMO_VIDEOS.map(({ videoId, title, author, lengthSeconds, savedAt }) => ({ videoId, title, author, lengthSeconds, savedAt }));
