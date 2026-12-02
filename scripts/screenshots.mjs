// README screenshots: builds the web version, serves it locally and photographs
// each screen in headless Chrome emulating a phone (412 × 892 CSS px), using the
// sample data in services/demo.ts (`?demo=<page>`).
// Chrome is driven over the DevTools protocol, because a headless window cannot
// be narrower than about 500 px. Needs Node 22+ (built-in WebSocket).
// Usage: npm run screenshots [-- --no-build]   (set CHROME=<path> if Chrome is not found)
import { execSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const out = join(root, "docs", "screenshots");
const PAGES = ["home", "plain", "timed", "settings", "loading", "error", "empty"];
const VIEWPORT = { width: 412, height: 892, deviceScaleFactor: 1.5, mobile: true };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".ttf": "font/ttf", ".png": "image/png", ".ico": "image/x-icon" };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find(path => existsSync(path));
  if (!found) throw new Error("Chrome not found; set CHROME to its path.");
  return found;
}

if (!process.argv.includes("--no-build")) execSync("npx expo export --platform web --clear", { cwd: root, stdio: "inherit" });

// Static server for dist/ (every unknown path gets index.html).
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
  let file = normalize(join(dist, path));
  if (!file.startsWith(dist) || path === "/" || !existsSync(file)) file = join(dist, "index.html");
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  response.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

// Chrome with remote debugging; it writes its port to DevToolsActivePort.
const profile = mkdtempSync(join(tmpdir(), "kt-shots-"));
const chrome = spawn(findChrome(), ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
let port = null;
for (let i = 0; i < 100 && !port; i++) {
  await sleep(100);
  const file = join(profile, "DevToolsActivePort");
  if (existsSync(file)) port = readFileSync(file, "utf8").split("\n")[0];
}
if (!port) throw new Error("Chrome did not start.");

/** A tiny DevTools-protocol client for one page. */
async function connect() {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find(t => t.type === "page");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let nextId = 0; const pending = new Map(); const listeners = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
    else listeners.forEach(listener => listener(message));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, message => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const once = method => new Promise(resolve => { const listener = m => { if (m.method === method) { listeners.splice(listeners.indexOf(listener), 1); resolve(m.params); } }; listeners.push(listener); });
  return { send, once, close: () => socket.close() };
}

try {
  const cdp = await connect();
  await cdp.send("Page.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", VIEWPORT);
  for (const page of PAGES) {
    const loaded = cdp.once("Page.loadEventFired");
    await cdp.send("Page.navigate", { url: `${base}/?demo=${page}` });
    await loaded;
    // Fonts, images and entrance animations.
    await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
    await sleep(1500);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(out, `${page}.png`), Buffer.from(data, "base64"));
    console.log(`docs/screenshots/${page}.png`);
  }
  cdp.close();
} finally {
  chrome.kill();
  server.close();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
