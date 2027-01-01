import { ProcessingResult } from '../../types';

export interface CompressOptions {
  widthPx: number;
  heightPx: number;
  minKB: number;
  maxKB: number;
  outputName?: string;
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

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to export image from browser canvas.'));
        else resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Center-crops and resizes an image onto a white-backed canvas (so transparent PNGs
 * never turn black in JPG), then binary-searches JPEG quality to stay within [minKB, maxKB].
 */
export async function compressToTargetKB(
  file: File,
  options: CompressOptions
): Promise<ProcessingResult> {
  const start = performance.now();
  const { widthPx, heightPx, minKB, maxKB } = options;

  if (widthPx < 20 || heightPx < 20 || widthPx > 4000 || heightPx > 4000) {
    throw new Error('Dimensions must be between 20px and 4000px.');
  }
  if (minKB < 0 || maxKB <= 0 || minKB > maxKB) {
    throw new Error('Invalid KB range. Ensure 0 <= min KB <= max KB.');
  }

  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPx);
  canvas.height = Math.round(heightPx);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable in this browser.');

  // White background ensures transparent PNG signatures export cleanly as JPG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Center crop (object-fit: cover)
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = canvas.width / canvas.height;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else if (srcRatio < dstRatio) {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Binary search JPEG quality to maximize clarity under maxKB
  let low = 0.08;
  let high = 0.98;
  let bestBlob: Blob | null = null;
  let bestQuality = 0.08;

  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToJpegBlob(canvas, mid);
    const sizeKB = candidate.size / 1024;

    if (sizeKB <= maxKB) {
      bestBlob = candidate;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  // Fallback if even lowest quality exceeds maxKB
  if (!bestBlob) {
    bestBlob = await canvasToJpegBlob(canvas, 0.05);
    bestQuality = 0.05;
  }

  let outputKB = bestBlob.size / 1024;
  // If below minKB, try max quality so small crisp photos fill the range better
  if (outputKB < minKB && bestQuality < 0.98) {
    const maxBlob = await canvasToJpegBlob(canvas, 0.98);
    if (maxBlob.size / 1024 <= maxKB) {
      bestBlob = maxBlob;
      bestQuality = 0.98;
      outputKB = bestBlob.size / 1024;
    }
  }

  const passedTarget = outputKB >= minKB && outputKB <= maxKB;
  let statusMessage = `Ready (${outputKB.toFixed(1)} KB is inside ${minKB}–${maxKB} KB)`;
  if (outputKB > maxKB) {
    statusMessage = `Above max limit (${outputKB.toFixed(1)} KB > ${maxKB} KB). Try smaller dimensions.`;
  } else if (outputKB < minKB) {
    statusMessage = `Slightly below min (${outputKB.toFixed(1)} KB < ${minKB} KB). Image may already be very simple.`;
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const filename = options.outputName || `${baseName}-${canvas.width}x${canvas.height}.jpg`;

  return {
    blob: bestBlob,
    filename,
    originalBytes: file.size,
    outputBytes: bestBlob.size,
    widthPx: canvas.width,
    heightPx: canvas.height,
    qualityUsed: Math.round(bestQuality * 100),
    passedTarget,
    statusMessage,
    processingMs: Math.round(performance.now() - start),
  };
}
