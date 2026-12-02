import { sharedText } from "../hooks/useShareIntent";
import { stepFontSize } from "../services/settings";
import { formatSavedDate } from "../utils/dates";
import { ERROR_MESSAGES, UserFacingError, toUserFacing } from "../utils/errors";
import { trackLabel } from "../utils/languages";

jest.mock("expo-sharing", () => ({}));

test("trackLabel", () => {
  expect(trackLabel({ languageCode: "tr", name: "Turkish", automatic: false })).toBe("Türkçe");
  expect(trackLabel({ languageCode: "en", name: "English (auto-generated)", automatic: true })).toBe("İngilizce (otomatik)");
  expect(trackLabel({ languageCode: "pt-BR", name: "Portuguese (Brazil)", automatic: false })).toBe("Portekizce (Brezilya)");
  expect(trackLabel({ languageCode: "es-419", name: "Spanish (Latin America)", automatic: false })).toBe("İspanyolca (Latin Amerika)");
  expect(trackLabel({ languageCode: "xx", name: "Klingon (auto-generated)", automatic: true })).toBe("Klingon (otomatik)");
});

test("formatSavedDate", () => {
  const now = new Date(2026, 11, 2, 16, 30).getTime();
  expect(formatSavedDate(new Date(2026, 11, 2, 9, 5).getTime(), now)).toBe("Bugün 09:05");
  expect(formatSavedDate(new Date(2026, 11, 1, 23, 0).getTime(), now)).toBe("Dün");
  expect(formatSavedDate(new Date(2026, 7, 28).getTime(), now)).toBe("28 Ağu");
  expect(formatSavedDate(new Date(2025, 10, 3).getTime(), now)).toBe("3 Kas 2025");
});

test("stepFontSize", () => {
  expect(stepFontSize(21, 1)).toBe(22);
  expect(stepFontSize(21, -1)).toBe(20);
  expect(stepFontSize(18, -1)).toBe(18);
  expect(stepFontSize(32, 1)).toBe(32);
  expect(stepFontSize(23, 1)).toBe(26); // between steps: snaps to the next one up
});

test("sharedText takes the text the YouTube app shares", () => {
  expect(sharedText([{ value: "https://youtu.be/aaaaaaaaaaa", shareType: "text", mimeType: "text/plain" }])).toBe("https://youtu.be/aaaaaaaaaaa");
  expect(sharedText([{ value: "Başlık", shareType: "text" }, { value: "https://youtu.be/aaaaaaaaaaa", shareType: "url" }])).toBe("Başlık\nhttps://youtu.be/aaaaaaaaaaa");
  expect(sharedText([{ value: "file:///x.jpg", shareType: "image", mimeType: "image/jpeg" }])).toBeNull();
  expect(sharedText([])).toBeNull();
});

test("UserFacingError carries a Turkish message per kind", () => {
  expect(new UserFacingError("network").message).toBe("İnternet bağlantısı yok.");
  expect(new UserFacingError("no-captions").message).toBe("Bu videonun altyazısı yok, bu yüzden metni alınamıyor.");
  expect(ERROR_MESSAGES.format).toBe("Şu an metin alınamıyor, lütfen sonra tekrar dene.");
  const wrapped = toUserFacing(new TypeError("boom"));
  expect(wrapped.kind).toBe("format");
  expect(wrapped.detail).toBe("boom");
});
