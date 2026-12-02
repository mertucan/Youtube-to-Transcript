import { answerToLines, classifyGeminiError, parseTimestamp, planSections, transcribeWithGemini } from "../services/gemini";
import { trackLabel } from "../utils/languages";

describe("planSections", () => {
  test("short videos go in one request", () => {
    expect(planSections(null)).toBeNull();
    expect(planSections(300)).toBeNull();
    expect(planSections(720)).toBeNull();
  });
  test("a 72-minute video is split into 8 sections of about 9 minutes", () => {
    const sections = planSections(4317)!;
    expect(sections).toHaveLength(8);
    expect(sections[0]).toEqual({ startSeconds: 0, endSeconds: 540 });
    expect(sections.at(-1)?.endSeconds).toBe(4317);
    for (let i = 1; i < sections.length; i++) expect(sections[i]!.startSeconds).toBe(sections[i - 1]!.endSeconds);
  });
});

test("parseTimestamp", () => {
  expect(parseTimestamp("01:05")).toBe(65);
  expect(parseTimestamp("1:02:03")).toBe(3723);
  expect(parseTimestamp("12:30.5")).toBe(750.5);
  expect(parseTimestamp("42")).toBe(42);
  expect(parseTimestamp("")).toBeNaN();
  expect(parseTimestamp("abc")).toBeNaN();
});

describe("answerToLines", () => {
  test("converts, sorts and gives each line the time until the next one", () => {
    const lines = answerToLines({ language: "en", lines: [
      { start: "00:10", text: "Second line." },
      { start: "00:02", text: "  First   line. " },
      { start: "00:40", text: "Third line." },
    ] }, null, 60);
    expect(lines).toEqual([
      { startMs: 2000, durationMs: 8000, text: "First line." },
      { startMs: 10_000, durationMs: 15_000, text: "Second line." }, // capped at 15 s
      { startMs: 40_000, durationMs: 15_000, text: "Third line." },
    ]);
  });
  test("drops empty lines, unreadable times and lines outside the section", () => {
    const lines = answerToLines({ lines: [
      { start: "09:00", text: "before the section" },
      { start: "10:05", text: "inside" },
      { start: "xx", text: "bad time" },
      { start: "11:00", text: "   " },
      { start: "25:00", text: "after the section" },
    ] }, { startSeconds: 600, endSeconds: 1200 }, 4000);
    expect(lines.map(l => l.text)).toEqual(["inside"]);
  });
  test("missing lines give an empty list", () => {
    expect(answerToLines({}, null, null)).toEqual([]);
  });
});

describe("classifyGeminiError", () => {
  test("daily quota vs per-minute limit", () => {
    expect(classifyGeminiError(429, { error: { details: [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }] } }).kind).toBe("ai-quota");
    expect(classifyGeminiError(429, { error: { details: [{ retryDelay: "17s" }] } })).toEqual({ kind: "rate-limit", retryAfter: 17 });
  });
  test("bad key", () => {
    expect(classifyGeminiError(400, { error: { message: "API key not valid. Please pass a valid API key." } }).kind).toBe("ai-key");
    expect(classifyGeminiError(403, {}).kind).toBe("ai-key");
  });
  test("video Gemini cannot open", () => {
    expect(classifyGeminiError(400, { error: { message: "Cannot fetch content from the provided URL." } }).kind).toBe("ai-video");
  });
  test("server errors", () => {
    expect(classifyGeminiError(503, {}).kind).toBe("server");
  });
});

test("without a key Gemini is not called and the video counts as having no captions", async () => {
  const fetchSpy = jest.spyOn(globalThis, "fetch");
  await expect(transcribeWithGemini("aaaaaaaaaaa", 100)).rejects.toMatchObject({ kind: "no-captions" });
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("AI tracks are labelled", () => {
  expect(trackLabel({ languageCode: "en", name: "en", automatic: true, source: "ai" })).toBe("İngilizce (yapay zekâ)");
});
