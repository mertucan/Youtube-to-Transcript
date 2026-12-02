// Draws the app icons from SVG and renders them to PNG with headless Chrome.
// Usage: npm run icons   (set CHROME=<path to chrome or edge> if it is not found)
//
// Motif: a page of text with a play triangle, on the ink-violet accent.
// The adaptive-icon foreground keeps the drawing inside the central 66 %
// safe zone (a 676 px circle on the 1024 px canvas), so no launcher mask cuts it.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ACCENT = "#5B3BD6";
const DEEP = "#3E2496";
const assets = fileURLToPath(new URL("../assets/", import.meta.url));

export function findChrome() {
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

/**
 * The glyph, drawn in a 1000 × 1000 box centred on (500, 500).
 * `scale` shrinks it around the centre.
 */
function glyph({ scale, page, ink, lines, cutout = false }) {
  const t = `translate(500 500) scale(${scale}) translate(-500 -500)`;
  // Page 520 × 640 with a folded corner, slightly tilted.
  const pagePath = "M250 190 h390 l130 130 v490 a40 40 0 0 1 -40 40 H250 a40 40 0 0 1 -40 -40 V230 a40 40 0 0 1 40 -40 Z";
  const fold = "M640 190 v90 a40 40 0 0 0 40 40 h90 Z";
  const play = "M300 330 L300 490 L440 410 Z";
  const bars = [[300, 560, 400], [300, 630, 340], [300, 700, 380]]
    .map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="34" rx="17"/>`).join("");
  if (cutout) {
    // Monochrome: the page is solid and the triangle and lines are holes in it.
    return `<defs><mask id="m"><rect width="1000" height="1000" fill="#fff"/><g fill="#000"><path d="${play}" stroke="#000" stroke-width="24" stroke-linejoin="round"/>${bars}<path d="${fold}"/></g></mask></defs>
      <g transform="${t}"><g transform="rotate(-6 500 500)"><path d="${pagePath}" fill="${page}" mask="url(#m)"/></g></g>`;
  }
  return `<g transform="${t}"><g transform="rotate(-6 500 500)">
    <path d="${pagePath}" fill="${page}"/>
    <path d="${fold}" fill="${lines}" opacity="0.55"/>
    <path d="${play}" fill="${ink}" stroke="${ink}" stroke-width="24" stroke-linejoin="round"/>
    <g fill="${lines}">${bars}</g>
  </g></g>`;
}

const svg = (size, body, background = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1000 1000">${background}${body}</svg>`;
const shadow = `<defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#1B0F55" flood-opacity="0.35"/></filter></defs>`;
const colored = scale => `${shadow}<g filter="url(#s)">${glyph({ scale, page: "#FFFFFF", ink: ACCENT, lines: "#C9BEF5" })}</g>`;
const gradientBg = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6A4BE3"/><stop offset="1" stop-color="${DEEP}"/></linearGradient></defs><rect width="1000" height="1000" fill="url(#g)"/>`;

const icons = [
  // Legacy/full icon: full-bleed background (launchers round the corners themselves).
  { file: "icon.png", size: 1024, content: svg(1024, colored(0.74), gradientBg) },
  // Adaptive foreground on transparent; the background colour is set in app.json.
  // At 0.7 the farthest page corner is ~319 px from the centre, inside the 338 px safe-zone radius.
  { file: "adaptive-icon.png", size: 1024, content: svg(1024, colored(0.7)) },
  { file: "adaptive-icon-mono.png", size: 1024, content: svg(1024, glyph({ scale: 0.7, page: "#000000", cutout: true })) },
  // Android status-bar icon: white silhouette on transparent.
  { file: "notification-icon.png", size: 96, content: svg(96, glyph({ scale: 0.9, page: "#FFFFFF", cutout: true })) },
  { file: "favicon.png", size: 48, content: svg(48, `<rect width="1000" height="1000" rx="220" fill="${ACCENT}"/>${glyph({ scale: 0.8, page: "#FFFFFF", ink: ACCENT, lines: "#C9BEF5" })}`) },
];

const chrome = findChrome();
const work = mkdtempSync(join(tmpdir(), "kt-icons-"));
try {
  for (const icon of icons) {
    const html = join(work, `${icon.file}.html`);
    writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent">${icon.content}</body></html>`);
    execFileSync(chrome, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
      "--default-background-color=00000000", `--window-size=${icon.size},${icon.size}`,
      `--screenshot=${join(assets, icon.file)}`, `file:///${html.replace(/\\/g, "/")}`,
    ], { stdio: "ignore" });
    console.log(`assets/${icon.file} (${icon.size}px)`);
  }
} finally { rmSync(work, { recursive: true, force: true }); }
