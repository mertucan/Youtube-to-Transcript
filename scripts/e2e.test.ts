/**
 * @jest-environment node
 *
 * End-to-end check against the real YouTube (needs internet). Not part of
 * `npm test`; run it with `npm run e2e` when transcripts stop working or after
 * changing services/transcript.ts. The videos are public examples picked in
 * December 2026; replace any that disappear.
 */
import { fetchVideo } from "../services/library";
import { getVideoInfo } from "../services/transcript";
import { groupCaptionLines, plainText, prepareLines, timedText, toParagraphs } from "../utils/cues";
import { trackLabel } from "../utils/languages";
import { UserFacingError } from "../utils/errors";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const AUTOMATIC = "Nf7AoF-cTIY"; // Turkish talk, automatic Turkish captions only
const MANUAL_TURKISH = "X0R9fdX9A_g"; // human English + Turkish tracks and automatic Turkish
const MANUAL_ENGLISH = "jNQXAC9IVRw"; // "Me at the zoo": human English (and German) only
const NO_CAPTIONS = "rdGGwVj89OM"; // a song with no caption tracks
const MISSING = "aaaaaaaaaaa";

async function summarize(videoId: string) {
  const started = Date.now();
  const video = await fetchVideo(videoId);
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
  console.log(`▶ ${NO_CAPTIONS}: ${info.title}, ${info.tracks.length} tracks → ${await kindOf(fetchVideo(NO_CAPTIONS))}`);
  expect(await kindOf(fetchVideo(NO_CAPTIONS))).toBe("no-captions");
});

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
