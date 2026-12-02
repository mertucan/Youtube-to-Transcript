import AsyncStorage from "@react-native-async-storage/async-storage";

export type TranscriptView = "plain" | "timed";
export type Settings = {
  /** Transcript text size in points. */
  fontSize: number;
  /** Hide "[Müzik]", "[Alkış]" and similar notes. */
  hideNotes: boolean;
  /** Last chosen view: plain paragraphs or "[02:15]" lines. */
  view: TranscriptView;
};

export const FONT_SIZES = [18, 19, 20, 21, 22, 24, 26, 28, 30, 32] as const;
export const DEFAULT_SETTINGS: Settings = { fontSize: 21, hideNotes: true, view: "plain" };
const KEY = "kolay-transkript/settings/v1";

export async function getSettings(): Promise<Settings> {
  try {
    const stored = JSON.parse(await AsyncStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...stored };
  } catch { return DEFAULT_SETTINGS; }
}

export async function saveSettings(settings: Settings): Promise<void> {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* kept in memory for this session */ }
}

/** One step bigger or smaller on the size scale. */
export function stepFontSize(current: number, direction: 1 | -1): number {
  const index = FONT_SIZES.findIndex(size => size >= current);
  const from = index === -1 ? FONT_SIZES.length - 1 : index;
  return FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, from + direction))] ?? current;
}
