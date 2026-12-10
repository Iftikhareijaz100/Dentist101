import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
for (const [w,h] of [[1440,900],[390,844],[820,1100]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto("http://localhost:4174/", { waitUntil: "networkidle" });
  await p.waitForTimeout(1800); await p.screenshot({ path: `shots/hero-a-${w}.png` });
  await p.waitForTimeout(4000); await p.screenshot({ path: `shots/hero-b-${w}.png` });
  console.log(w, "overflow", await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
  await p.close();
}
await b.close();
