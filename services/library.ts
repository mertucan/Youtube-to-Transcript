import { CaptionLine } from "../utils/cues";
import { UserFacingError, toUserFacing } from "../utils/errors";
import { SavedVideo, TrackMeta, getSaved, saveVideo } from "./cache";
import { hasGeminiKey, transcribeWithGemini } from "./gemini";
import { logEvent } from "./log";
import { CaptionTrack, VideoInfo, downloadTrack, getVideoInfo, trackPreference } from "./transcript";

/**
 * The transcript flow: saved copy first, otherwise YouTube captions
 * (services/transcript.ts), otherwise, for videos without captions, Gemini
 * (services/gemini.ts); then save. Every error that reaches the screen is a
 * UserFacingError; technical details go to the local log.
 */
export const AI_TRACK_ID = "ai";

/** Progress text for the loading screen, or null for the default "Metin alınıyor…". */
export type Progress = (message: string | null) => void;

const meta = (t: CaptionTrack): TrackMeta => ({ id: t.id, languageCode: t.languageCode, name: t.name, automatic: t.automatic });

function report(error: unknown, videoId: string): UserFacingError {
  const userError = toUserFacing(error);
  if (userError.kind === "format" || userError.kind.startsWith("ai-")) logEvent(`${userError.kind} (${videoId}): ${userError.detail ?? "?"}`);
  return userError;
}

/**
 * Downloads the first track that has text, trying `preferredId` first and then
 * the default order. Throws "no-captions" when none has text.
 */
async function downloadFirst(tracks: CaptionTrack[], preferredId?: string): Promise<{ track: CaptionTrack; lines: CaptionLine[] }> {
  const preferred = tracks.find(t => t.id === preferredId);
  const order = [...(preferred ? [preferred] : []), ...trackPreference(tracks).filter(t => t !== preferred)];
  let formatError: UserFacingError | null = null;
  for (const track of order) {
    try {
      const lines = await downloadTrack(track);
      if (lines) return { track, lines };
    } catch (error) {
      if (error instanceof UserFacingError && error.kind === "format") { formatError = error; continue; }
      throw error;
    }
  }
  throw formatError ?? new UserFacingError("no-captions");
}

/** No usable captions: Gemini writes the transcript, when a key is set up. */
async function fromGemini(info: VideoInfo, onProgress?: Progress): Promise<SavedVideo> {
  if (!hasGeminiKey()) throw new UserFacingError("no-captions");
  const result = await transcribeWithGemini(info.videoId, info.lengthSeconds, (done, total) =>
    onProgress?.(total > 1
      ? `Altyazı yok, yapay zekâ videoyu dinliyor… (${done + 1}/${total})`
      : "Altyazı yok, yapay zekâ videoyu dinliyor…"));
  const track: TrackMeta = { id: AI_TRACK_ID, languageCode: result.languageCode, name: result.languageCode, automatic: true, source: "ai" };
  return {
    videoId: info.videoId, title: info.title, author: info.author, lengthSeconds: info.lengthSeconds,
    tracks: [track], selectedTrackId: AI_TRACK_ID, lines: { [AI_TRACK_ID]: result.lines }, savedAt: Date.now(),
  };
}

/** Fetches a video and saves it. `preferredTrackId` keeps the user's language on "Yenile". */
export async function fetchVideo(videoId: string, preferredTrackId?: string, onProgress?: Progress): Promise<SavedVideo> {
  try {
    const info = await getVideoInfo(videoId);
    let video: SavedVideo;
    try {
      if (!info.tracks.length) throw new UserFacingError("no-captions");
      const { track, lines } = await downloadFirst(info.tracks, preferredTrackId);
      video = {
        videoId, title: info.title, author: info.author, lengthSeconds: info.lengthSeconds,
        tracks: info.tracks.map(meta), selectedTrackId: track.id, lines: { [track.id]: lines }, savedAt: Date.now(),
      };
    } catch (error) {
      if (!(error instanceof UserFacingError && error.kind === "no-captions")) throw error;
      video = await fromGemini(info, onProgress);
    }
    await saveVideo(video).catch(error => logEvent(`Kaydedilemedi: ${String(error)}`));
    return video;
  } catch (error) { throw report(error, videoId); }
}

/** A saved copy when there is one (no internet needed), otherwise YouTube (and Gemini). */
export async function openVideo(videoId: string, onProgress?: Progress): Promise<{ video: SavedVideo; fromCache: boolean }> {
  const saved = await getSaved(videoId);
  if (saved && saved.lines[saved.selectedTrackId]?.length) {
    const video = { ...saved, savedAt: Date.now() };
    void saveVideo(video).catch(() => undefined); // moves it to the top of "Son Videolar"
    return { video, fromCache: true };
  }
  return { video: await fetchVideo(videoId, undefined, onProgress), fromCache: false };
}

/**
 * Switches the language. A track downloaded before opens without internet;
 * otherwise fresh track URLs are fetched first (the stored ones expire).
 */
export async function selectTrack(video: SavedVideo, trackId: string): Promise<SavedVideo> {
  if (video.lines[trackId]?.length) {
    const updated = { ...video, selectedTrackId: trackId };
    void saveVideo(updated).catch(() => undefined);
    return updated;
  }
  try {
    const info = await getVideoInfo(video.videoId);
    const track = info.tracks.find(t => t.id === trackId);
    const lines = track ? await downloadTrack(track) : null;
    if (!track || !lines) throw new UserFacingError("no-captions");
    const updated: SavedVideo = { ...video, tracks: info.tracks.map(meta), selectedTrackId: trackId, lines: { ...video.lines, [trackId]: lines } };
    await saveVideo(updated).catch(error => logEvent(`Kaydedilemedi: ${String(error)}`));
    return updated;
  } catch (error) { throw report(error, video.videoId); }
}
