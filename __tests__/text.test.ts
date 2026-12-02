import { cleanCaptionText, decodeEntities, stripNotes } from "../utils/text";

describe("decodeEntities", () => {
  test("named entities", () => {
    expect(decodeEntities("Tom &amp; Jerry &lt;3 &quot;merhaba&quot; it&apos;s")).toBe("Tom & Jerry <3 \"merhaba\" it's");
  });
  test("numeric entities", () => {
    expect(decodeEntities("it&#39;s &#x27;ok&#x27; &#8217; &#287;")).toBe("it's 'ok' ’ ğ");
  });
  test("non-breaking space becomes a space", () => {
    expect(decodeEntities("a&nbsp;b")).toBe("a b");
  });
  test("unknown and invalid entities are kept", () => {
    expect(decodeEntities("&bogus; &#0; & alone")).toBe("&bogus; &#0; & alone");
  });
  test("double-encoded text is decoded once", () => {
    expect(decodeEntities("&amp;amp;")).toBe("&amp;");
  });
});

describe("cleanCaptionText", () => {
  test("joins line breaks and collapses spaces", () => {
    expect(cleanCaptionText("  bugün\nsizlerle   ekmek\r\n yapacağız ")).toBe("bugün sizlerle ekmek yapacağız");
  });
  test("decodes entities too", () => {
    expect(cleanCaptionText("Ali&#39;nin\nevi")).toBe("Ali'nin evi");
  });
});

describe("stripNotes", () => {
  test.each([
    ["[Müzik]", ""],
    ["[Music]", ""],
    ["[Alkış] teşekkürler", "teşekkürler"],
    ["[♪♪♪]", ""],
    ["♪ la la ♪", "la la"],
    ["evet [Gülüşmeler] tabii", "evet tabii"],
    ["(Applause) thank you", "thank you"],
    ["(müzik)", ""],
  ])("%p → %p", (input, expected) => {
    expect(stripNotes(input)).toBe(expected);
  });
  test("keeps normal parentheses", () => {
    expect(stripNotes("yaklaşık 200 gram (bir su bardağı) un")).toBe("yaklaşık 200 gram (bir su bardağı) un");
  });
});
