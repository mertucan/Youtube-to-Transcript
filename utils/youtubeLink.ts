export type ParsedYoutubeLink = { videoId: string; canonicalUrl: string };

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = ["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"];
/**
 * Anything that looks like a YouTube address, with or without https:// in
 * front. The first group makes sure the match starts at a word boundary, so
 * "notyoutube.com" is not read as "youtube.com".
 */
const CANDIDATE = /(^|[^\w.-])((?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s<>"'`]*)/gi;

export const watchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;

function parseCandidate(candidate: string): ParsedYoutubeLink | null {
  // A link at the end of a sentence often carries the sentence's punctuation.
  const trimmed = candidate.replace(/[.,;:!?)\]}»”’]+$/, "");
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let videoId: string | null = null;
    if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    else if (HOSTS.includes(host)) {
      videoId = url.pathname.replace(/\/+$/, "") === "/watch"
        ? url.searchParams.get("v")
        : /^\/(?:shorts|live|embed|v)\/([^/?#]+)/.exec(url.pathname)?.[1] ?? null;
    }
    return videoId && ID.test(videoId) ? { videoId, canonicalUrl: watchUrl(videoId) } : null;
  } catch { return null; }
}

/** Every YouTube video link in the text, in order, each video once. */
export function parseYoutubeLinks(input: string): ParsedYoutubeLink[] {
  const found: ParsedYoutubeLink[] = []; const seen = new Set<string>();
  for (const match of input.matchAll(CANDIDATE)) {
    const parsed = parseCandidate(match[2] ?? "");
    if (parsed && !seen.has(parsed.videoId)) { seen.add(parsed.videoId); found.push(parsed); }
  }
  return found;
}

/** The first YouTube video link in the text, or null. */
export function parseYoutubeLink(input: string): ParsedYoutubeLink | null {
  return parseYoutubeLinks(input)[0] ?? null;
}
