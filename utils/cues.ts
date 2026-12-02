import { cleanCaptionText, countWords, stripNotes } from "./text";

/** One caption event as YouTube sends it: a few words on screen. `durationMs` is how long the words are spoken. */
export type CaptionLine = { startMs: number; durationMs: number; text: string };
/** A readable piece of the transcript with the time it starts. */
export type Cue = { startMs: number; endMs: number; text: string };

const SENTENCE_END = /[.!?…。！？]["'”’»)\]]*$/;
const endsSentence = (text: string) => SENTENCE_END.test(text);
const endOf = (line: CaptionLine) => line.startMs + Math.max(0, line.durationMs);

/** Cleans every line (entities, spaces), optionally drops notes such as "[Müzik]", and removes lines left empty. */
export function prepareLines(lines: CaptionLine[], hideNotes: boolean): CaptionLine[] {
  return lines
    .map(line => {
      const clean = cleanCaptionText(line.text);
      return { ...line, text: hideNotes ? stripNotes(clean) : clean };
    })
    .filter(line => line.text.length > 0)
    .sort((a, b) => a.startMs - b.startMs);
}

/**
 * Joins short caption lines into cues of about one sentence, for the timed
 * view: a cue ends after a finished sentence, at a pause, or at the length
 * or duration limit (automatic captions have no punctuation at all).
 */
export function groupCaptionLines(lines: CaptionLine[], { minChars = 40, maxChars = 160, maxMs = 9000, pauseMs = 1200 } = {}): Cue[] {
  const cues: Cue[] = [];
  let text = ""; let start = 0; let end = 0;
  const flush = () => { if (text) cues.push({ startMs: start, endMs: end, text }); text = ""; };
  for (const line of lines) {
    const clean = line.text.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    if (text && (line.startMs - end > pauseMs || text.length + clean.length + 1 > maxChars || endOf(line) - start > maxMs)) flush();
    if (!text) start = line.startMs;
    text = text ? `${text} ${clean}` : clean;
    end = Math.max(end, endOf(line));
    if (text.length >= minChars && endsSentence(text)) flush();
  }
  flush();
  return cues;
}

export type ParagraphOptions = {
  /** A silence longer than this starts a new paragraph. */
  pauseMs?: number;
  /** A pause does not end a paragraph shorter than this, so one-line paragraphs are avoided. */
  minWords?: number;
  /** Unpunctuated text: a paragraph ends at the first line break after this many words. */
  maxWords?: number;
  /** Punctuated text: a paragraph ends at the first sentence end after this many words... */
  sentenceWords?: number;
  /** ...and at a line break here even without one. */
  hardMaxWords?: number;
};

/**
 * True when the text ends a sentence: ".", "!" or "?" (also before closing
 * quotes or brackets). An ellipsis does not count: in captions "..." marks a
 * pause in the middle of a sentence.
 */
export function endsParagraphSentence(text: string): boolean {
  const core = text.replace(/["'”’»)\]]+$/, "");
  return /[.!?。！？]$/.test(core) && !/(\.\.|…)$/.test(core);
}

/** Whether the track has real punctuation (human captions, and some newer automatic ones). */
export function isPunctuated(lines: CaptionLine[]): boolean {
  if (!lines.length) return false;
  return lines.filter(l => /[.!?。！？]/.test(l.text)).length / lines.length >= 0.1;
}

/**
 * Plain-text paragraphs, ready to copy.
 * - Unpunctuated text (most automatic captions): a paragraph ends at a pause
 *   longer than 1.5 s, or after about 70–80 words.
 * - Punctuated text (human captions, some automatic ones): a paragraph ends
 *   at a sentence end once it has about 45 words, or at a long pause after a
 *   sentence end.
 * `automatic`: the first letter of unpunctuated automatic text is capitalised.
 */
export function toParagraphs(lines: CaptionLine[], automatic: boolean, options: ParagraphOptions = {}): Cue[] {
  const { pauseMs = 1500, minWords = 12, maxWords = 70, sentenceWords = 45, hardMaxWords = 120 } = options;
  const punctuated = isPunctuated(lines);
  const paragraphs: Cue[] = [];
  let parts: string[] = []; let words = 0; let start = 0; let end = 0;
  const flush = () => {
    if (parts.length) paragraphs.push({ startMs: start, endMs: end, text: parts.join(" ") });
    parts = []; words = 0;
  };
  for (const line of lines) {
    const text = line.text.replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (parts.length) {
      const pause = line.startMs - end > pauseMs;
      const sentenceEnd = punctuated && endsParagraphSentence(parts[parts.length - 1] ?? "");
      const shouldBreak = punctuated
        ? (sentenceEnd && (words >= sentenceWords || (pause && words >= minWords))) || words >= hardMaxWords
        : (pause && words >= minWords) || words >= maxWords;
      if (shouldBreak) flush();
    }
    if (!parts.length) start = line.startMs;
    parts.push(text); words += countWords(text);
    end = Math.max(end, endOf(line));
  }
  flush();
  // Only the very first letter: without punctuation a later paragraph may start mid-sentence.
  const first = paragraphs[0];
  if (automatic && !punctuated && first) paragraphs[0] = { ...first, text: capitalizeFirst(first.text) };
  return paragraphs;
}

/** Unpunctuated automatic captions are all lower case; a capital at the very start reads better. */
function capitalizeFirst(text: string): string {
  const first = text[0];
  if (!first) return text;
  const upper = first === "i" ? "İ" : first.toLocaleUpperCase("tr");
  return upper + text.slice(1);
}

/** "2:05", or "1:02:05" when the video is an hour or longer. Minutes are zero-padded: "02:15". */
export function formatClock(ms: number, withHours = false): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600); const m = Math.floor((total % 3600) / 60); const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return withHours || h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** The plain view as one string: paragraphs separated by an empty line. */
export const plainText = (paragraphs: Cue[]) => paragraphs.map(p => p.text).join("\n\n");

/** The timed view as one string: "[02:15] text" lines. */
export function timedText(cues: Cue[], lengthSeconds?: number | null): string {
  const withHours = (lengthSeconds ?? 0) >= 3600 || (cues.at(-1)?.startMs ?? 0) >= 3_600_000;
  return cues.map(c => `[${formatClock(c.startMs, withHours)}] ${c.text}`).join("\n");
}

/** Video length for the header: "12:34" or "1:02:03". */
export function formatDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds <= 0) return null;
  return formatClock(seconds * 1000).replace(/^0(\d:)/, "$1");
}
