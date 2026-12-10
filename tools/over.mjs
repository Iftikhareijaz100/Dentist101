import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto("http://localhost:4174/", { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
console.log(await p.evaluate(()=>{const res=[];for(const e of document.body.children){const d=e.style.display;e.style.display="none";res.push((e.id||e.tagName+"."+e.className)+" -> "+document.documentElement.scrollWidth);e.style.display=d}return res}));
console.log(await p.evaluate(()=>{const res=[];for(const e of document.querySelectorAll("main>section")){const d=e.style.display;e.style.display="none";res.push((e.id||e.className)+" -> "+document.documentElement.scrollWidth);e.style.display=d}return res}));
await b.close();
