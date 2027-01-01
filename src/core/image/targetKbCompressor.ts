import { OutputFormat, ProcessingResult } from '../../types';
import { applyPhotoStamp } from './photoStamp';
import { cleanSignatureCanvas } from './signatureCleaner';

export interface CompressOptions {
  widthPx: number;
  heightPx: number;
  minKB: number;
  maxKB: number;
  outputFormat?: OutputFormat;
  outputName?: string;
  cleanSignature?: boolean;
  signatureThreshold?: number;
  autoCropSignature?: boolean;
  removePortraitBg?: boolean;
  portraitBgColor?: string;
  stampName?: string;
  stampDate?: string;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode this image file. Try JPG, PNG, or WebP.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to export image from browser canvas.'));
        else resolve(blob);
      },
      format,
      format === 'image/png' ? undefined : quality
    );
  });
}

function formatExtension(format: OutputFormat): string {
  if (format === 'image/png') return 'png';
  if (format === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Full client-side image pipeline:
 * 1. Optional AI portrait background replacement (MediaPipe Selfie Segmenter, local)
 *    OR signature background cleanup & auto-crop
 * 2. Resize/fit onto exact target dimensions with white backing
 * 3. Optional Name & DOP white bottom strip
 * 4. Export as PNG or binary-search JPG/WebP quality to stay inside [minKB, maxKB]
 */
export async function compressToTargetKB(
  file: File,
  options: CompressOptions
): Promise<ProcessingResult> {
  const start = performance.now();
  const {
    widthPx,
    heightPx,
    minKB,
    maxKB,
    outputFormat = 'image/jpeg',
    cleanSignature = false,
    signatureThreshold = 175,
    autoCropSignature = true,
    removePortraitBg = false,
    portraitBgColor = '#FFFFFF',
    stampName = '',
    stampDate = '',
  } = options;

  if (widthPx < 20 || heightPx < 20 || widthPx > 4000 || heightPx > 4000) {
    throw new Error('Dimensions must be between 20px and 4000px.');
  }
  if (minKB < 0 || maxKB <= 0 || minKB > maxKB) {
    throw new Error('Invalid KB range. Ensure 0 <= min KB <= max KB.');
  }

  const img = await loadImage(file);

  let sourceDrawable: HTMLImageElement | HTMLCanvasElement = img;
  let sourceW = img.naturalWidth;
  let sourceH = img.naturalHeight;

  if (removePortraitBg && !cleanSignature) {
    const { removePortraitBackground } = await import('./portraitBgRemover');
    const bgReplaced = await removePortraitBackground(img, portraitBgColor);
    sourceDrawable = bgReplaced;
    sourceW = bgReplaced.width;
    sourceH = bgReplaced.height;
  } else if (cleanSignature) {
    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = img.naturalWidth;
    rawCanvas.height = img.naturalHeight;
    const rawCtx = rawCanvas.getContext('2d');
    if (rawCtx) {
      rawCtx.fillStyle = '#FFFFFF';
      rawCtx.fillRect(0, 0, rawCanvas.width, rawCanvas.height);
      rawCtx.drawImage(img, 0, 0);
      const cleaned = cleanSignatureCanvas(rawCanvas, {
        threshold: signatureThreshold,
        autoCrop: autoCropSignature,
      });
      sourceDrawable = cleaned;
      sourceW = cleaned.width;
      sourceH = cleaned.height;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPx);
  canvas.height = Math.round(heightPx);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable in this browser.');

  ctx.fillStyle = portraitBgColor || '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const srcRatio = sourceW / Math.max(1, sourceH);
  const dstRatio = canvas.width / canvas.height;

  if (cleanSignature) {
    let dw = canvas.width;
    let dh = canvas.height;
    if (srcRatio > dstRatio) {
      dh = Math.round(canvas.width / srcRatio);
    } else {
      dw = Math.round(canvas.height * srcRatio);
    }
    const dx = Math.round((canvas.width - dw) / 2);
    const dy = Math.round((canvas.height - dh) / 2);
    ctx.drawImage(sourceDrawable, 0, 0, sourceW, sourceH, dx, dy, dw, dh);
  } else {
    let sx = 0;
    let sy = 0;
    let sw = sourceW;
    let sh = sourceH;

    if (srcRatio > dstRatio) {
      sw = sourceH * dstRatio;
      sx = (sourceW - sw) / 2;
    } else if (srcRatio < dstRatio) {
      sh = sourceW / dstRatio;
      sy = (sourceH - sh) / 2;
    }
    ctx.drawImage(sourceDrawable, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  }

  if (stampName.trim() || stampDate.trim()) {
    applyPhotoStamp(canvas, { name: stampName, date: stampDate });
  }

  let bestBlob: Blob | null = null;
  let bestQuality = 1;

  if (outputFormat === 'image/png') {
    bestBlob = await canvasToBlob(canvas, 'image/png');
    bestQuality = 1;
  } else {
    let low = 0.08;
    let high = 0.98;
    bestQuality = 0.08;

    for (let i = 0; i < 8; i++) {
      const mid = (low + high) / 2;
      const candidate = await canvasToBlob(canvas, outputFormat, mid);
      const sizeKB = candidate.size / 1024;

      if (sizeKB <= maxKB) {
        bestBlob = candidate;
        bestQuality = mid;
        low = mid;
      } else {
        high = mid;
      }
    }

    if (!bestBlob) {
      bestBlob = await canvasToBlob(canvas, outputFormat, 0.05);
      bestQuality = 0.05;
    }

    const currentKB = bestBlob.size / 1024;
    if (currentKB < minKB && bestQuality < 0.98) {
      const maxBlob = await canvasToBlob(canvas, outputFormat, 0.98);
      if (maxBlob.size / 1024 <= maxKB) {
        bestBlob = maxBlob;
        bestQuality = 0.98;
      }
    }
  }

  const outputKB = bestBlob.size / 1024;
  const passedTarget = outputKB >= minKB && outputKB <= maxKB;
  let statusMessage = `Ready (${outputKB.toFixed(1)} KB is inside ${minKB}–${maxKB} KB)`;

  if (outputKB > maxKB) {
    statusMessage =
      outputFormat === 'image/png'
        ? `PNG is ${outputKB.toFixed(1)} KB (> ${maxKB} KB). Switch to JPG or WebP to hit target size.`
        : `Above max limit (${outputKB.toFixed(1)} KB > ${maxKB} KB). Try smaller dimensions.`;
  } else if (outputKB < minKB) {
    statusMessage = `Below min (${outputKB.toFixed(1)} KB < ${minKB} KB). Image is very clean/simple.`;
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const ext = formatExtension(outputFormat);
  const filename = options.outputName || `${baseName}-${canvas.width}x${canvas.height}.${ext}`;

  return {
    blob: bestBlob,
    filename,
    originalBytes: file.size,
    outputBytes: bestBlob.size,
    widthPx: canvas.width,
    heightPx: canvas.height,
    qualityUsed: Math.round(bestQuality * 100),
    outputFormat,
    passedTarget,
    statusMessage,
    processingMs: Math.round(performance.now() - start),
  };
}
