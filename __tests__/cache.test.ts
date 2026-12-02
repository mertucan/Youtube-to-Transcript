import AsyncStorage from "@react-native-async-storage/async-storage";
import { MAX_VIDEOS, SavedVideo, clearHistory, getSaved, listHistory, removeSaved, saveVideo } from "../services/cache";

const video = (n: number): SavedVideo => ({
  videoId: `video${String(n).padStart(6, "0")}`, title: `Video ${n}`, author: "Kanal", lengthSeconds: 60,
  tracks: [{ id: ".tr", languageCode: "tr", name: "Turkish", automatic: false }], selectedTrackId: ".tr",
  lines: { ".tr": [{ startMs: 0, durationMs: 1000, text: `Merhaba ${n}` }] }, savedAt: n,
});

beforeEach(async () => { await AsyncStorage.clear(); });

test("saves and reads back a video, newest first in the history", async () => {
  await saveVideo(video(1)); await saveVideo(video(2));
  expect((await listHistory()).map(h => h.title)).toEqual(["Video 2", "Video 1"]);
  expect(await getSaved(video(1).videoId)).toEqual(video(1));
});

test("saving again moves a video to the top without duplicating it", async () => {
  await saveVideo(video(1)); await saveVideo(video(2)); await saveVideo({ ...video(1), title: "Yeni başlık" });
  expect((await listHistory()).map(h => h.title)).toEqual(["Yeni başlık", "Video 2"]);
});

test(`keeps at most ${MAX_VIDEOS} videos and deletes the oldest`, async () => {
  for (let n = 1; n <= MAX_VIDEOS + 3; n++) await saveVideo(video(n));
  const history = await listHistory();
  expect(history).toHaveLength(MAX_VIDEOS);
  expect(history.at(-1)?.title).toBe("Video 4");
  expect(await getSaved(video(1).videoId)).toBeNull();
  expect(await getSaved(video(4).videoId)).not.toBeNull();
});

test("full storage: the oldest videos are removed and the save succeeds", async () => {
  for (let n = 1; n <= 30; n++) await saveVideo(video(n));
  const original = AsyncStorage.setItem as jest.Mock;
  original.mockImplementationOnce(() => Promise.reject(new Error("database or disk is full")));
  await saveVideo(video(31));
  const history = await listHistory();
  expect(history[0]?.title).toBe("Video 31");
  expect(history).toHaveLength(11);
  expect(await getSaved(video(1).videoId)).toBeNull();
});

test("remove and clear", async () => {
  await saveVideo(video(1)); await saveVideo(video(2));
  await removeSaved(video(1).videoId);
  expect((await listHistory()).map(h => h.title)).toEqual(["Video 2"]);
  expect(await getSaved(video(1).videoId)).toBeNull();
  await clearHistory();
  expect(await listHistory()).toEqual([]);
  expect(await getSaved(video(2).videoId)).toBeNull();
});
