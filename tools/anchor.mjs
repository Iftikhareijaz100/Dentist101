import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto("http://localhost:4174/", { waitUntil: "networkidle" }); await p.waitForTimeout(2000);
console.log("lenis class", await p.evaluate(()=>document.documentElement.className));
await p.click('a[href="#demo"] >> nth=0');
for (const t of [300,900,1800,3500]) { await p.waitForTimeout(t===300?300:t-[300,900,1800,3500][[300,900,1800,3500].indexOf(t)-1]); console.log(t, await p.evaluate(()=>[Math.round(scrollY), Math.round(document.getElementById("demo").getBoundingClientRect().top), location.hash])); }
await b.close();
