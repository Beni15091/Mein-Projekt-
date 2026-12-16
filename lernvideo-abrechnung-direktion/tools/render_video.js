#!/usr/bin/env node
/* Rendert die Präsentation bildgenau zu einem MP4-Video.
 *   node tools/render_video.js [--fps 30] [--workers 4] [--out export/video.mp4]
 * Voraussetzungen: Playwright (Chromium) und ffmpeg.
 * Jeder Worker öffnet index.html?record, setzt die Zeit per renderAt(t),
 * macht einen Screenshot und schickt ihn per Pipe an ffmpeg. Danach werden
 * die Teilstücke verbunden und die Tonspur audio/soundtrack.m4a angelegt. */
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const FPS = +arg("fps", 30), WORKERS = +arg("workers", 4);
const OUT = path.resolve(ROOT, arg("out", "export/Abrechnung_mit_der_Direktion.mp4"));
const TMP = path.join(ROOT, "build", "parts");

async function renderPart(browser, idx, from, to) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (e) => console.error("Seitenfehler:", e.message));
  await page.goto("file://" + path.join(ROOT, "index.html") + "?record");
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(TMP, `part${idx}.mp4`);
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), file], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = from; f < to; f++) {
    await page.evaluate((t) => window.renderAt(t), f / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (idx === 0 && (f - from) % FPS === 0) process.stdout.write(`\r  Worker 0: ${Math.round(((f - from) / (to - from)) * 100)} %   `);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  await page.close();
  return file;
}

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  global.window = {};
  eval(fs.readFileSync(path.join(ROOT, "assets/js/timing.js"), "utf8"));
  const total = window.TIMING.total;
  const frames = Math.ceil(total * FPS);
  console.log(`Rendere ${frames} Bilder (${total.toFixed(1)} s, ${FPS} fps) mit ${WORKERS} Workern …`);
  const browser = await chromium.launch();
  const per = Math.ceil(frames / WORKERS);
  const t0 = Date.now();
  const parts = await Promise.all([...Array(WORKERS).keys()].map((i) => renderPart(browser, i, i * per, Math.min(frames, (i + 1) * per))));
  await browser.close();
  console.log(`\n  fertig in ${((Date.now() - t0) / 1000).toFixed(0)} s – füge zusammen …`);
  const list = path.join(TMP, "list.txt");
  fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join("\n"));
  const audio = path.join(ROOT, "audio/soundtrack.m4a");
  const args = ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list];
  if (fs.existsSync(audio)) args.push("-i", audio, "-map", "0:v", "-map", "1:a", "-c:a", "copy");
  args.push("-c:v", "copy", "-movflags", "+faststart", "-shortest", OUT);
  execFileSync("ffmpeg", args, { stdio: "inherit" });
  console.log("Video gespeichert:", OUT);
})();
