import { CaptionLine } from "../utils/cues";
import { baseLanguage } from "../utils/languages";
import { UserFacingError } from "../utils/errors";

/**
 * Everything that talks to YouTube lives in this file, so a YouTube change
 * only needs a fix here.
 *
 * Method (checked December 2026):
 * - The official YouTube Data API only lets a video's owner download captions.
 * - The public `api/timedtext?type=list` endpoint returns nothing.
 * - Caption URLs on the watch web page return empty bodies without a
 *   proof-of-origin token.
 * - The Innertube `player` endpoint used by YouTube's own Android app returns
 *   the title, channel, length and caption tracks, and its caption URLs can be
 *   downloaded directly. This is what the app uses.
 *
 * If it breaks: first set CLIENT.clientVersion to the current YouTube Android
 * app version, then check the field names in `getVideoInfo` and `parseJson3`.
 */
const PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const CLIENT = { clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 34, hl: "en", gl: "US" };
const USER_AGENT = `com.google.android.youtube/${CLIENT.clientVersion} (Linux; U; Android 14) gzip`;
const TIMEOUT_MS = 20_000;

export type CaptionTrack = {
  /** Stable id of the track within the video (YouTube's vssId, such as ".en" or "a.en"). */
  id: string;
  baseUrl: string;
  languageCode: string;
  /** YouTube's English name for the track, used when the language has no Turkish name in the app. */
  name: string;
  /** true for YouTube's automatic (speech recognition) captions. */
  automatic: boolean;
};
export type VideoInfo = {
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number | null;
  tracks: CaptionTrack[];
};

export const thumbnailUrl = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

type Text = { simpleText?: string; runs?: Array<{ text?: string }> };
type RawTrack = { baseUrl?: string; languageCode?: string; kind?: string; name?: Text; vssId?: string };
type PlayerResponse = {
  playabilityStatus?: { status?: string; reason?: string };
  videoDetails?: { title?: string; author?: string; lengthSeconds?: string };
  captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: RawTrack[] } };
};

async function request(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetch(url, { ...init, signal: controller.signal }); }
  catch { throw new UserFacingError("network"); }
  finally { clearTimeout(timer); }
}

const textOf = (value?: Text) => value?.simpleText ?? value?.runs?.map(r => r.text ?? "").join("") ?? "";

/** Public metadata from oEmbed; used when the player endpoint gives no title. */
async function getOEmbed(videoId: string): Promise<{ title?: string; author_name?: string } | null> {
  try {
    const watch = `https://www.youtube.com/watch?v=${videoId}`;
    const response = await request(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`);
    return response.ok ? (await response.json()) as { title?: string; author_name?: string } : null;
  } catch { return null; }
}

/** Reads the caption track list from a player response. Exported for tests. */
export function parseTracks(data: PlayerResponse): CaptionTrack[] {
  return (data.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [])
    .filter((t): t is RawTrack & { baseUrl: string; languageCode: string } => !!t.baseUrl && !!t.languageCode)
    .map((t, i) => ({
      id: t.vssId || `${t.kind === "asr" ? "a" : ""}.${t.languageCode}.${i}`,
      baseUrl: t.baseUrl,
      languageCode: t.languageCode,
      name: textOf(t.name) || t.languageCode,
      automatic: t.kind === "asr",
    }));
}

/**
 * Title, channel, length and caption tracks of a video.
 * Throws UserFacingError: network, not-found, restricted, or format (the
 * response no longer looks like it used to).
 */
export async function getVideoInfo(videoId: string): Promise<VideoInfo> {
  const response = await request(PLAYER_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": USER_AGENT,
      "x-youtube-client-name": "3",
      "x-youtube-client-version": CLIENT.clientVersion,
    },
    body: JSON.stringify({ context: { client: CLIENT }, videoId, contentCheckOk: true, racyCheckOk: true }),
  });
  if (!response.ok) throw new UserFacingError("format", `player HTTP ${response.status}`);
  let data: PlayerResponse;
  try { data = await response.json() as PlayerResponse; }
  catch { throw new UserFacingError("format", "player response is not JSON"); }

  const status = data.playabilityStatus?.status;
  if (!status) throw new UserFacingError("format", "player response has no playabilityStatus");
  const tracks = parseTracks(data);
  // Captions are used whenever YouTube sends them, even if playback itself is limited.
  if (!tracks.length) {
    if (status === "ERROR") throw new UserFacingError("not-found", data.playabilityStatus?.reason);
    if (status !== "OK") throw new UserFacingError("restricted", `${status}: ${data.playabilityStatus?.reason ?? ""}`);
  }

  let title = data.videoDetails?.title?.trim() ?? "";
  let author = data.videoDetails?.author?.trim() ?? "";
  if (!title) {
    const oembed = await getOEmbed(videoId);
    title = oembed?.title?.trim() || "Başlıksız video";
    author ||= oembed?.author_name?.trim() ?? "";
  }
  const length = Number(data.videoDetails?.lengthSeconds);
  return { videoId, title, author, lengthSeconds: Number.isFinite(length) && length > 0 ? length : null, tracks };
}

/**
 * Default track:
 * 1. a human Turkish track;
 * 2. a human track in the spoken language (the automatic track's language);
 * 3. any human track;
 * 4. the automatic track.
 */
export function chooseCaptionTrack<T extends { languageCode: string; automatic: boolean }>(tracks: T[]): T | null {
  const manual = tracks.filter(t => !t.automatic);
  const automatic = tracks.find(t => t.automatic);
  return manual.find(t => baseLanguage(t.languageCode) === "tr")
    ?? (automatic && manual.find(t => baseLanguage(t.languageCode) === baseLanguage(automatic.languageCode)))
    ?? manual[0] ?? automatic ?? null;
}

/** Tracks in the order they should be tried: the default first, then the rest of `chooseCaptionTrack`'s order. */
export function trackPreference<T extends { languageCode: string; automatic: boolean }>(tracks: T[]): T[] {
  const ordered: T[] = []; let rest = [...tracks];
  for (let pick = chooseCaptionTrack(rest); pick; pick = chooseCaptionTrack(rest)) {
    ordered.push(pick); rest = rest.filter(t => t !== pick);
  }
  return ordered;
}

type Json3 = { events?: Array<{ tStartMs?: number; dDurationMs?: number; aAppend?: number; segs?: Array<{ utf8?: string; tOffsetMs?: number }> }> };

/**
 * Caption lines from YouTube's json3 format. Events without `segs` (window
 * set-up) and `aAppend` events (line breaks in automatic captions) are
 * skipped. Returns null for an empty body or broken JSON.
 *
 * Automatic captions keep each line on screen until the next one scrolls in,
 * so `dDurationMs` overlaps the next line. When word timings (`tOffsetMs`)
 * are present, the line is taken to end shortly after its last word, so real
 * pauses in the speech can be found.
 */
export function parseJson3(body: string): CaptionLine[] | null {
  if (!body.trim()) return null;
  let data: Json3;
  try { data = JSON.parse(body) as Json3; } catch { return null; }
  if (!data || typeof data !== "object" || !Array.isArray(data.events)) return null;
  return data.events
    .filter(e => Array.isArray(e.segs) && !e.aAppend)
    .map(e => {
      const segs = e.segs ?? [];
      const startMs = e.tStartMs ?? 0; const duration = e.dDurationMs ?? 0;
      const offsets = segs.map(s => s.tOffsetMs).filter((n): n is number => typeof n === "number");
      const durationMs = offsets.length ? Math.min(duration || Infinity, Math.max(...offsets) + 600) : duration;
      return { startMs, durationMs, text: segs.map(s => s.utf8 ?? "").join("") };
    });
}

/** Downloads one track. Returns null when it has no text (treated as "no captions"). */
export async function downloadTrack(track: CaptionTrack): Promise<CaptionLine[] | null> {
  const url = `${track.baseUrl.replace(/&fmt=[^&]*/g, "")}&fmt=json3`;
  const response = await request(url, { headers: { "user-agent": USER_AGENT } });
  if (!response.ok) throw new UserFacingError("format", `timedtext HTTP ${response.status}`);
  const lines = parseJson3(await response.text());
  return lines && lines.some(l => l.text.trim()) ? lines : null;
}
