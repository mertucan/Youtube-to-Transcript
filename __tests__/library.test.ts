import { getSaved } from "../services/cache";
import { hasGeminiKey, transcribeWithGemini } from "../services/gemini";
import { AI_TRACK_ID, fetchVideo } from "../services/library";
import { downloadTrack, getVideoInfo } from "../services/transcript";

jest.mock("../services/transcript", () => ({ ...jest.requireActual("../services/transcript"), getVideoInfo: jest.fn(), downloadTrack: jest.fn() }));
jest.mock("../services/gemini", () => ({ hasGeminiKey: jest.fn(), transcribeWithGemini: jest.fn() }));

const info = (tracks: Array<{ id: string; languageCode: string; automatic: boolean }>) => ({
  videoId: "aaaaaaaaaaa", title: "Başlık", author: "Kanal", lengthSeconds: 4317,
  tracks: tracks.map(t => ({ ...t, baseUrl: `https://x/${t.id}`, name: t.languageCode })),
});
const lines = [{ startMs: 0, durationMs: 1000, text: "Merhaba." }];

// Only these mocks: resetAllMocks would also wipe the in-memory AsyncStorage mock.
beforeEach(() => [getVideoInfo, downloadTrack, hasGeminiKey, transcribeWithGemini].forEach(mock => jest.mocked(mock).mockReset()));

test("captions are used when the video has them; Gemini is not called", async () => {
  jest.mocked(getVideoInfo).mockResolvedValue(info([{ id: ".tr", languageCode: "tr", automatic: false }]));
  jest.mocked(downloadTrack).mockResolvedValue(lines);
  jest.mocked(hasGeminiKey).mockReturnValue(true);
  const video = await fetchVideo("aaaaaaaaaaa");
  expect(video.selectedTrackId).toBe(".tr");
  expect(transcribeWithGemini).not.toHaveBeenCalled();
});

test("no caption tracks: Gemini writes the transcript, with progress, and it is saved", async () => {
  jest.mocked(getVideoInfo).mockResolvedValue(info([]));
  jest.mocked(hasGeminiKey).mockReturnValue(true);
  jest.mocked(transcribeWithGemini).mockImplementation(async (_id, _length, onProgress) => {
    onProgress?.(0, 8); onProgress?.(1, 8);
    return { languageCode: "en", lines };
  });
  const progress: Array<string | null> = [];
  const video = await fetchVideo("aaaaaaaaaaa", undefined, message => progress.push(message));
  expect(video.tracks).toEqual([{ id: AI_TRACK_ID, languageCode: "en", name: "en", automatic: true, source: "ai" }]);
  expect(video.lines[AI_TRACK_ID]).toEqual(lines);
  expect(progress).toEqual(["Altyazı yok, yapay zekâ videoyu dinliyor… (1/8)", "Altyazı yok, yapay zekâ videoyu dinliyor… (2/8)"]);
  expect((await getSaved("aaaaaaaaaaa"))?.selectedTrackId).toBe(AI_TRACK_ID);
});

test("caption tracks that are all empty also fall back to Gemini", async () => {
  jest.mocked(getVideoInfo).mockResolvedValue(info([{ id: "a.en", languageCode: "en", automatic: true }]));
  jest.mocked(downloadTrack).mockResolvedValue(null);
  jest.mocked(hasGeminiKey).mockReturnValue(true);
  jest.mocked(transcribeWithGemini).mockResolvedValue({ languageCode: "en", lines });
  expect((await fetchVideo("aaaaaaaaaaa")).selectedTrackId).toBe(AI_TRACK_ID);
});

test("without a key the old message stays", async () => {
  jest.mocked(getVideoInfo).mockResolvedValue(info([]));
  jest.mocked(hasGeminiKey).mockReturnValue(false);
  await expect(fetchVideo("aaaaaaaaaaa")).rejects.toMatchObject({ kind: "no-captions" });
  expect(transcribeWithGemini).not.toHaveBeenCalled();
});

test("private or missing videos do not go to Gemini", async () => {
  const { UserFacingError } = jest.requireActual("../utils/errors");
  jest.mocked(getVideoInfo).mockRejectedValue(new UserFacingError("restricted"));
  jest.mocked(hasGeminiKey).mockReturnValue(true);
  await expect(fetchVideo("aaaaaaaaaaa")).rejects.toMatchObject({ kind: "restricted" });
  expect(transcribeWithGemini).not.toHaveBeenCalled();
});
