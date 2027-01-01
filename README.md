# FormKit (Sprint 1)

Free, zero-login, browser-only utility hub for Indian exam and government form photo/signature resizing.

## What's in Sprint 1
- Mobile-first dark UI + Drag-and-Drop `DropZone`
- Strict client-side privacy badge + CSP `public/_headers` (0 bytes uploaded)
- Configurable `src/config/presets.json` (SSC, UPSC, IBPS, GATE, PAN, Passport + Custom)
- Binary-search exact-KB JPEG compressor (`src/core/image/targetKbCompressor.ts`)
- Live Before/After preview, Pass/Fail KB badge, one-tap download + memory cleanup
- Native sponsor slots driven by `src/config/sponsors.json` + Tip button

## Run Locally
```bash
npm install
npm run dev
```

## Build & Verify
```bash
npm run build
```

## Deploy Free on Cloudflare Pages
1. Push this folder to a new GitHub repo.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Pick your repo and set:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Update `src/config/sponsors.json` with your real email/X handle and tip link.

> **Reminder:** Always double-check exact pixel and KB limits in `src/config/presets.json` against the latest official exam notification before launching.

## Next Sprints
- **Sprint 2:** Signature Background Cleaner (pure white scan + auto-crop), Name & DOP date stamp, JPG/PNG/WebP converter.
- **Sprint 3:** Lazy-loaded PDF Engine (`pdf-lib` + `pdfjs-dist` Web Worker) for Images → PDF, Merge PDF, and Target-KB PDF compression.
- **Sprint 4:** Static SEO landing pages (`/ssc-photo-resizer`, `/upsc-photo-resizer`, etc.) + launch post.
