import {
  CaptionLine, endsParagraphSentence, formatClock, formatDuration, groupCaptionLines, isPunctuated,
  plainText, prepareLines, timedText, toParagraphs,
} from "../utils/cues";

/** Lines of `words` words each, spoken back to back with `gapMs` of silence after each. */
function speech(count: number, { words = 8, gapMs = 200, durationMs = 2500, text }: { words?: number; gapMs?: number; durationMs?: number; text?: (i: number) => string } = {}): CaptionLine[] {
  let t = 0;
  return Array.from({ length: count }, (_, i) => {
    const line = { startMs: t, durationMs, text: text ? text(i) : Array.from({ length: words }, (_, w) => `kelime${i}_${w}`).join(" ") };
    t += durationMs + gapMs;
    return line;
  });
}
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("prepareLines", () => {
  const raw: CaptionLine[] = [
    { startMs: 3000, durationMs: 1000, text: "ikinci&#39;si\nburada" },
    { startMs: 0, durationMs: 1000, text: "[Müzik]" },
    { startMs: 1000, durationMs: 1000, text: "  merhaba   arkadaşlar " },
    { startMs: 2000, durationMs: 1000, text: "\n" },
  ];
  test("cleans, sorts, drops empty lines and notes", () => {
    expect(prepareLines(raw, true).map(l => l.text)).toEqual(["merhaba arkadaşlar", "ikinci'si burada"]);
  });
  test("keeps notes when asked", () => {
    expect(prepareLines(raw, false).map(l => l.text)).toEqual(["[Müzik]", "merhaba arkadaşlar", "ikinci'si burada"]);
  });
});

describe("toParagraphs, automatic captions without punctuation", () => {
  test("a new paragraph at a pause longer than 1.5 s", () => {
    const lines = [...speech(3), ...speech(3).map(l => ({ ...l, startMs: l.startMs + 20_000 }))];
    const paragraphs = toParagraphs(lines, true);
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[1]?.startMs).toBe(20_000);
  });
  test("short pauses do not break", () => {
    expect(toParagraphs(speech(6, { gapMs: 1400 }), true)).toHaveLength(1);
  });
  test("a pause does not leave a one-line paragraph", () => {
    expect(toParagraphs(speech(3, { words: 3, gapMs: 3000 }), true)).toHaveLength(1);
  });
  test("long talk without pauses is cut every 70–80 words", () => {
    const paragraphs = toParagraphs(speech(40), true); // 320 words in 8-word lines: 72 + 72 + 72 + 72 + 32
    expect(paragraphs.length).toBe(5);
    for (const p of paragraphs.slice(0, -1)) {
      expect(wordCount(p.text)).toBeGreaterThanOrEqual(70);
      expect(wordCount(p.text)).toBeLessThanOrEqual(80);
    }
  });
  test("the text starts with a capital letter (Turkish i → İ); later paragraphs are left as they are", () => {
    const lines = speech(2, { text: i => (i === 0 ? "işte bugün ekmek yapıyoruz" : "önce unu alıyoruz") });
    lines[1] = { ...lines[1]!, startMs: 60_000 };
    const many = [...lines.slice(0, 1), ...speech(2, { text: () => "ve sonra karıştırıyoruz güzelce" }), lines[1]!];
    expect(toParagraphs(many, true).map(p => p.text[0])).toEqual(["İ", "ö"]);
  });
  test("start time is the first line's", () => {
    expect(toParagraphs(speech(2).map(l => ({ ...l, startMs: l.startMs + 5000 })), true)[0]?.startMs).toBe(5000);
  });
  test("empty input", () => {
    expect(toParagraphs([], true)).toEqual([]);
  });
});

describe("toParagraphs, punctuated text", () => {
  const sentence = (i: number) => `Bu ${i}. cümledir ve tam olarak on kelimeden oluşuyor burada.`;
  test("breaks only at sentence ends, after about 45 words", () => {
    const paragraphs = toParagraphs(speech(10, { text: sentence }), false); // 10 × 10 words
    expect(paragraphs.length).toBe(2);
    expect(paragraphs.every(p => p.text.endsWith("burada."))).toBe(true);
  });
  test("does not break in the middle of a sentence", () => {
    const lines = speech(12, { text: i => (i % 3 === 2 ? "ve böylece bitti." : "bir iki üç dört beş altı yedi sekiz dokuz on") });
    for (const p of toParagraphs(lines, false)) expect(p.text.endsWith(".")).toBe(true);
  });
  test("an ellipsis is not a paragraph end", () => {
    const lines = speech(8, { text: i => (i === 5 ? "bunun için önce..." : `cümle ${i} burada bitiyor ve devam ediyor biraz daha.`) });
    const paragraphs = toParagraphs(lines, false, { sentenceWords: 40 });
    expect(paragraphs.some(p => p.text.endsWith("önce..."))).toBe(false);
  });
  test("a long pause after a sentence starts a new paragraph", () => {
    const lines = speech(4, { text: () => "Kısa ama tamamlanmış bir cümle burada var ve bitiyor." , gapMs: 3000 });
    expect(toParagraphs(lines, false)).toHaveLength(2);
  });
  test("punctuated automatic captions are paragraphed by sentence and not re-capitalised", () => {
    const lines = speech(10, { text: i => `bu ${i}. satır ve on kelimelik bir cümle oluyor sonunda.` });
    const paragraphs = toParagraphs(lines, true);
    expect(paragraphs.every(p => p.text.endsWith("."))).toBe(true);
    expect(paragraphs[0]?.text.startsWith("bu")).toBe(true);
  });
  test("very long text without sentence ends still breaks", () => {
    const lines = speech(30, { text: i => (i === 0 ? "Başlık." : "bir iki üç dört beş altı yedi sekiz dokuz on") });
    expect(toParagraphs(lines, false).length).toBeGreaterThan(1);
  });
});

test("endsParagraphSentence", () => {
  expect(endsParagraphSentence("Bitti.")).toBe(true);
  expect(endsParagraphSentence("Neden?")).toBe(true);
  expect(endsParagraphSentence("Harika!\"")).toBe(true);
  expect(endsParagraphSentence("(öyle dedi.)")).toBe(true);
  expect(endsParagraphSentence("bunun için...")).toBe(false);
  expect(endsParagraphSentence("bekle…")).toBe(false);
  expect(endsParagraphSentence("devam ediyor")).toBe(false);
});

test("isPunctuated", () => {
  expect(isPunctuated(speech(10))).toBe(false);
  expect(isPunctuated(speech(10, { text: i => (i % 3 ? "kelime kelime" : "bitti.") }))).toBe(true);
  expect(isPunctuated([])).toBe(false);
});

describe("groupCaptionLines", () => {
  test("joins short lines into sentences", () => {
    const lines: CaptionLine[] = [
      { startMs: 0, durationMs: 1500, text: "Merhaba arkadaşlar, bugün" },
      { startMs: 1500, durationMs: 1500, text: "sizlerle ekmek yapacağız." },
      { startMs: 3000, durationMs: 1500, text: "Önce unu alıyoruz." },
    ];
    const cues = groupCaptionLines(lines);
    expect(cues[0]).toEqual({ startMs: 0, endMs: 3000, text: "Merhaba arkadaşlar, bugün sizlerle ekmek yapacağız." });
    expect(cues[1]?.text).toBe("Önce unu alıyoruz.");
  });
  test("splits at pauses and at the length limit", () => {
    expect(groupCaptionLines(speech(3, { words: 2, gapMs: 2000 }))).toHaveLength(3);
    const cues = groupCaptionLines(speech(20, { words: 4, gapMs: 0, durationMs: 300 }));
    expect(cues.every(c => c.text.length <= 160)).toBe(true);
  });
});

describe("formatting", () => {
  test("formatClock", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(135_000)).toBe("02:15");
    expect(formatClock(59_999)).toBe("00:59");
    expect(formatClock(3_725_000)).toBe("1:02:05");
    expect(formatClock(135_000, true)).toBe("0:02:15");
  });
  test("timedText", () => {
    const cues = [{ startMs: 5000, endMs: 8000, text: "Merhaba." }, { startMs: 135_000, endMs: 140_000, text: "Önce un." }];
    expect(timedText(cues, 600)).toBe("[00:05] Merhaba.\n[02:15] Önce un.");
    expect(timedText(cues, 4000)).toBe("[0:00:05] Merhaba.\n[0:02:15] Önce un.");
  });
  test("plainText separates paragraphs with an empty line", () => {
    expect(plainText([{ startMs: 0, endMs: 1, text: "Bir." }, { startMs: 2, endMs: 3, text: "İki." }])).toBe("Bir.\n\nİki.");
  });
  test("formatDuration", () => {
    expect(formatDuration(213)).toBe("3:33");
    expect(formatDuration(754)).toBe("12:34");
    expect(formatDuration(3723)).toBe("1:02:03");
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(0)).toBeNull();
  });
});
