# Kolay Transkript

> **Not:** YouTube'un resmi olmayan Innertube API'sini kullanır; YouTube değiştirirse bozulabilir. Kişisel kullanım içindir, YouTube veya Google ile bağlantısı yoktur.
>
> *It uses YouTube's unofficial Innertube API and may break when YouTube changes it. For personal use; not affiliated with YouTube or Google.*

| Home | Transcript | Timed view | History & settings |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/home.png" width="200" alt="Home screen: large paste button, share hint and the list of recent videos"> | <img src="docs/screenshots/plain.png" width="200" alt="Transcript screen with language chips, plain-text view and the Copy All button"> | <img src="docs/screenshots/timed.png" width="200" alt="Timed view with 00:03-style timestamps before each line"> | <img src="docs/screenshots/settings.png" width="200" alt="History and settings: text size, hide notes switch, history with delete buttons"> |

| Loading | No captions | First start |
| :---: | :---: | :---: |
| <img src="docs/screenshots/loading.png" width="200" alt="Loading skeleton with Metin alınıyor"> | <img src="docs/screenshots/error.png" width="200" alt="Error screen: this video has no captions, with Try Again"> | <img src="docs/screenshots/empty.png" width="200" alt="Empty home screen with the page illustration"> |

The screenshots are rendered from the app's web build in headless Chrome at phone size (412 × 892), with made-up sample videos ([services/demo.ts](services/demo.ts)). To make them again: `npm run screenshots`.

## What it does

A small personal-use Android app. You give it a YouTube link; it fetches the video's **transcript** (the spoken text, from the video's captions) and shows it in large, comfortable type. One tap copies it all or shares it (WhatsApp, e-mail, notes…).

- **Three ways to give a link:** the big *Linki Yapıştır ve Başla* button (reads the clipboard), *Paylaş → Kolay Transkript* in the YouTube app, or typing it in.
- **Two views:** *Düz metin* (paragraphs, ready to paste anywhere) and *Zamanlı* (`[02:15] …` lines). *Tümünü Kopyala* copies whichever view is shown.
- **Languages:** when a video has several caption tracks, chips such as *Türkçe* and *İngilizce (otomatik)* switch between them.
- **History:** every transcript is saved on the phone and opens instantly, without internet, from *Son Videolar*.
- **Settings:** text size (A− / A+), hiding notes such as `[Müzik]`, deleting history.
- **Videos without captions:** with a free Gemini API key in `.env`, Gemini listens to the video and writes the transcript in the spoken language (it does not translate). Without a key, the app says the video has no captions.
- **No** translation, summaries, video playback, backend or accounts.

The interface is in Turkish and made for someone who is not comfortable with technology: few screens, large text and buttons (at least 56 pt), plain error messages, each with *Tekrar Dene*.

**Stack:** Expo SDK 57, React Native 0.86, React 19.2, TypeScript (strict). Android only. Installed as an APK built with EAS Build, not published on Google Play.

## How it works

```
link (paste / share / type)
  └─ utils/youtubeLink.ts      finds every YouTube link in the text → video IDs
      └─ services/library.ts   saved copy? → open it offline
          └─ services/transcript.ts  (the only file that talks to YouTube)
              1. POST youtubei/v1/player (Android client) → title, channel, length, caption tracks
              2. pick a track: human Turkish → human in the spoken language → any human → automatic
              3. GET <track baseUrl>&fmt=json3 → caption lines (time + text)
          └─ services/gemini.ts       no captions at all? Gemini transcribes the video from its link
                                      (10-minute sections; only with a key in .env)
          └─ services/cache.ts        saved in AsyncStorage (max 200 videos)
  └─ utils/cues.ts + utils/text.ts    clean text, paragraphs, [mm:ss] lines
```

- **Cleaning:** HTML entities are decoded (`&amp;`, `&#39;`…), line breaks and extra spaces removed. `[Müzik]`, `[Music]`, `[Alkış]`, `♪` and similar notes are hidden (switchable).
- **Paragraphs:**
  - Automatic captions usually have no punctuation. A new paragraph starts at a silence longer than 1.5 s, or after about 70–80 words.
  - Human captions (and the newer automatic captions that do have punctuation) are split at sentence ends, about every 45 words. An ellipsis (`...`) does not count as a sentence end, because captions use it for pauses.
- **Several links** pasted at once are fetched one after another. Each is saved to the history, and the first one opens.
- **No captions:** captions are always tried first. If a video has none, the app sends the YouTube link to Gemini ([services/gemini.ts](services/gemini.ts)):
  - videos longer than 12 minutes go in 10-minute sections, one request each;
  - the loading screen shows the progress (*Altyazı yok, yapay zekâ videoyu dinliyor… (2/8)*);
  - the result is labelled *İngilizce (yapay zekâ)* and carries a note that it was made by AI;
  - it is saved like any other transcript, so it opens again offline and without using quota.
  Without a key, or for private videos, the app says the video has no captions.

### Why these methods (checked December 2026)

| Question | Finding | Decision |
| --- | --- | --- |
| Official YouTube Data API `captions.download` | Only the video's owner may download captions (OAuth). | Not usable. |
| `youtube.com/api/timedtext?type=list` | Returns an empty body. | Not used. |
| Caption URLs on the watch web page | Return empty bodies without a proof-of-origin token. | Not used. |
| Innertube `youtubei/v1/player` with the **Android** client | Returns title, channel, length and caption tracks; the track URLs download normally with `fmt=json3`. | **Used**, isolated in [services/transcript.ts](services/transcript.ts). |
| oEmbed (`youtube.com/oembed`) | Public title and channel. | Fallback when the player gives no title. |
| Gemini video understanding with the YouTube URL ([docs](https://ai.google.dev/gemini-api/docs/video-understanding)) | Free tier; public videos only; about 8 hours of video per day; `video_metadata` offsets allow sections. | **Used** only for videos without captions, at low media resolution (only the sound matters). |

### End-to-end test with real videos (December 2026)

`npm run e2e` ([scripts/e2e.test.ts](scripts/e2e.test.ts)) runs the whole flow from Node against YouTube:

| Video | Tracks | Result |
| --- | --- | --- |
| TEDx talk in Turkish (12:38) | Turkish (automatic) only | Automatic track chosen. 334 caption lines became 1,611 words in 19 paragraphs and 103 timed lines, in about 0.5 s. (YouTube now adds punctuation to some automatic captions; this one had it.) |
| Cooking video in Turkish (11:13) | English, Turkish, Turkish (automatic) | Human Turkish track chosen. 1,255 words in 33 paragraphs and 146 timed lines, about 0.2 s. |
| "Me at the zoo" (0:19) | English, German | Human English track chosen (no Turkish track). |
| A song with no captions | none | *Bu videonun altyazısı yok* error. |
| A made-up ID | — | *Video bulunamadı* error. |
| English talk without captions (1:11:57) | none | Gemini: 8 sections in about 2.5 minutes, 9,016 words in 163 paragraphs; the last line is at 1:11:52. |

## Project structure

```
App.tsx                    screens and flow (simple state, no navigation library)
screens/                   HomeScreen, TranscriptScreen, SettingsScreen (history + settings)
components/                theme.ts (colours, type, spacing), buttons, rows, error view, skeleton
services/transcript.ts     everything that talks to YouTube
services/gemini.ts         everything that talks to Gemini (videos without captions)
services/library.ts        saved copy → YouTube captions → Gemini → save; language switching
services/cache.ts          history and saved transcripts (AsyncStorage)
services/settings.ts       text size, notes on/off, last view
services/updates.ts        over-the-air updates and the update notification
services/log.ts            short local error log (never leaves the phone)
services/demo.ts           sample data for the web screenshots only
utils/                     link parsing, text cleaning, paragraphs, timestamps, language names
hooks/useShareIntent.ts    receives "Paylaş → Kolay Transkript"
scripts/                   publish-update, e2e test, icon and screenshot generators
__tests__/                 unit tests
assets/                    icons, Literata font (SIL Open Font License, assets/fonts/OFL.txt)
```

## Setup (Windows, macOS or Linux)

1. Install **Node.js 22 LTS** (or newer) from [nodejs.org](https://nodejs.org/) and **Git**.
2. Get the code and install the dependencies:

   ```powershell
   git clone <your-repository-url>
   cd youtube-to-transcript
   npm install
   ```

### Gemini key (optional, for videos without captions)

1. Create a free key at [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey).
2. Copy the example file and paste the key into it:

   ```powershell
   copy .env.example .env
   ```

   ```
   EXPO_PUBLIC_GEMINI_API_KEY=your key
   ```

- `.env` is in `.gitignore`, so the key never reaches GitHub.
- `.easignore` lets EAS Build upload `.env`, and `npm run update` passes the key in, so the key is bundled into the APK and the updates.
- Anyone who has the APK could dig the key out of it. That is acceptable for a personal app with a free key; do not use a paid key here.
- Without a key everything else works; videos without captions just say so.

## Try it on the phone with Expo Go

1. Install **Expo Go** from Google Play (it must support SDK 57).
2. Connect the phone and the computer to the same Wi-Fi network.
3. Start the development server and scan the QR code with Expo Go:

   ```powershell
   npx expo start --clear
   ```

Pasting or typing a link, the transcript, copying, sharing and history all work in Expo Go. **Receiving a share from the YouTube app does not**: Expo Go has no share target, so that needs the APK. Update notifications also only work in the APK.

## Build the APK with EAS (free account)

1. Create a free account at [expo.dev](https://expo.dev) and sign in:

   ```powershell
   npx eas-cli@latest login
   ```

2. **Link the project to your own account** (first time only). The `projectId` in `app.json` belongs to the original author, so replace it:
   1. In `app.json`, delete `expo.extra.eas` and `expo.updates`.
   2. Change `expo.android.package` to something unique to you, for example `com.yourname.kolaytranskript`.
   3. Run:

      ```powershell
      npx eas-cli@latest init
      ```

      It creates the project on expo.dev and writes your new `projectId` into `app.json`. If it also adds an `owner` field, you can keep it.
   4. Add the update URL back with your ID:

      ```json
      "updates": { "url": "https://u.expo.dev/<your projectId>", "checkAutomatically": "NEVER" }
      ```

3. Start the build:

   ```powershell
   npx eas-cli@latest build --platform android --profile preview
   ```

   - On the first build, answer **Y** to *Generate a new Android Keystore?*. Expo keeps the signing key and reuses it, so later APKs install over the old one.
   - The free tier queues builds; a build usually takes 10–20 minutes.
   - **APK size:** `expo-build-properties` builds only for `arm64-v8a` (every Android phone sold since about 2017) and stores native libraries compressed (`useLegacyPackaging`). If a very old 32-bit phone says the app is incompatible, add `"armeabi-v7a"` to `buildArchs`.

4. When the build finishes, EAS prints a link. The build is also listed on expo.dev under *Projects → kolay-transkript → Builds*.

### Install the APK on the phone

1. Open the build link **on the phone** and tap **Install** / **Download**.
2. Open the downloaded `.apk`.
3. If Android warns about unknown apps, tap **Ayarlar**, turn on **Bu kaynaktan izin ver** for the browser (or the Files app), go back and tap **Yükle**.
4. If Play Protect asks, choose **Yine de yükle**. Google does not know the app because it is not on Google Play.
5. Open **Kolay Transkript** and allow notifications (used only for "new version ready").
6. To get a transcript:
   - in the YouTube app, tap **Paylaş → Kolay Transkript** under a video; the app opens and starts by itself; or
   - in YouTube tap **Paylaş → Kopyala**, then in the app tap **Linki Yapıştır ve Başla**.

To install a newer APK later, open its link and install it over the old one. History and settings are kept.

## Updating the app without a new APK (EAS Update)

Releases are numbered by `extra.release` in `app.json` (v1.0.0, v1.0.1, …). To send a change to the phones:

```powershell
npm run update -- "Kısa açıklama"
```

[scripts/publish-update.mjs](scripts/publish-update.mjs) does the following:
- stops if `.env` has no Gemini key, because the update would switch off transcripts for videos without captions on every phone (add `--no-ai` to publish without it on purpose);
- raises the release number (1.0.0 → 1.0.1);
- runs `eas update --platform android --channel preview --environment preview --clear-cache`, for Android only (the iOS step is not needed and can hang on Windows);
- if publishing fails, puts the old `app.json` back, so the next try uses the same number.

On the phones ([services/updates.ts](services/updates.ts)), all of this runs only in a release APK (`Updates.isEnabled && !__DEV__`):
- **App closed or in the background:** about once an hour (Android picks the exact time) a background task checks for a newer release. If there is one, it downloads it and shows one notification: **"Kolay Transkript v1.0.1 hazır — Güncellemek için dokunun."** Tapping it restarts the app on the new version.
- **App open:** a green **"Yeni sürüm hazır (v1.0.1)"** banner appears on the home screen; tapping it updates.
- A release downloaded in the background is also used automatically at the next start.
- *Geçmiş ve Ayarlar* shows the running release ("Sürüm v1.0.1").
- Every check has a timeout: 10 s to check, 90 s to download.

### When a new APK is needed

Only JavaScript changes travel as updates. New native packages, new permissions or plugin changes in `app.json` need a new APK:

1. Raise `version` in `app.json` (1.0.0 → 1.1.0).
2. Set `extra.release` to the same number.
3. Build again: `npx eas-cli@latest build --platform android --profile preview`.

`runtimeVersion` follows `version` (`"policy": "appVersion"`), so an update only reaches APKs with the same version. The *fingerprint* policy would do this automatically, but its hash differs between Windows and EAS's Linux builders, and the build stops with "Runtime version mismatch". Do not switch to it.

## Tests and checks

```powershell
npm run typecheck     # TypeScript, strict
npm test              # Jest unit tests (jest-expo)
npx expo-doctor       # Expo dependency and config checks
npm run e2e           # real YouTube (and, with a key, Gemini) requests from Node; not part of npm test
```

The unit tests cover:
- link parsing: every link form, links inside shared text, trailing punctuation, several links, invalid input;
- caption track choice and order;
- json3 → caption lines, including broken or empty bodies;
- paragraphs for automatic and human captions;
- timed `[mm:ss]` / `[h:mm:ss]` format;
- HTML entity decoding and the `[Müzik]` filter;
- the history cache: the 200-video limit, and removing old videos when storage is full;
- language labels, dates, text size steps, share payloads, error messages.

Other scripts:
- `npm run icons` redraws the app icons from SVG with headless Chrome ([scripts/make-icons.mjs](scripts/make-icons.mjs)).
- `npm run screenshots` rebuilds the web version and retakes the README screenshots ([scripts/screenshots.mjs](scripts/screenshots.mjs)).

## Maintenance notes

**Transkript çalışmayı bıraktı (transcripts stopped working).** Every video shows *Şu an metin alınamıyor*, or every video says it has no captions.
1. Run `npm run e2e` to see what fails.
2. Edit only [services/transcript.ts](services/transcript.ts).
3. **First**, set `CLIENT.clientVersion` to the current YouTube Android app version. You can find it on the app's Google Play page, or on APKMirror. `USER_AGENT` follows it automatically.
4. If that does not help, the response format has changed. Check the field names that `getVideoInfo`, `parseTracks` and `parseJson3` read:
   - `playabilityStatus.status`;
   - `videoDetails.title` / `author` / `lengthSeconds`;
   - `captions.playerCaptionsTracklistRenderer.captionTracks[]` (`baseUrl`, `languageCode`, `kind`, `name`, `vssId`);
   - the json3 `events[].segs[].utf8`.
5. Technical details of "format" errors are written to the app's local log ([services/log.ts](services/log.ts), AsyncStorage key `kolay-transkript/log/v1`).

Then send the fix to the phones with `npm run update -- "Transkript düzeltmesi"`. No new APK is needed.

**Videos without captions stopped working** (*yapay zekâ servisi şu an yanıt vermiyor* every time):
1. A Gemini model was probably retired or renamed. Update `MODELS` in [services/gemini.ts](services/gemini.ts).
2. To list the models your key can use:

   ```powershell
   curl "https://generativelanguage.googleapis.com/v1beta/models" -H "x-goog-api-key: YOUR_KEY"
   ```

3. Check with `npm run e2e -- -t Gemini`, then publish with `npm run update`.

*Altyazısız videolar için bugünkü ücretsiz hak doldu* means the free daily limit was reached. Each model has its own limit, and the app moves to the next model by itself. When all of them are used up, it works again the next day.

**Storage:** transcripts are kept in AsyncStorage, which Android limits to about 6 MB by default. That is roughly 100–300 videos, depending on their length. When a save fails because storage is full, the oldest videos are removed automatically and the save is tried again.

**Share target:** the share entry comes from the `expo-sharing` plugin in `app.json` (`singleShareMimeTypes: ["text/plain"]`). [hooks/useShareIntent.ts](hooks/useShareIntent.ts) loads `expo-sharing` lazily, reads the share at start and whenever the app comes back to the foreground, then clears it so it is handled only once.

## License

[MIT](LICENSE). The bundled Literata font is under the [SIL Open Font License](assets/fonts/OFL.txt).
