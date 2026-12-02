import { parseYoutubeLink, parseYoutubeLinks } from "../utils/youtubeLink";

const ID = "dQw4w9WgXcQ";
const canonical = `https://www.youtube.com/watch?v=${ID}`;

describe("parseYoutubeLink", () => {
  test.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://www.youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&list=RDAMVM${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=AbCdEf123`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://youtube.com/shorts/${ID}?feature=share`,
    `https://www.youtube.com/live/${ID}?si=x`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `http://www.youtube.com/watch?v=${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    `youtube.com/watch?v=${ID}`,
    `youtu.be/${ID}`,
    `m.youtube.com/shorts/${ID}`,
    `  https://youtu.be/${ID}  `,
    `HTTPS://YOUTU.BE/${ID}`,
  ])("%s", input => {
    expect(parseYoutubeLink(input)).toEqual({ videoId: ID, canonicalUrl: canonical });
  });

  test("link inside shared text", () => {
    expect(parseYoutubeLink(`Şu videoya bak: https://youtu.be/${ID}`)?.videoId).toBe(ID);
    expect(parseYoutubeLink(`Ekmek tarifi\nhttps://www.youtube.com/watch?v=${ID}\nÇok güzel`)?.videoId).toBe(ID);
  });

  test("punctuation after the link is ignored", () => {
    expect(parseYoutubeLink(`Bak: https://youtu.be/${ID}.`)?.videoId).toBe(ID);
    expect(parseYoutubeLink(`(https://youtu.be/${ID})`)?.videoId).toBe(ID);
    expect(parseYoutubeLink(`https://youtu.be/${ID}, sonra konuşuruz`)?.videoId).toBe(ID);
  });

  test.each([
    "",
    "merhaba",
    "https://example.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQQ",
    "https://www.youtube.com/channel/UC1234567890",
    "https://www.youtube.com/",
    "https://youtu.be/",
    "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
    "dQw4w9WgXcQ",
  ])("rejects %p", input => {
    expect(parseYoutubeLink(input)).toBeNull();
  });
});

describe("parseYoutubeLinks", () => {
  test("finds every link in order, each video once", () => {
    const text = `İlki: https://youtu.be/aaaaaaaaaaa ikincisi youtube.com/shorts/bbbbbbbbbbb
ve yine ilki https://www.youtube.com/watch?v=aaaaaaaaaaa, son olarak https://m.youtube.com/watch?v=ccccccccccc`;
    expect(parseYoutubeLinks(text).map(l => l.videoId)).toEqual(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]);
  });

  test("skips invalid links between valid ones", () => {
    expect(parseYoutubeLinks("https://youtu.be/bad https://youtu.be/aaaaaaaaaaa").map(l => l.videoId)).toEqual(["aaaaaaaaaaa"]);
  });

  test("one link per line", () => {
    expect(parseYoutubeLinks("https://youtu.be/aaaaaaaaaaa\nhttps://youtu.be/bbbbbbbbbbb")).toHaveLength(2);
  });

  test("empty for text without links", () => {
    expect(parseYoutubeLinks("Bugün hava güzel.")).toEqual([]);
  });
});
