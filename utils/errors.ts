/**
 * What went wrong, in words the user understands. `kind` picks the icon and
 * the hint on the error screen; `detail` is technical and only goes to the
 * local log.
 */
export type ErrorKind =
  | "network" | "invalid-link" | "not-found" | "restricted" | "no-captions" | "format"
  // Gemini, for videos without captions:
  | "ai-quota" | "ai-busy" | "ai-key" | "ai-video" | "no-speech";

export const ERROR_MESSAGES: Record<ErrorKind, string> = {
  network: "İnternet bağlantısı yok.",
  "invalid-link": "Bu bir YouTube linki değil gibi görünüyor.",
  "not-found": "Bu video bulunamadı. Silinmiş ya da link yanlış olabilir.",
  restricted: "Bu video gizli, yaş sınırlı ya da giriş gerektiriyor. Metni alınamıyor.",
  "no-captions": "Bu videonun altyazısı yok, bu yüzden metni alınamıyor.",
  format: "Şu an metin alınamıyor, lütfen sonra tekrar dene.",
  "ai-quota": "Altyazısız videolar için bugünkü ücretsiz hak doldu.",
  "ai-busy": "Bu videonun altyazısı yok ve yapay zekâ servisi şu an yanıt vermiyor.",
  "ai-key": "Bu videonun altyazısı yok ve yapay zekâ anahtarı geçersiz.",
  "ai-video": "Bu videonun altyazısı yok ve yapay zekâ videoyu açamadı.",
  "no-speech": "Bu videoda yazıya dökülecek bir konuşma bulunamadı.",
};

export class UserFacingError extends Error {
  constructor(public readonly kind: ErrorKind, public readonly detail?: string) {
    super(ERROR_MESSAGES[kind]);
    this.name = "UserFacingError";
  }
}

/** Anything unexpected is shown as the "try again later" message. */
export const toUserFacing = (error: unknown): UserFacingError =>
  error instanceof UserFacingError ? error : new UserFacingError("format", error instanceof Error ? error.message : String(error));
