import { PDFDocument } from 'pdf-lib';

export interface PdfResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  outputBytes: number;
  pageCount: number;
  note: string;
  passedTarget: boolean;
  processingMs: number;
}

/**
 * Parses a human page range string like "1-3, 5, 8-10" into sorted unique 0-based indices.
 */
export function parsePageRange(input: string, maxPages: number): number[] {
  const cleaned = input.replace(/\s+/g, '');
  if (!cleaned) throw new Error('Enter pages to keep, e.g. 1-2 or 1, 3, 5.');

  const result = new Set<number>();
  const parts = cleaned.split(',');

  for (const part of parts) {
    if (!part) continue;
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end > maxPages) {
        throw new Error(`Invalid range "${part}". This PDF has ${maxPages} pages.`);
      }
      for (let p = start; p <= end; p++) result.add(p - 1);
    } else {
      const p = Number(part);
      if (!Number.isInteger(p) || p < 1 || p > maxPages) {
        throw new Error(`Invalid page "${part}". This PDF has ${maxPages} pages.`);
      }
      result.add(p - 1);
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Extracts specific pages from a PDF without losing any vector sharpness or links.
 */
export async function extractPdfPages(file: File, pageRangeText: string): Promise<PdfResult> {
  const start = performance.now();
  const originalBytes = file.size;
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const totalPages = srcDoc.getPageCount();

  const indices = parsePageRange(pageRangeText, totalPages);
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, indices);
  copied.forEach((p) => outDoc.addPage(p));

  outDoc.setTitle('');
  outDoc.setAuthor('');
  outDoc.setSubject('');
  outDoc.setCreator('FormKit');

  const outBytes = await outDoc.save({ useObjectStreams: true });
  const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
  const baseName = file.name.replace(/\.pdf$/i, '');

  return {
    blob,
    filename: `${baseName}-pages.pdf`,
    originalBytes,
    outputBytes: blob.size,
    pageCount: indices.length,
    note: `Kept ${indices.length} of ${totalPages} pages at full sharp vector quality (${(blob.size / 1024).toFixed(1)} KB).`,
    passedTarget: true,
    processingMs: Math.round(performance.now() - start),
  };
}

/**
 * Merges multiple PDF files in the provided order locally using pdf-lib.
 */
export async function mergePdfs(files: File[]): Promise<PdfResult> {
  const start = performance.now();
  if (files.length < 2) {
    throw new Error('Select at least 2 PDF files to merge.');
  }

  const merged = await PDFDocument.create();
  let originalBytes = 0;

  for (const file of files) {
    originalBytes += file.size;
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }

  merged.setTitle('');
  merged.setAuthor('');
  merged.setSubject('');
  merged.setCreator('FormKit');

  const outBytes = await merged.save({ useObjectStreams: true });
  const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });

  return {
    blob,
    filename: `merged-${files.length}-docs.pdf`,
    originalBytes,
    outputBytes: blob.size,
    pageCount: merged.getPageCount(),
    note: `Merged ${files.length} files (${merged.getPageCount()} pages) locally.`,
    passedTarget: true,
    processingMs: Math.round(performance.now() - start),
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not decode ${file.name}.`));
    };
    img.src = url;
  });
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) reject(new Error('Failed to encode image page.'));
        else resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

async function compressImageForPdfPage(
  img: HTMLImageElement,
  maxBytesPerPage: number
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  let low = 0.15;
  let high = 0.92;
  let best = await canvasToJpegBytes(canvas, 0.72);

  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToJpegBytes(canvas, mid);
    if (candidate.byteLength <= maxBytesPerPage) {
      best = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }

  return { bytes: best, width, height };
}

/**
 * Converts one or more JPG/PNG/WebP images into a single A4 PDF.
 */
export async function imagesToPdf(
  files: File[],
  targetMaxKB?: number
): Promise<PdfResult> {
  const start = performance.now();
  if (files.length === 0) {
    throw new Error('Select at least 1 image file.');
  }

  const pdfDoc = await PDFDocument.create();
  const originalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const perPageBudget = targetMaxKB
    ? Math.max(18 * 1024, Math.floor((targetMaxKB * 1024 * 0.9) / files.length))
    : 450 * 1024;

  const A4_W = 595.28;
  const A4_H = 841.89;
  const margin = 20;

  for (const file of files) {
    const img = await loadImage(file);
    const { bytes, width, height } = await compressImageForPdfPage(img, perPageBudget);
    const embedded = await pdfDoc.embedJpg(bytes);

    const page = pdfDoc.addPage([A4_W, A4_H]);
    const availW = A4_W - margin * 2;
    const availH = A4_H - margin * 2;
    const ratio = Math.min(availW / width, availH / height);
    const drawW = width * ratio;
    const drawH = height * ratio;
    const x = (A4_W - drawW) / 2;
    const y = (A4_H - drawH) / 2;

    page.drawImage(embedded, { x, y, width: drawW, height: drawH });
  }

  pdfDoc.setCreator('FormKit');
  const outBytes = await pdfDoc.save({ useObjectStreams: true });
  const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
  const outKB = blob.size / 1024;
  const passed = targetMaxKB ? outKB <= targetMaxKB : true;

  return {
    blob,
    filename: `images-to-pdf-${files.length}.pdf`,
    originalBytes,
    outputBytes: blob.size,
    pageCount: files.length,
    note: targetMaxKB
      ? passed
        ? `Created ${files.length}-page A4 PDF (${outKB.toFixed(1)} KB <= ${targetMaxKB} KB).`
        : `Created ${files.length}-page PDF (${outKB.toFixed(1)} KB). Slightly above ${targetMaxKB} KB.`
      : `Created ${files.length}-page A4 PDF (${outKB.toFixed(1)} KB).`,
    passedTarget: passed,
    processingMs: Math.round(performance.now() - start),
  };
}
