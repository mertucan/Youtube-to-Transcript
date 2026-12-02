const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

/** Decodes HTML entities such as &amp; &#39; &#x27; and &nbsp;. Unknown names are left as they are. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

/** One caption line as clean text: entities decoded, line breaks and repeated spaces collapsed. */
export function cleanCaptionText(text: string): string {
  return decodeEntities(text).replace(/\s+/g, " ").trim();
}

/**
 * Caption notes that are not speech: "[Müzik]", "[Music]", "[Alkış]", "[♪♪♪]",
 * music signs, and the common ones written in parentheses.
 */
const NOTES = /\[[^\]]*\]|♪+|\((?:music|müzik|applause|alkış|alkışlar|laughter|laughs|kahkaha|gülüşmeler|gülüşme)\)/gi;

export function stripNotes(text: string): string {
  return text.replace(NOTES, " ").replace(/\s+/g, " ").trim();
}

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
