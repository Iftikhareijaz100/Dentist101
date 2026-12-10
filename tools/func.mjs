import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>m.type()==="error"&&errs.push(m.text()));
await p.goto("http://localhost:4174/", { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
const ok=(n,c)=>console.log(c?"PASS":"FAIL",n);
// anchor
await p.click('a[href="#demo"] >> nth=0'); await p.waitForTimeout(2200);
ok("anchor scrolls to demo", await p.evaluate(()=>Math.abs(document.getElementById("demo").getBoundingClientRect().top)<120));
await p.waitForSelector("#inbox button"); 
ok("inbox has 6", (await p.$$("#inbox button")).length===6);
await p.click('#inbox button[data-i="3"]'); await p.waitForTimeout(1500);
ok("held case flagged", await p.evaluate(()=>!document.getElementById("heldBox").hidden && document.getElementById("draft").classList.contains("hold")));
ok("held has no medicine advice", !/take|dose|mg/i.test(await p.textContent("#draftText")));
await p.click("#approve"); ok("approve sends", await p.evaluate(()=>!!document.querySelector("#thread .m.out")) );
await p.click('#inbox button[data-i="0"]'); await p.waitForTimeout(1500); await p.click("#edit"); await p.keyboard.type(" EDITED"); await p.click("#edit"); await p.click("#approve");
ok("edit then approve", /EDITED/.test(await p.textContent("#thread .m.out")));
// faq
await p.evaluate(()=>document.getElementById("faq").scrollIntoView()); await p.click('.fchips .chip[data-f="price"]'); await p.waitForTimeout(700);
ok("faq filter shows 2", await p.evaluate(()=>[...document.querySelectorAll("#faqList details")].filter(d=>!d.hidden).length===2));
// form validation
await p.evaluate(()=>document.getElementById("contact").scrollIntoView()); await p.click("#leadForm button[type=submit]"); await p.waitForTimeout(300);
ok("form validates", /Check the highlighted|Tick/.test(await p.textContent("#formStatus")));
// reveal not stuck invisible
await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}}); await p.waitForTimeout(1500);
ok("no .rv stuck hidden", await p.evaluate(()=>[...document.querySelectorAll(".rv")].filter(e=>e.offsetParent).every(e=>+getComputedStyle(e).opacity>.99)));
console.log("errors:",errs);
await b.close();
