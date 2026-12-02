import { CaptionLine } from "../utils/cues";
import { UserFacingError, toUserFacing } from "../utils/errors";
import { SavedVideo, TrackMeta, getSaved, saveVideo } from "./cache";
import { logEvent } from "./log";
import { CaptionTrack, downloadTrack, getVideoInfo, trackPreference } from "./transcript";

/**
 * The transcript flow: saved copy first, otherwise YouTube (services/transcript.ts),
 * then save. Every error that reaches the screen is a UserFacingError; technical
 * details go to the local log.
 */
const meta = (t: CaptionTrack): TrackMeta => ({ id: t.id, languageCode: t.languageCode, name: t.name, automatic: t.automatic });

function report(error: unknown, videoId: string): UserFacingError {
  const userError = toUserFacing(error);
  if (userError.kind === "format") logEvent(`Format (${videoId}): ${userError.detail ?? "?"}`);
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

/** Fetches a video from YouTube and saves it. `preferredTrackId` keeps the user's language on "Yenile". */
export async function fetchVideo(videoId: string, preferredTrackId?: string): Promise<SavedVideo> {
  try {
    const info = await getVideoInfo(videoId);
    if (!info.tracks.length) throw new UserFacingError("no-captions");
    const { track, lines } = await downloadFirst(info.tracks, preferredTrackId);
    const video: SavedVideo = {
      videoId, title: info.title, author: info.author, lengthSeconds: info.lengthSeconds,
      tracks: info.tracks.map(meta), selectedTrackId: track.id, lines: { [track.id]: lines }, savedAt: Date.now(),
    };
    await saveVideo(video).catch(error => logEvent(`Kaydedilemedi: ${String(error)}`));
    return video;
  } catch (error) { throw report(error, videoId); }
}

/** A saved copy when there is one (no internet needed), otherwise YouTube. */
export async function openVideo(videoId: string): Promise<{ video: SavedVideo; fromCache: boolean }> {
  const saved = await getSaved(videoId);
  if (saved && saved.lines[saved.selectedTrackId]?.length) {
    const video = { ...saved, savedAt: Date.now() };
    void saveVideo(video).catch(() => undefined); // moves it to the top of "Son Videolar"
    return { video, fromCache: true };
  }
  return { video: await fetchVideo(videoId), fromCache: false };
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
