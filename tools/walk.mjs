// Scrolls like a visitor and captures each screen, then stitches pages for review.
import { chromium } from "playwright";
import sharp from "sharp";
const [w, h] = [+process.argv[2] || 1440, +process.argv[3] || 900];
const url = process.argv[4] || "http://localhost:4174/";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: w, height: h } });
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto(url, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
const H = await p.evaluate(() => document.documentElement.scrollHeight);
const files = [];
for (let y = 0, i = 0; y < H; y += h, i++) {
  await p.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), y);
  await p.waitForTimeout(1100);
  const f = `shots/w${w}-${String(i).padStart(2, "0")}.png`;
  await p.screenshot({ path: f }); files.push(f);
}
console.log(w, "screens", files.length, "height", H, "errors", errs);
await b.close();
