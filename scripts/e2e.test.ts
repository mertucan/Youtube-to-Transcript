/**
 * @jest-environment node
 *
 * End-to-end check against the real YouTube (needs internet). Not part of
 * `npm test`; run it with `npm run e2e` when transcripts stop working or after
 * changing services/transcript.ts or services/gemini.ts. The videos are
 * public examples picked in December 2026; replace any that disappear.
 *
 * With EXPO_PUBLIC_GEMINI_API_KEY in .env, the Gemini test also runs: it
 * transcribes a 72-minute video without captions (8 requests, a few minutes,
 * about 1.2 hours of the free daily video allowance). Skip it with
 * `npm run e2e -- -t "^(?!.*Gemini)"`.
 */
import { existsSync, readFileSync } from "node:fs";
import { fetchVideo } from "../services/library";
import { hasGeminiKey } from "../services/gemini";
import { getVideoInfo } from "../services/transcript";
import { groupCaptionLines, plainText, prepareLines, timedText, toParagraphs } from "../utils/cues";
import { trackLabel } from "../utils/languages";
import { UserFacingError } from "../utils/errors";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

// Jest does not read .env; the key is loaded here the way Expo would.
const envFile = `${__dirname}/../.env`;
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match?.[1] && !process.env[match[1]]) process.env[match[1]] = match[2]?.replace(/^["']|["']$/g, "");
  }
}

const AUTOMATIC = "Nf7AoF-cTIY"; // Turkish talk, automatic Turkish captions only
const MANUAL_TURKISH = "X0R9fdX9A_g"; // human English + Turkish tracks and automatic Turkish
const MANUAL_ENGLISH = "jNQXAC9IVRw"; // "Me at the zoo": human English (and German) only
const NO_CAPTIONS = "rdGGwVj89OM"; // a song with no caption tracks
const NO_CAPTIONS_TALK = "KqGhUbD5re8"; // a 72-minute English talk with no caption tracks
const MISSING = "aaaaaaaaaaa";

async function summarize(videoId: string, onProgress?: (message: string | null) => void) {
  const started = Date.now();
  const video = await fetchVideo(videoId, undefined, onProgress);
  const track = video.tracks.find(t => t.id === video.selectedTrackId)!;
  const lines = prepareLines(video.lines[track.id]!, true);
  const paragraphs = toParagraphs(lines, track.automatic);
  const cues = groupCaptionLines(lines);
  const words = plainText(paragraphs).split(/\s+/).length;
  console.log([
    `▶ ${videoId}: ${video.title} — ${video.author} (${video.lengthSeconds}s) in ${Date.now() - started} ms`,
    `  tracks: ${video.tracks.map(trackLabel).join(", ")}`,
    `  chosen: ${trackLabel(track)}; ${lines.length} lines, ${paragraphs.length} paragraphs, ${cues.length} timed lines, ${words} words`,
    `  plain: ${plainText(paragraphs).slice(0, 260).replace(/\n/g, " ¶ ")}…`,
    `  timed: ${timedText(cues, video.lengthSeconds).split("\n").slice(0, 3).join(" | ")}`,
  ].join("\n"));
  return { video, track, paragraphs, cues };
}

const kindOf = async (promise: Promise<unknown>) => {
  try { await promise; return "ok"; } catch (error) { return error instanceof UserFacingError ? error.kind : String(error); }
};

test("automatic captions", async () => {
  const { track, paragraphs } = await summarize(AUTOMATIC);
  expect(track.automatic).toBe(true);
  expect(paragraphs.length).toBeGreaterThan(3);
});

test("human Turkish track is preferred", async () => {
  const { track, paragraphs } = await summarize(MANUAL_TURKISH);
  expect(track.automatic).toBe(false);
  expect(track.languageCode.startsWith("tr")).toBe(true);
  expect(paragraphs.length).toBeGreaterThan(0);
});

test("human English track", async () => {
  const { track, video } = await summarize(MANUAL_ENGLISH);
  expect(track.automatic).toBe(false);
  expect(track.languageCode).toBe("en");
  expect(video.title).toBe("Me at the zoo");
});

test("video without captions", async () => {
  const info = await getVideoInfo(NO_CAPTIONS);
  console.log(`▶ ${NO_CAPTIONS}: ${info.title}, ${info.tracks.length} tracks`);
  expect(info.tracks).toHaveLength(0);
  // With a key this video would go to Gemini; that is tested below with a talk.
  if (!hasGeminiKey()) expect(await kindOf(fetchVideo(NO_CAPTIONS))).toBe("no-captions");
});

(hasGeminiKey() ? test : test.skip)("Gemini: long video without captions", async () => {
  const progress: string[] = [];
  const { video, track, paragraphs, cues } = await summarize(NO_CAPTIONS_TALK, message => { if (message) progress.push(message); });
  console.log(`  progress: ${progress.join(" | ")}\n  last timed lines: ${timedText(cues, video.lengthSeconds).split("\n").slice(-2).join(" | ")}`);
  expect(track.source).toBe("ai");
  expect(paragraphs.length).toBeGreaterThan(10);
  // The transcript should reach the end of the video, not stop after the first section.
  expect(cues.at(-1)!.startMs / 1000).toBeGreaterThan((video.lengthSeconds ?? 0) * 0.85);
}, 20 * 60_000);

test("missing video", async () => {
  expect(await kindOf(fetchVideo(MISSING))).toBe("not-found");
});

// `E2E_DUMP=<folder> npm run e2e -- -t dump` writes the full texts there, to judge the paragraphs by eye.
if (process.env.E2E_DUMP) {
  test("dump", async () => {
    const fs = require("node:fs") as typeof import("node:fs");
    for (const id of [AUTOMATIC, MANUAL_TURKISH]) {
      const video = await fetchVideo(id); const track = video.tracks.find(t => t.id === video.selectedTrackId)!;
      const lines = prepareLines(video.lines[track.id]!, true);
      fs.writeFileSync(`${process.env.E2E_DUMP}/${id}.txt`, `${plainText(toParagraphs(lines, track.automatic))}\n\n=====\n\n${timedText(groupCaptionLines(lines), video.lengthSeconds)}`);
    }
  });
}
