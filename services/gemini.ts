import { CaptionLine } from "../utils/cues";
import { ErrorKind, UserFacingError } from "../utils/errors";

/**
 * Transcripts for videos without captions, made by Gemini from the YouTube
 * link itself ("video understanding", https://ai.google.dev/gemini-api/docs/video-understanding).
 * Everything that talks to Gemini lives in this file.
 *
 * - Needs EXPO_PUBLIC_GEMINI_API_KEY in .env (a free key from aistudio.google.com).
 *   Without it the app works as before and says the video has no captions.
 * - Only public videos work. The free tier allows about 8 hours of YouTube
 *   video per day in total.
 * - Gemini writes down the speech in its own language; it does not translate.
 * - Long videos are sent in 10-minute sections, one request each, with the
 *   video at low media resolution: only the sound matters here.
 *
 * If it breaks: a model was retired or renamed, so update MODELS. To list the
 * models a key can use:
 *   curl "https://generativelanguage.googleapis.com/v1beta/models" -H "x-goog-api-key: YOUR_KEY"
 */
export const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.8-flash"] as const;
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const SECTION_SECONDS = 600;
/** A video up to this long goes in one request. */
const SINGLE_REQUEST_SECONDS = 720;
const REQUEST_TIMEOUT_MS = 240_000;
const MAX_WAIT_SECONDS = 60;

export const geminiKey = (): string => (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? "").trim();
export const hasGeminiKey = () => { const key = geminiKey(); return key.length > 20 && !key.startsWith("PASTE_"); };

const PROMPT = `Bu videodaki konuşmayı kelimesi kelimesine yazıya dök.
- Konuşulan dilde yaz; çevirme, özetleme, kısaltma, yorum ekleme. Tekrarlar da dahil her şeyi sırasıyla ver.
- Doğru noktalama ve büyük-küçük harf kullan, okunur cümleler kur.
- Her satır bir ya da iki cümle olsun ve en fazla 15 saniyelik konuşmayı kapsasın.
- start: satırın başladığı an, videonun başından itibaren MM:SS biçiminde (bir saati aşan videoda H:MM:SS).
- Anlaşılmayan yerleri uydurma; [anlaşılmıyor] yaz. Müzik, ses efekti ve ekrandaki yazılar için satır yazma.
- language: konuşmanın dili, ISO 639-1 kodu ("en", "tr", "de"...). Birden fazla dil varsa en çok konuşulanı.
- Videoda konuşma yoksa lines boş olsun.`;

const SCHEMA = {
  type: "object",
  properties: {
    language: { type: "string" },
    lines: { type: "array", items: { type: "object", properties: { start: { type: "string" }, text: { type: "string" } }, required: ["start", "text"] } },
  },
  required: ["language", "lines"],
};
export type GeminiAnswer = { language?: string; lines?: Array<{ start?: string; text?: string }> };
export type Section = { startSeconds: number; endSeconds: number };

/** Splits a long video into equal sections of about 10 minutes; null when one request is enough. */
export function planSections(lengthSeconds: number | null, sectionSeconds = SECTION_SECONDS, singleLimit = SINGLE_REQUEST_SECONDS): Section[] | null {
  if (!lengthSeconds || lengthSeconds <= singleLimit) return null;
  const count = Math.ceil(lengthSeconds / sectionSeconds); const size = lengthSeconds / count;
  return Array.from({ length: count }, (_, i) => ({ startSeconds: Math.round(i * size), endSeconds: i === count - 1 ? lengthSeconds : Math.round((i + 1) * size) }));
}

/** "MM:SS", "H:MM:SS", "MM:SS.s" or plain seconds → seconds; NaN when unreadable. */
export function parseTimestamp(value: string): number {
  const parts = value.trim().split(":").map(Number);
  if (!value.trim() || parts.some(n => !Number.isFinite(n))) return Number.NaN;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

/**
 * Turns Gemini's lines into caption lines. Lines outside the section (Gemini
 * sometimes runs past it) and empty lines are dropped. Each line lasts until
 * the next one starts, at most 15 s.
 */
export function answerToLines(answer: GeminiAnswer, section: Section | null, lengthSeconds: number | null): CaptionLine[] {
  const from = section?.startSeconds ?? 0;
  const to = section?.endSeconds ?? (lengthSeconds ?? Infinity);
  const timed = (answer.lines ?? [])
    .map(line => ({ start: parseTimestamp(line.start ?? ""), text: (line.text ?? "").replace(/\s+/g, " ").trim() }))
    .filter(line => line.text && Number.isFinite(line.start) && line.start >= from - 2 && line.start < to + 2)
    .sort((a, b) => a.start - b.start);
  return timed.map((line, i) => {
    const next = timed[i + 1]?.start ?? Math.min(to, line.start + 15);
    const startMs = Math.round(Math.max(line.start, 0) * 1000);
    return { startMs, durationMs: Math.max(500, Math.min(15_000, Math.round(next * 1000) - startMs)), text: line.text };
  });
}

type Failure = { kind: ErrorKind | "rate-limit" | "server" | "bad-response"; retryAfter?: number };
type ErrorBody = { error?: { message?: string; details?: Array<{ retryDelay?: string; violations?: Array<{ quotaId?: string }> }> } };

/** Sorts a failed Gemini response into what the app does next. Exported for tests. */
export function classifyGeminiError(status: number, body: ErrorBody): Failure {
  const error = body.error ?? {}; const message = error.message ?? "";
  if (status === 429) {
    const daily = (error.details ?? []).flatMap(d => d.violations ?? []).some(v => /PerDay/i.test(v.quotaId ?? ""));
    const retry = Number.parseFloat((error.details ?? []).find(d => d.retryDelay)?.retryDelay ?? "");
    return daily ? { kind: "ai-quota" } : { kind: "rate-limit", retryAfter: Number.isFinite(retry) ? Math.ceil(retry) : 20 };
  }
  if (status === 401 || status === 403 || /api key|API_KEY/i.test(message)) return { kind: "ai-key" };
  if (status === 400 || status === 404) return /video|file|uri|url|youtube/i.test(message) ? { kind: "ai-video" } : { kind: "bad-response" };
  return { kind: "server", retryAfter: 5 };
}

class GeminiFailure extends Error { constructor(public readonly failure: Failure, detail = "") { super(`${failure.kind} ${detail}`.trim()); } }
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function request(model: string, videoUrl: string, section: Section | null): Promise<GeminiAnswer> {
  const video = {
    file_data: { file_uri: videoUrl },
    ...(section ? { video_metadata: { start_offset: `${section.startSeconds}s`, end_offset: `${section.endSeconds}s` } } : {}),
  };
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const text = section ? `${PROMPT}\nYalnızca ${clock(section.startSeconds)} ile ${clock(section.endSeconds)} arasını yaz; zamanlar yine videonun başından itibaren olsun.` : PROMPT;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${ENDPOINT}/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey() },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [video, { text }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.1, mediaResolution: "MEDIA_RESOLUTION_LOW" },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    throw controller.signal.aborted ? new GeminiFailure({ kind: "server", retryAfter: 0 }, "timeout") : new GeminiFailure({ kind: "network" });
  } finally { clearTimeout(timer); }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as ErrorBody;
    throw new GeminiFailure(classifyGeminiError(response.status, body), `${model} HTTP ${response.status}: ${body.error?.message ?? ""}`);
  }
  const data = await response.json() as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }> };
  const candidate = data.candidates?.[0];
  const output = (candidate?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? "").join("").trim();
  if (!output || candidate?.finishReason === "MAX_TOKENS") throw new GeminiFailure({ kind: "bad-response" }, `${model} finish ${candidate?.finishReason ?? "?"}`);
  try {
    const answer = JSON.parse(output) as GeminiAnswer;
    if (!Array.isArray(answer.lines)) throw new Error("no lines");
    return answer;
  } catch { throw new GeminiFailure({ kind: "bad-response" }, `${model} invalid JSON`); }
}

/** Models already out of daily quota in this app session are skipped. */
const exhausted = new Set<string>();

/**
 * One section: tries the models in order. Waits out per-minute limits,
 * retries server errors, and moves to the next model when one is out of
 * daily quota or answers badly.
 */
async function transcribeSection(videoUrl: string, section: Section | null): Promise<GeminiAnswer> {
  let last: GeminiFailure = new GeminiFailure({ kind: "ai-busy" });
  for (const model of MODELS.filter(m => !exhausted.has(m))) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { return await request(model, videoUrl, section); }
      catch (error) {
        last = error instanceof GeminiFailure ? error : new GeminiFailure({ kind: "bad-response" }, String(error));
        const { kind, retryAfter = 0 } = last.failure;
        if (kind === "ai-key" || kind === "ai-video" || kind === "network") throw last;
        if (kind === "ai-quota") { exhausted.add(model); break; }
        if ((kind === "rate-limit" || kind === "server") && attempt < 2 && retryAfter <= MAX_WAIT_SECONDS) { await sleep(retryAfter * 1000); continue; }
        break;
      }
    }
  }
  throw last;
}

const toUserError = (failure: GeminiFailure): UserFacingError => {
  const kind = failure.failure.kind;
  const userKind: ErrorKind = kind === "rate-limit" || kind === "server" || kind === "bad-response" ? "ai-busy" : kind;
  return new UserFacingError(userKind, `Gemini: ${failure.message}`);
};

export type AiTranscript = { languageCode: string; lines: CaptionLine[] };

/**
 * The whole video's transcript. `onProgress(done, total)` is called before
 * each section. Throws UserFacingError (ai-quota, ai-busy, ai-key, ai-video,
 * network, no-speech).
 */
export async function transcribeWithGemini(videoId: string, lengthSeconds: number | null, onProgress?: (done: number, total: number) => void): Promise<AiTranscript> {
  if (!hasGeminiKey()) throw new UserFacingError("no-captions");
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const sections: (Section | null)[] = planSections(lengthSeconds) ?? [null];
  const lines: CaptionLine[] = []; const languages: string[] = [];
  for (const [index, section] of sections.entries()) {
    onProgress?.(index, sections.length);
    let answer: GeminiAnswer;
    try { answer = await transcribeSection(url, section); }
    catch (error) { throw error instanceof GeminiFailure ? toUserError(error) : error; }
    lines.push(...answerToLines(answer, section, lengthSeconds));
    if (answer.language) languages.push(answer.language.toLowerCase().trim());
  }
  const meaningful = lines.filter(l => l.text.replace(/\[[^\]]*\]/g, "").trim());
  if (!meaningful.length) throw new UserFacingError("no-speech");
  // The language most sections reported.
  const counts = new Map<string, number>(); languages.forEach(l => counts.set(l, (counts.get(l) ?? 0) + 1));
  const languageCode = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "und";
  return { languageCode, lines };
}
