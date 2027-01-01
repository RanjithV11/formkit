export interface SignatureCleanOptions {
  threshold: number;   // 100..235 (pixels lighter than this become pure white)
  contrast?: number;   // Ink darkening multiplier
  autoCrop?: boolean;  // Trim excess white paper margin around signature
}

/**
 * Converts a dim phone photo of ink on paper into a crisp pure-white-background scan.
 * Optionally auto-crops empty margins while keeping an 8% breathing buffer.
 */
export function cleanSignatureCanvas(
  source: HTMLCanvasElement,
  options: SignatureCleanOptions
): HTMLCanvasElement {
  const { threshold, contrast = 1.35, autoCrop = true } = options;
  const w = source.width;
  const h = source.height;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return source;

  ctx.drawImage(source, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let foundInk = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (lum > threshold) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = 255;
      } else {
        // Darken ink cleanly while preserving subtle blue/black pen tone
        const factor = Math.max(0.15, (lum / Math.max(1, threshold)) / contrast);
        d[i] = Math.min(255, Math.round(r * factor));
        d[i + 1] = Math.min(255, Math.round(g * factor));
        d[i + 2] = Math.min(255, Math.round(b * factor));
        d[i + 3] = 255;

        foundInk = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  if (!autoCrop || !foundInk) return work;

  const inkW = maxX - minX + 1;
  const inkH = maxY - minY + 1;
  const padX = Math.max(4, Math.round(inkW * 0.08));
  const padY = Math.max(4, Math.round(inkH * 0.12));

  const cx = Math.max(0, minX - padX);
  const cy = Math.max(0, minY - padY);
  const cw = Math.min(w - cx, inkW + padX * 2);
  const ch = Math.min(h - cy, inkH + padY * 2);

  if (cw < 10 || ch < 10) return work;

  const cropped = document.createElement('canvas');
  cropped.width = cw;
  cropped.height = ch;
  const cctx = cropped.getContext('2d');
  if (!cctx) return work;

  cctx.fillStyle = '#FFFFFF';
  cctx.fillRect(0, 0, cw, ch);
  cctx.drawImage(work, cx, cy, cw, ch, 0, 0, cw, ch);
  return cropped;
}
