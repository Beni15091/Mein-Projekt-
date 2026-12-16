#!/usr/bin/env node
/* Exportiert jede Folie im fertig aufgebauten Zustand als PDF (Handout / Druck).
 *   node tools/export_pdf.js  ->  export/Folien_Abrechnung_mit_der_Direktion.pdf */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  global.window = {};
  eval(fs.readFileSync(path.join(ROOT, "assets/js/timing.js"), "utf8"));
  const S = window.TIMING.slides;
  // Endzustand jeder Folie; letzte Folie zusätzlich in der „Fehler“-Phase
  const times = S.map((s) => s.start + s.dur - 0.05);
  times.splice(S.length - 1, 0, S[S.length - 1].start + S[S.length - 1].cues[2] - 0.05);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto("file://" + path.join(ROOT, "index.html") + "?record");
  await page.evaluate(() => document.fonts.ready);
  const imgs = [];
  for (const t of times) {
    await page.evaluate((t) => window.renderAt(t), t);
    imgs.push((await page.screenshot({ type: "jpeg", quality: 92 })).toString("base64"));
  }
  const html = `<html><head><style>@page{size:1920px 1080px;margin:0}body{margin:0}img{display:block;width:1920px;height:1080px;page-break-after:always}</style></head><body>${imgs.map((b) => `<img src="data:image/jpeg;base64,${b}">`).join("")}</body></html>`;
  const p2 = await browser.newPage();
  await p2.setContent(html);
  const out = path.join(ROOT, "export/Folien_Abrechnung_mit_der_Direktion.pdf");
  await p2.pdf({ path: out, width: "1920px", height: "1080px", printBackground: true });
  await browser.close();
  console.log("PDF gespeichert:", out);
})();
