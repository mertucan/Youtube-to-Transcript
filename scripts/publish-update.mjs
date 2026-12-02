// Publishes an over-the-air update: raises the release label in app.json
// (1.0.0 -> 1.0.1), then runs `eas update` on the "preview" channel, Android only
// (the iOS step is not needed and can hang on Windows).
// Usage: npm run update -- "What changed"
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const message = process.argv.slice(2).filter(a => a !== "--no-ai").join(" ").trim() || "Güncelleme";

// `eas update --environment` sets EXPO_NO_DOTENV, so .env would be ignored and the
// update would ship without the Gemini key. Its values are read here and passed in
// directly, and --clear-cache stops Metro from reusing a bundle built without them.
const envPath = new URL("../.env", import.meta.url);
const dotenv = existsSync(envPath) ? Object.fromEntries(readFileSync(envPath, "utf8").split(/\r?\n/)
  .map(line => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^["']|["']$/g, "")])) : {};
const key = dotenv.EXPO_PUBLIC_GEMINI_API_KEY ?? "";
if ((!key || key.startsWith("PASTE_")) && !process.argv.includes("--no-ai")) {
  // Publishing without it would switch off transcripts for videos without captions on every phone.
  console.error("EXPO_PUBLIC_GEMINI_API_KEY is missing from .env; nothing was published.");
  console.error("Copy .env.example to .env and paste the key, or add --no-ai to publish without it on purpose.");
  process.exit(1);
}

const path = new URL("../app.json", import.meta.url);
const original = readFileSync(path, "utf8");
const config = JSON.parse(original);
const [major, minor, patch] = String(config.expo.extra.release).split(".").map(Number);
const release = `${major}.${minor}.${(patch || 0) + 1}`;
config.expo.extra.release = release;
writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
console.log(`Publishing v${release} (runtime ${config.expo.version}): ${message}`);
console.log("Bundling for Android takes a few minutes; long pauses are normal.");
try {
  execSync(`npx --yes eas-cli@latest update --platform android --channel preview --environment preview --clear-cache --non-interactive --message ${JSON.stringify(`v${release}: ${message}`)}`,
    { stdio: "inherit", env: { ...process.env, ...dotenv } });
  console.log(`\nv${release} published. Phones get a "Kolay Transkript v${release} hazır" notification within about an hour, or see it at the next start.`);
} catch {
  writeFileSync(path, original); // keep the old label so the next try uses the same number
  console.error("\nPublishing failed; app.json was left unchanged.");
  process.exit(1);
}
