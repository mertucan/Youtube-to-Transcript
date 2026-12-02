import { chooseCaptionTrack, parseJson3, parseTracks, trackPreference } from "../services/transcript";

const t = (languageCode: string, automatic = false) => ({ languageCode, automatic });

describe("chooseCaptionTrack", () => {
  test("human Turkish track first", () => {
    expect(chooseCaptionTrack([t("en"), t("en", true), t("tr")])).toEqual(t("tr"));
    expect(chooseCaptionTrack([t("tr-TR"), t("de")])).toEqual(t("tr-TR"));
  });
  test("then a human track in the spoken (automatic) language", () => {
    expect(chooseCaptionTrack([t("de"), t("en"), t("en-US", true)])).toEqual(t("en"));
  });
  test("then any human track", () => {
    expect(chooseCaptionTrack([t("de"), t("fr"), t("en", true)])).toEqual(t("de"));
    expect(chooseCaptionTrack([t("ja")])).toEqual(t("ja"));
  });
  test("then the automatic track", () => {
    expect(chooseCaptionTrack([t("tr", true)])).toEqual(t("tr", true));
  });
  test("an automatic Turkish track does not beat a human track", () => {
    expect(chooseCaptionTrack([t("tr", true), t("en")])).toEqual(t("en"));
  });
  test("null without tracks", () => {
    expect(chooseCaptionTrack([])).toBeNull();
  });
});

test("trackPreference lists every track in preference order", () => {
  const tracks = [t("en", true), t("de"), t("en"), t("tr")];
  expect(trackPreference(tracks)).toEqual([t("tr"), t("en"), t("de"), t("en", true)]);
});

test("parseTracks reads the player response", () => {
  const tracks = parseTracks({
    captions: { playerCaptionsTracklistRenderer: { captionTracks: [
      { baseUrl: "https://x/1", languageCode: "en", name: { simpleText: "English" }, vssId: ".en" },
      { baseUrl: "https://x/2", languageCode: "en", kind: "asr", name: { runs: [{ text: "English (auto-generated)" }] }, vssId: "a.en" },
      { languageCode: "de" },
    ] } },
  });
  expect(tracks).toEqual([
    { id: ".en", baseUrl: "https://x/1", languageCode: "en", name: "English", automatic: false },
    { id: "a.en", baseUrl: "https://x/2", languageCode: "en", name: "English (auto-generated)", automatic: true },
  ]);
  expect(parseTracks({})).toEqual([]);
});

describe("parseJson3", () => {
  test("keeps text events, drops set-up and aAppend events", () => {
    const body = JSON.stringify({
      wireMagic: "pb3",
      events: [
        { tStartMs: 0, dDurationMs: 99000, id: 1, wpWinPosId: 1 },
        { tStartMs: 1200, dDurationMs: 2160, segs: [{ utf8: "All right, so here we are,\nin front of" }] },
        { tStartMs: 3360, dDurationMs: 10, aAppend: 1, segs: [{ utf8: "\n" }] },
        { tStartMs: 5318, dDurationMs: 2000, segs: [{ utf8: "the " }, { utf8: "elephants" }] },
      ],
    });
    expect(parseJson3(body)).toEqual([
      { startMs: 1200, durationMs: 2160, text: "All right, so here we are,\nin front of" },
      { startMs: 5318, durationMs: 2000, text: "the elephants" },
    ]);
  });
  test("automatic captions end shortly after the last word", () => {
    const body = JSON.stringify({ events: [{ tStartMs: 1000, dDurationMs: 5000, segs: [{ utf8: "bugün" }, { utf8: " ekmek", tOffsetMs: 400 }, { utf8: " yapacağız", tOffsetMs: 900 }] }] });
    expect(parseJson3(body)).toEqual([{ startMs: 1000, durationMs: 1500, text: "bugün ekmek yapacağız" }]);
  });
  test.each(["", "   ", "not json", "<html></html>", "null", "{}"])("no captions for %p", body => {
    expect(parseJson3(body)).toBeNull();
  });
  test("missing fields default to zero and empty", () => {
    expect(parseJson3(JSON.stringify({ events: [{ segs: [{}] }] }))).toEqual([{ startMs: 0, durationMs: 0, text: "" }]);
  });
});
