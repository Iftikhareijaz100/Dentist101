import http from "node:http"; import { readFileSync, existsSync, statSync } from "node:fs"; import zlib from "node:zlib"; import path from "node:path";
const T={".html":"text/html; charset=utf-8",".js":"text/javascript",".woff2":"font/woff2",".png":"image/png",".svg":"image/svg+xml",".xml":"application/xml",".txt":"text/plain",".webmanifest":"application/manifest+json"};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split("?")[0]);let f=path.join("dist",u==="/"?"index.html":u);if(!existsSync(f)||statSync(f).isDirectory())f=existsSync(f+".html")?f+".html":"dist/404.html";
let b=readFileSync(f);const e=path.extname(f);const h={"Content-Type":T[e]||"application/octet-stream","Cache-Control":/fonts|assets/.test(f)?"public, max-age=31536000, immutable":"no-cache"};
if(!/woff2|png/.test(e)&&/br/.test(q.headers["accept-encoding"]||"")){b=zlib.brotliCompressSync(b);h["Content-Encoding"]="br";}
r.writeHead(f.endsWith("404.html")&&u!=="/404"?404:200,h);r.end(b);}).listen(4174);
