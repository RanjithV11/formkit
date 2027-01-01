# FormKit

**Live App:** https://formkit.rkoranjith321.workers.dev/

Free, zero-login, **100% browser-side** utility web app for Indian exam, government form, and document prep. Every photo, signature, and PDF is processed locally in memory—**zero bytes are uploaded to any server**.

## Features

### Photos & Signatures
- **Exact-KB Exam Presets:** One-click resizing for SSC, UPSC, IBPS, GATE, PAN (NSDL), Passport, and Custom dimensions/KB ranges.
- **Binary-Search KB Compressor:** Resizes on an HTML5 `<canvas>` with a white background (preventing black backgrounds on transparent PNGs) and binary-searches JPEG/WebP quality to stay inside `[minKB, maxKB]`.
- **Signature Background Cleaner:** Converts phone photos of ink signatures into crisp pure-white-background scans with a tunable threshold slider and optional auto-crop.
- **Name & Date of Photo (DOP) Stamp:** Adds a clean, auto-scaled white bottom strip with candidate name and date.
- **Format Converter:** Local JPG, PNG, and WebP conversion.
- **Smart Auto-Detection:** Inspects image aspect ratio on drop to suggest Signature vs. Photo mode automatically.

### Lazy-Loaded PDF Tools
Code-split via `React.lazy()` so heavy PDF libraries (`pdf-lib`, `pdfjs-dist`) only load when a user opens the **PDF Tools** tab—keeping the initial mobile bundle at **~56 KB gzipped**.
- **Compress PDF (Smart Two-Stage):**
  1. Strips metadata and rebuilds PDFs losslessly first (preserving selectable text & links).
  2. Automatically detects vector-text PDFs so crisp documents are never silently blurred into JPEGs, with an explicit opt-in toggle and **Grayscale** mode for scans.
  3. Hard size guard ensures the output is **never larger than the original**.
- **Extract Pages:** Keep specific ranges (e.g., `1-2`, `1, 4, 7-9`) at full vector quality.
- **Merge PDFs:** Combine multiple PDFs locally in order.
- **Images → PDF:** Convert JPG/PNG/WebP photos into a clean A4 PDF with optional target KB budgeting.

## Engineering & Privacy Highlights
- **Zero-Backend Privacy:** No servers, no databases, no file storage. Enforced with strict `Content-Security-Policy` headers (`connect-src 'self'`) in `public/_headers`.
- **Memory Cleanup:** Temporary object URLs are revoked via `URL.revokeObjectURL()` to keep mobile RAM free.
- **Real-World Bug Fix:** Testing a 22-page vector PDF (`427.2 KB`) initially bloated to `694.5 KB` of blurry JPEGs under naive rasterization. Added `pdfjs-dist` selectable-text detection, a hard size guard, grayscale compression, and zero-loss page extraction.

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, `lucide-react`
- **Image Engine:** HTML5 `<canvas>`
- **PDF Engine (Lazy-Loaded):** `pdf-lib`, `pdfjs-dist`
- **Hosting:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `assets.directory: "./dist"`)

## Run Locally
```bash
npm install
npm run dev
```

Build for production:
```bash
npm run build
```

## Agile Sprint Roadmap
- [x] **Sprint 1:** Core shell, DropZone, `PrivacyBadge`, `SponsorSlots`, `presets.json`, exact-KB image resizer
- [x] **Sprint 2:** Signature background cleaner + auto-crop, Name/DOP stamp, JPG/PNG/WebP converter, aspect-ratio router
- [x] **Sprint 3 & 3.1:** Lazy-loaded PDF tab (Compress, Extract Pages, Merge, Images→PDF), vector-text protection, grayscale mode, size guard
- [x] **Sprint 4:** TypeScript build fixes, `wrangler.jsonc`, SEO metadata/sitemap/robots/favicon, live Cloudflare deploy
- [ ] **Sprint 5 (Planned):** Client-side ATS Resume Checker & Privacy Redactor

## Support & Sponsorships
- **UPI (India):** https://razorpay.me/@vemularanjith
- **Global:** https://buymeacoffee.com/ranjithv11
- **Sponsor Slots / Contact:** workwithranjithv@gmail.com

> *Disclaimer: Exam photo and signature dimensions can change. Always verify exact limits against the latest official notification before submitting.*
