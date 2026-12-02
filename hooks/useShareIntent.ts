import { useEffect, useRef } from "react";
import { AppState } from "react-native";

type SharingModule = typeof import("expo-sharing");
type Payload = { value?: string; shareType?: string; mimeType?: string };

/** The shared text (YouTube shares "title + link" or just the link), or null. Exported for tests. */
export function sharedText(payloads: Payload[]): string | null {
  const texts = payloads
    .filter(p => p.value && (p.shareType === "text" || p.shareType === "url" || p.mimeType?.startsWith("text/") || !p.mimeType))
    .map(p => p.value as string);
  return texts.length ? texts.join("\n") : null;
}

/**
 * Receives "Paylaş → Kolay Transkript" from the YouTube app through Expo
 * Sharing. Only works in the APK: Expo Go has no share target.
 * Shares are read at start and whenever the app comes back to the
 * foreground, then cleared so each one is handled only once.
 */
export function useShareIntent(onShare: (text: string) => void): void {
  const handler = useRef(onShare);
  handler.current = onShare;
  useEffect(() => {
    let sharing: SharingModule | null = null; let alive = true;
    const check = () => {
      try {
        const text = sharedText(sharing?.getSharedPayloads() ?? []);
        if (text) { sharing?.clearSharedPayloads(); handler.current(text); }
      } catch { /* Sharing is optional; pasting keeps working. */ }
    };
    // Loaded lazily so a missing native module cannot crash the app at start.
    import("expo-sharing").then(module => { if (alive) { sharing = module; check(); } }).catch(() => undefined);
    const subscription = AppState.addEventListener("change", state => { if (state === "active") check(); });
    return () => { alive = false; subscription.remove(); };
  }, []);
}
