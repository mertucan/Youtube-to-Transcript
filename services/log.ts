import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * A short local log of what went wrong (for example a YouTube format change).
 * It never leaves the phone; it is there for whoever maintains the app.
 */
const KEY = "kolay-transkript/log/v1";
const MAX_ENTRIES = 50;
let writing: Promise<void> = Promise.resolve();

export function logEvent(message: string): void {
  const line = `${new Date().toISOString().slice(0, 19).replace("T", " ")} ${message.replace(/\s+/g, " ").slice(0, 400)}`;
  if (__DEV__) console.warn(line);
  // Serialised so quick successive events do not overwrite each other.
  writing = writing.then(async () => {
    const entries = JSON.parse(await AsyncStorage.getItem(KEY) ?? "[]") as string[];
    await AsyncStorage.setItem(KEY, JSON.stringify([...entries, line].slice(-MAX_ENTRIES)));
  }).catch(() => undefined);
}

export async function getLog(): Promise<string[]> {
  await writing;
  return JSON.parse(await AsyncStorage.getItem(KEY) ?? "[]") as string[];
}

/** Records crashes before the default handler shows or reports them. */
export function installCrashLogging(): void {
  const utils = (globalThis as { ErrorUtils?: typeof ErrorUtils }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    logEvent(`${isFatal ? "Çökme" : "Hata"}: ${error instanceof Error ? error.message : String(error)}`);
    previous(error, isFatal);
  });
}
