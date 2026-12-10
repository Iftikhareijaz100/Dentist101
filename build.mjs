// Build: static site -> dist/. Inlines CSS, hashes fonts and JS for long caching.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { transform, build } from "esbuild";

const SITE = (process.env.SITE_URL || "https://chairside.pk").replace(/\/$/, "");
const STAGING = !process.env.SITE_URL; // no final domain yet: keep search engines out
const SB_URL = "https://mpdjyqqvfbhwldsolutl.supabase.co";
const SB_KEY = "sb_publishable_ca6HugV_4k2rgntme5fxXQ_J27iOXQd"; // publishable key: safe in the browser, RLS + RPC-only access
const src = (p) => readFileSync(new URL(`./src/${p}`, import.meta.url), "utf8");
const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 10);
const PREVIEW = process.env.PREVIEW === "1";
const out = PREVIEW ? "dist-preview" : "dist";
const P = PREVIEW ? "" : "/"; // asset path prefix

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/fonts`, { recursive: true });
mkdirSync(`${out}/assets`, { recursive: true });

// fonts
const fontMap = {};
for (const f of readdirSync("src/fonts")) {
  const buf = readFileSync(`src/fonts/${f}`);
  const name = f.replace(".woff2", `.${hash(buf)}.woff2`);
  writeFileSync(`${out}/fonts/${name}`, buf);
  fontMap[f.replace(".woff2", "")] = `${P}fonts/${name}`;
}

// css
let css = src("styles.css");
for (const [k, v] of Object.entries(fontMap)) css = css.replaceAll(`/fonts/${k}.woff2`, v);
css = (await transform(css, { loader: "css", minify: true, target: ["chrome100", "safari15", "firefox100"] })).code.trim();

// js: GSAP + ScrollTrigger + Lenis are bundled with our code into one hashed file served from the site itself
const defs = { __SB_URL__: JSON.stringify(SB_URL), __SB_KEY__: JSON.stringify(SB_KEY), __PREVIEW__: String(PREVIEW) };
let jsName, jsInline = "";
if (PREVIEW) {
  // preview: everything in one inline script so the page can be hosted as a single artifact
  const one = await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "iife", target: ["es2020"], write: false, legalComments: "none", define: defs });
  jsInline = one.outputFiles[0].text;
} else {
  // live site: small entry file plus separate hashed files for GSAP, ScrollTrigger and Lenis
  const split = await build({ entryPoints: { main: "src/main.js" }, bundle: true, splitting: true, minify: true, format: "esm", target: ["es2020"], write: false, legalComments: "none",
    outdir: "out", entryNames: "main.[hash]", chunkNames: "c-[hash]", define: defs });
  for (const f of split.outputFiles) {
    const name = f.path.split("/").pop();
    writeFileSync(`${out}/assets/${name}`, f.contents);
    if (name.startsWith("main.")) jsName = `${P}assets/${name}`;
  }
}

const INLINE = "document.documentElement.classList.add('js')";
const inlineHash = createHash("sha256").update(INLINE).digest("base64");

const WA_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.6a8 8 0 0 1-11.8 7L4 20l1.4-4.1A8 8 0 1 1 20 11.6z"/><path d="M9 9.5c0 3 2.4 5.5 5.5 5.5"/></svg>`;
const ic = (d, c = "#12C2B0") => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  I_HAND: ic('<path d="M11 16V7.5a2 2 0 0 1 4 0V15"/><path d="M15 14V5.5a2 2 0 0 1 4 0V15"/><path d="M19 14V8a2 2 0 0 1 4 0v9c0 5-3.5 9-8.5 9-3.6 0-5.6-1.8-7.6-4.6L4.3 17.6a2 2 0 0 1 3.2-2.3L11 19"/>'),
  I_SHIELD: ic('<path d="M16 4l10 4v7c0 6.5-4.3 11-10 13C10.3 26 6 21.5 6 15V8z"/><path d="M11.5 16l3 3 6-6"/>'),
  I_USER: ic('<circle cx="16" cy="11" r="5"/><path d="M6 27c1.5-5 5.4-7.5 10-7.5s8.5 2.5 10 7.5"/>'),
  I_BOOK: ic('<path d="M6 6.5A2.5 2.5 0 0 1 8.5 4H26v20H8.5A2.5 2.5 0 0 0 6 26.5z"/><path d="M6 26.5A2.5 2.5 0 0 0 8.5 29H26v-5"/><path d="M11 10h10M11 15h7"/>'),
  I_X: ic('<circle cx="16" cy="16" r="12"/><path d="M11.5 11.5l9 9M20.5 11.5l-9 9"/>', "#FF6B57"),
  I_DOC: ic('<path d="M9 4h10l6 6v18H9z"/><path d="M19 4v6h6M13 16h8M13 21h6"/>', "#087A70"),
  I_NODOC: ic('<path d="M9 4h10l6 6v18H9z"/><path d="M19 4v6h6"/><path d="M4 4l24 24"/>', "#B93A27"),
  I_CLOCK: ic('<circle cx="16" cy="16" r="12"/><path d="M16 9v7l5 3"/>', "#087A70"),
  I_CHECK: ic('<circle cx="16" cy="16" r="12"/><path d="M11 16.5l3.5 3.5 6.5-7"/>', "#087A70"),
  I_CHAT: ic('<path d="M27 15.5a10.5 10.5 0 0 1-15.5 9.2L5 27l2.3-6.2A10.5 10.5 0 1 1 27 15.5z"/>', "#087A70")
};
ICONS.I_USER2 = ICONS.I_USER;
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#06303A"/><path d="M16 7c-1.9 0-3 1-5 1-2.6 0-4.4 1.6-4.4 4.6 0 2.4 1.3 4.2 1.9 6.7.6 2.5.9 6.2 2.5 6.2 1.5 0 1.8-3.9 3.6-3.9h3c1.8 0 2.1 3.9 3.6 3.9 1.6 0 1.9-3.700 2.5-6.2.6-2.5 1.9-4.300 1.9-6.7C25.400 9.600 23.600 8 21 8c-2 0-3.100-1-5-1z" fill="#fff"/><circle cx="24.500" cy="8" r="3.600" fill="#12C2B0" stroke="#06303A" stroke-width="1.400"/><path d="M22.900 8l1.200 1.200 2-2.300" stroke="#06303A" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const WA = "https://wa.me/923152552692?text=" + encodeURIComponent("Hi Chairside, I run a dental clinic and would like to know more.");
const HOME = PREVIEW ? "index.html" : "/";
const PRIVACY = PREVIEW ? "privacy.html" : "/privacy";
const HERO_H1 = "We take the repeat work out of your clinic.".split(" ").map((w, i) => `<span class="word" style="animation-delay:${(0.08 + i * 0.07).toFixed(2)}s">${w}</span>`).join(" ");
const TICK = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#12C2B0"/><path d="M5.8 10.300l2.800 2.800 5.600-5.800" fill="none" stroke="#06303A" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const STRIP_ITEMS = [["Fee questions"],["Appointment requests"],["Reschedules"],["Check-up recalls"],["Directions to the clinic"],["Clinic timings"],["Running late"],["Treatment follow-ups"],["Feedback requests"],["Whitening enquiries"],["Painkiller questions: held for the dentist", 1],["Swelling and pain: held for the dentist", 1]];
const strip = (hide) => `<span style="display:contents"${hide ? ' aria-hidden="true"' : ""}>${STRIP_ITEMS.map(([t, m]) => `<span${m ? ' class="med"' : ""}>${t}</span>`).join("")}</span>`;
const STRIP = strip(false) + strip(true);
const ask = (t) => "https://wa.me/923152552692?text=" + encodeURIComponent(`Hi Chairside, I would like to know more about: ${t}`);
const ASKS = ["reply drafts", "appointment reminders", "check-up recalls", "unfinished treatment follow-ups", "messages held for the dentist", "the morning summary"];
const I_YES = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#CFEADF"/><path d="M5.8 10.3l2.8 2.8 5.6-5.8" fill="none" stroke="#10302B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const I_NO = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#FFE3DA"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" fill="none" stroke="#A93A22" stroke-width="2" stroke-linecap="round"/></svg>`;

const jsonld = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE}/#org`, name: "Chairside", url: SITE, logo: `${SITE}/apple-touch-icon.png`,
      areaServed: { "@type": "Country", name: "Pakistan" },
      contactPoint: { "@type": "ContactPoint", telephone: "+92-315-2552692", contactType: "sales", availableLanguage: ["English"] } },
    { "@type": "WebSite", "@id": `${SITE}/#site`, url: SITE, name: "Chairside", inLanguage: "en-PK", publisher: { "@id": `${SITE}/#org` } },
    { "@type": "Service", name: "Chairside: done-for-you automation for dental clinics", serviceType: "Business automation and AI set-up for dental clinics",
      provider: { "@id": `${SITE}/#org` }, areaServed: { "@type": "Country", name: "Pakistan" }, audience: { "@type": "BusinessAudience", name: "Dental clinics" },
      description: "A small team that sets up and runs repetitive clinic work for dental clinics in Pakistan: WhatsApp replies, appointment reminders, recalls and owner summaries. Staff approve patient messages. No medical advice." }
  ]
}).replace(/</g, "\\u003c");

const pages = [
  { file: "index.html", out: "index.html", path: "", robots: "index,follow",
    title: "Chairside | Automation for dental clinics in Pakistan",
    desc: "We set up and run the repeat work in your dental clinic: WhatsApp replies, reminders and follow-ups. Done for you. Your staff approve every message." },
  { file: "privacy.html", out: "privacy.html", path: "/privacy", robots: "index,follow",
    title: "Privacy policy | Chairside",
    desc: "How Chairside handles contact form details, anonymous visit counts and patient information for dental clinics in Pakistan." },
  ...(PREVIEW ? [] : [{ file: "404.html", out: "404.html", path: "/404", robots: "noindex",
    title: "Page not found | Chairside", desc: "This page could not be found." }])
];

const head = src("partials/head.html"), header = src("partials/header.html"), footer = src("partials/footer.html");
for (const p of pages) {
  const onHome = p.file === "index.html";
  const nav = (t) => (onHome ? t.replaceAll("{{HOME}}#", "#") : t);
  let html = src(p.file)
    .replace("{{HEAD}}", head).replace("{{HEADER}}", nav(header)).replace("{{FOOTER}}", nav(footer))
    .replaceAll("{{TITLE}}", p.title).replaceAll("{{DESC}}", p.desc).replaceAll("{{SITE}}", SITE)
    .replaceAll("{{PATH}}", p.path).replaceAll("{{ROBOTS}}", STAGING ? "noindex,nofollow" : p.robots)
    .replace("{{INLINE}}", INLINE).replace("{{CSS}}", css).replace("{{JSONLD}}", jsonld)
    .replace(/<script src="\{\{JS\}\}" defer><\/script>/, PREVIEW ? () => `<script>${jsInline.replace(/<\/script/gi, "<\\/script")}</script>` : `<script type="module" src="${jsName}"></script>`).replaceAll("{{WA_ICON}}", WA_ICON).replaceAll("{{LOGO}}", LOGO).replaceAll("{{WA}}", WA)
    .replaceAll("{{TICK}}", TICK).replace("{{STRIP}}", STRIP).replaceAll("{{HOME}}", HOME).replaceAll("{{PRIVACY}}", PRIVACY).replace("{{HERO_H1}}", HERO_H1)
    .replaceAll("{{TOPCLASS}}", p.file === "index.html" ? "top" : "top solid")
    .replace("{{SEARCHMETA}}", PREVIEW ? '<meta name="claude:search" content="Preview of the Chairside website: done-for-you automation for dental clinics in Pakistan. Animated tooth scene, live approval-desk demo, hours estimator, recall planner, privacy and limits explained plainly.">' : "");
  ASKS.forEach((t, i) => { html = html.replaceAll(`{{WA_ASK${i + 1}}}`, ask(t)); });
  for (const [k, v] of Object.entries(ICONS)) html = html.replaceAll(`{{${k}}}`, v);
  for (const [k, v] of Object.entries(fontMap)) html = html.replaceAll(`{{FONT_${k}}}`, v);
  html = html.replace(/<h2([^>]*) class="split"([^>]*)>([^<]+)<\/h2>/g, (_, a1, a2, t) => {
    const txt = t.trim();
    return `<h2${a1} class="split"${a2} aria-label="${txt.replace(/"/g, "&quot;")}">${txt.split(/\s+/).map((w) => `<span class="w" aria-hidden="true"><i>${w}</i></span>`).join(" ")}</h2>`;
  });
  html = html.replace(/<!--(?!\[)[\s\S]*?-->/g, "").replace(/\n\s+/g, "\n").replace(/>\n</g, "><");
  if (/\{\{[A-Z_a-z0-9-]+\}\}/.test(html)) throw new Error(`Unreplaced placeholder in ${p.file}: ${html.match(/\{\{[^}]+\}\}/)[0]}`);
  writeFileSync(`${out}/${p.out}`, html);
}

if (PREVIEW) { console.log("preview built", out); process.exit(0); }
// static files
writeFileSync(`${out}/robots.txt`, STAGING ? `User-agent: *\nDisallow: /\n` : `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
const today = new Date().toISOString().slice(0, 10);
writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  [["/", "1.0"], ["/privacy", "0.4"]].map(([u, pr]) => `  <url><loc>${SITE}${u === "/" ? "/" : u}</loc><lastmod>${today}</lastmod><priority>${pr}</priority></url>`).join("\n") + `\n</urlset>\n`);
writeFileSync(`${out}/site.webmanifest`, JSON.stringify({ name: "Chairside", short_name: "Chairside", start_url: "/", display: "browser", background_color: "#06303A", theme_color: "#06303A",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }] }));
writeFileSync(`${out}/favicon.svg`, LOGO.replace("<svg ", "<svg xmlns=\"http://www.w3.org/2000/svg\" ").replace(' aria-hidden="true"', ""));
for (const f of ["og.png", "apple-touch-icon.png", "favicon-32.png", "icon-192.png", "icon-512.png"]) {
  try { copyFileSync(`static/${f}`, `${out}/${f}`); } catch { console.warn("missing static/" + f + " (run: node images.mjs)"); }
}

// vercel config: clean URLs, security headers, long cache for hashed files
const csp = [
  "default-src 'self'", `script-src 'self' 'sha256-${inlineHash}'`, "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:", "font-src 'self'", `connect-src 'self' ${SB_URL}`, "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"
].join("; ");
const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" }
];
writeFileSync(`vercel.json`, JSON.stringify({
  buildCommand: "npm run build", outputDirectory: "dist", installCommand: "npm install", framework: null,
  cleanUrls: true, trailingSlash: false,
  headers: [
    { source: "/(.*)", headers: security },
    { source: "/fonts/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    { source: "/assets/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    { source: "/(og.png|apple-touch-icon.png|favicon-32.png|favicon.svg|icon-192.png|icon-512.png)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] }
  ]
}, null, 2));
console.log("built", SITE, jsName, Object.values(fontMap).join(" "));
