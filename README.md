# Chairside website

Static site for Chairside, a WhatsApp front desk for dental clinics in Pakistan.

- `src/`: pages, partials, CSS, JS and self-hosted fonts
- `static/`: share image and icons (regenerate with `npm run images`, needs Playwright + Chrome)
- `npm run build` writes `dist/` and `vercel.json` (security headers, long caching for hashed files)
- Final domain: set the `SITE_URL` environment variable (for example `https://chairside.pk`) in Vercel. Without it the build is a staging build: pages are `noindex` and robots.txt disallows everything. With it, canonical URLs, sitemap, robots and share tags use that domain.

Backend: Supabase project `chairside` (ap-south-1). The browser can only call two functions:
`submit_lead` (contact form, write-only) and `track_visit` (anonymous daily page counter). Tables are not readable with the public key.
