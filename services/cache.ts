import AsyncStorage from "@react-native-async-storage/async-storage";
import { CaptionLine } from "../utils/cues";

/**
 * Saved transcripts, so a video opens instantly and without internet the next
 * time. One AsyncStorage entry per video plus a small index for the history
 * list. Lines are stored as [start, duration, text] to keep entries small.
 */
export type TrackMeta = {
  id: string; languageCode: string; name: string; automatic: boolean;
  /** "ai": written by Gemini because the video has no captions. Missing means a YouTube caption track. */
  source?: "ai";
};
export type SavedVideo = {
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number | null;
  tracks: TrackMeta[];
  selectedTrackId: string;
  /** Downloaded tracks only, by track id. */
  lines: Record<string, CaptionLine[]>;
  /** When it was last fetched or opened (ms since 1970). */
  savedAt: number;
};
export type HistoryItem = Pick<SavedVideo, "videoId" | "title" | "author" | "lengthSeconds" | "savedAt">;

export const MAX_VIDEOS = 200;
const INDEX_KEY = "kolay-transkript/history/v1";
const videoKey = (videoId: string) => `kolay-transkript/video/v1/${videoId}`;

type StoredLine = [number, number, string];
type StoredVideo = Omit<SavedVideo, "lines"> & { lines: Record<string, StoredLine[]> };

const encode = (video: SavedVideo): StoredVideo => ({
  ...video,
  lines: Object.fromEntries(Object.entries(video.lines).map(([id, lines]) => [id, lines.map(l => [l.startMs, l.durationMs, l.text] as StoredLine)])),
});
const decode = (stored: StoredVideo): SavedVideo => ({
  ...stored,
  lines: Object.fromEntries(Object.entries(stored.lines).map(([id, lines]) => [id, lines.map(([startMs, durationMs, text]) => ({ startMs, durationMs, text }))])),
});
const summary = (v: SavedVideo): HistoryItem => ({ videoId: v.videoId, title: v.title, author: v.author, lengthSeconds: v.lengthSeconds, savedAt: v.savedAt });

// Writes are queued so two quick saves cannot lose each other's index changes.
let queue: Promise<unknown> = Promise.resolve();
const serial = <T,>(task: () => Promise<T>): Promise<T> => { const run = queue.then(task, task); queue = run.catch(() => undefined); return run; };

async function readIndex(): Promise<HistoryItem[]> {
  try { return JSON.parse(await AsyncStorage.getItem(INDEX_KEY) ?? "[]") as HistoryItem[]; } catch { return []; }
}

/** Newest first. Waits for pending saves. */
export async function listHistory(): Promise<HistoryItem[]> {
  await queue;
  return readIndex();
}

export async function getSaved(videoId: string): Promise<SavedVideo | null> {
  try {
    const raw = await AsyncStorage.getItem(videoKey(videoId));
    return raw ? decode(JSON.parse(raw) as StoredVideo) : null;
  } catch { return null; }
}

/**
 * Saves a video and moves it to the top of the history. Keeps at most
 * MAX_VIDEOS; when the phone's storage for the app is full, the oldest
 * videos are removed and the save is tried again.
 */
export function saveVideo(video: SavedVideo): Promise<HistoryItem[]> {
  return serial(async () => {
    let index = (await readIndex()).filter(item => item.videoId !== video.videoId);
    index = [summary(video), ...index];
    const dropped = index.slice(MAX_VIDEOS); index = index.slice(0, MAX_VIDEOS);
    const value = JSON.stringify(encode(video));
    for (let attempt = 0; ; attempt++) {
      try { await AsyncStorage.setItem(videoKey(video.videoId), value); break; }
      catch (error) {
        // Storage full: drop the 20 oldest other videos and try again (twice at most).
        const victims = index.slice(1).slice(-20);
        if (attempt >= 2 || !victims.length) throw error;
        dropped.push(...victims); index = index.slice(0, index.length - victims.length);
        await AsyncStorage.multiRemove(victims.map(v => videoKey(v.videoId))).catch(() => undefined);
      }
    }
    if (dropped.length) await AsyncStorage.multiRemove(dropped.map(v => videoKey(v.videoId))).catch(() => undefined);
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index));
    return index;
  });
}

export function removeSaved(videoId: string): Promise<HistoryItem[]> {
  return serial(async () => {
    const index = (await readIndex()).filter(item => item.videoId !== videoId);
    await AsyncStorage.removeItem(videoKey(videoId));
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index));
    return index;
  });
}

export function clearHistory(): Promise<HistoryItem[]> {
  return serial(async () => {
    const index = await readIndex();
    await AsyncStorage.multiRemove([INDEX_KEY, ...index.map(item => videoKey(item.videoId))]);
    return [];
  });
}
