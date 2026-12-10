import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
mkdirSync("static", { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto("file://" + process.cwd() + "/src/og.html");
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "static/og.png" });
const svg = readFileSync("dist/favicon.svg", "utf8");
for (const [n, s, pad] of [["apple-touch-icon.png", 180, 0], ["favicon-32.png", 32, 0], ["icon-192.png", 192, 0], ["icon-512.png", 512, 0]]) {
  const q = await b.newPage({ viewport: { width: s, height: s } });
  await q.setContent(`<style>*{margin:0}body{background:#10302B}</style>${svg.replace("<svg ", `<svg width="${s}" height="${s}" `)}`);
  await q.screenshot({ path: "static/" + n, omitBackground: false });
}
await b.close();
console.log("images ok");
