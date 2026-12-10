import { chromium } from "playwright";
const [,, sel, out, w="1440"] = process.argv;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: +w, height: 900 } });
await p.goto("http://localhost:4174/", { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}});
await p.evaluate((s)=>document.querySelector(s).scrollIntoView(),sel); await p.waitForTimeout(2200);
await p.screenshot({ path: out }); await b.close();
