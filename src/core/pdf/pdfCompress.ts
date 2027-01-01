import { PDFDocument } from 'pdf-lib';
import type { PdfResult } from './pdfMergeSplit';

export interface PdfCompressOptions {
  targetKB: number;
  grayscale?: boolean;
  forceRasterize?: boolean;
  onStatus?: (msg: string) => void;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) reject(new Error('Failed to encode compressed PDF page.'));
        else resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

function applyGrayscale(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    // Slight contrast push keeps scanned text crisper
    const boosted = lum > 225 ? 255 : Math.max(0, Math.min(255, Math.round((lum - 128) * 1.15 + 128)));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  ctx.putImageData(imgData, 0, 0);
}

async function compressCanvasToBudget(
  canvas: HTMLCanvasElement,
  budgetBytes: number
): Promise<Uint8Array> {
  let low = 0.12;
  let high = 0.88;
  let best = await canvasToJpegBytes(canvas, 0.12);

  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToJpegBytes(canvas, mid);
    if (candidate.byteLength <= budgetBytes) {
      best = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }
  return best;
}

/**
 * Smart two-stage PDF compressor (100% browser-side):
 * 1. Lossless rebuild + metadata strip (keeps vector text, tables & links sharp).
 * 2. Detects vector text via pdfjs-dist so we NEVER silently blur crisp text PDFs.
 * 3. Hard size guard: never outputs a file larger than the original/lossless version.
 */
export async function compressPdfToTargetKB(
  file: File,
  options: PdfCompressOptions
): Promise<PdfResult> {
  const { targetKB, grayscale = false, forceRasterize = false, onStatus } = options;
  const start = performance.now();
  const originalBytes = file.size;
  const rawBuffer = await file.arrayBuffer();
  const baseName = file.name.replace(/\.pdf$/i, '');

  // Stage 1: Lossless optimization
  onStatus?.('Stage 1: Lossless optimization...');
  const srcDoc = await PDFDocument.load(rawBuffer.slice(0), { ignoreEncryption: false });
  const cleanDoc = await PDFDocument.create();
  const copied = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
  copied.forEach((p) => cleanDoc.addPage(p));
  cleanDoc.setTitle('');
  cleanDoc.setAuthor('');
  cleanDoc.setSubject('');
  cleanDoc.setCreator('FormKit');

  const losslessBytes = await cleanDoc.save({ useObjectStreams: true });
  const pageCount = cleanDoc.getPageCount();

  // Keep whichever is smaller between original and lossless rebuild
  const bestVectorBytes =
    losslessBytes.byteLength < originalBytes ? losslessBytes : new Uint8Array(rawBuffer);
  const bestVectorKB = bestVectorBytes.byteLength / 1024;

  if (bestVectorKB <= targetKB) {
    const blob = new Blob([new Uint8Array(bestVectorBytes)], { type: 'application/pdf' });
    return {
      blob,
      filename: `${baseName}-${targetKB}kb.pdf`,
      originalBytes,
      outputBytes: blob.size,
      pageCount,
      note: `Lossless hit! ${bestVectorKB.toFixed(1)} KB <= ${targetKB} KB (sharp text & links preserved).`,
      passedTarget: true,
      processingMs: Math.round(performance.now() - start),
    };
  }

  // Lazy-load pdfjs-dist to inspect whether PDF is vector text or scanned images
  onStatus?.('Checking document type (text vs. scanned)...');
  const pdfjsLib = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  const loadingTask = pdfjsLib.getDocument({ data: rawBuffer.slice(0) });
  const pdf = await loadingTask.promise;

  // Sample first up to 3 pages for selectable text
  const pagesToSample = Math.min(3, pdf.numPages);
  let textCharCount = 0;
  for (let i = 1; i <= pagesToSample; i++) {
    const p = await pdf.getPage(i);
    const tc = await p.getTextContent();
    for (const item of tc.items) {
      if ('str' in item && item.str) textCharCount += item.str.trim().length;
    }
  }
  const isTextHeavy = textCharCount >= 150;

  // Protect crisp text/vector PDFs from silent blurring!
  if (isTextHeavy && !forceRasterize) {
    const blob = new Blob([new Uint8Array(bestVectorBytes)], { type: 'application/pdf' });
    return {
      blob,
      filename: `${baseName}-sharp.pdf`,
      originalBytes,
      outputBytes: blob.size,
      pageCount: pdf.numPages,
      note: `Protected sharp vector text (${pdf.numPages} pages, ${bestVectorKB.toFixed(1)} KB). Rasterizing to ${targetKB} KB would blur text and break links. Use "Extract Pages" or enable "Force scan compression" if strictly needed.`,
      passedTarget: false,
      processingMs: Math.round(performance.now() - start),
    };
  }

  // Stage 2: Raster compression (for scanned docs or explicit user opt-in)
  const rawBudgetBytes = Math.floor((targetKB * 1024 * 0.9) / pdf.numPages);
  const perPageBudget = Math.max(4 * 1024, rawBudgetBytes);
  const scale = perPageBudget < 25 * 1024 ? 0.9 : perPageBudget < 60 * 1024 ? 1.15 : 1.4;

  const outPdf = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    onStatus?.(`Compressing page ${i} of ${pdf.numPages}...`);
    const page = await pdf.getPage(i);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(renderViewport.width);
    canvas.height = Math.round(renderViewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;
    if (grayscale) applyGrayscale(canvas);

    const jpgBytes = await compressCanvasToBudget(canvas, perPageBudget);
    const embedded = await outPdf.embedJpg(jpgBytes);

    const outPage = outPdf.addPage([baseViewport.width, baseViewport.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });
  }

  outPdf.setCreator('FormKit');
  const rasterBytes = await outPdf.save({ useObjectStreams: true });

  // Hard guard: NEVER return a file bigger than the sharp vector/original PDF
  if (rasterBytes.byteLength >= bestVectorBytes.byteLength) {
    const blob = new Blob([new Uint8Array(bestVectorBytes)], { type: 'application/pdf' });
    return {
      blob,
      filename: `${baseName}-best.pdf`,
      originalBytes,
      outputBytes: blob.size,
      pageCount: pdf.numPages,
      note: `Kept original sharp PDF (${bestVectorKB.toFixed(1)} KB) because image compression would make it bigger (${(rasterBytes.byteLength / 1024).toFixed(1)} KB). Try "Extract Pages" to shrink further.`,
      passedTarget: false,
      processingMs: Math.round(performance.now() - start),
    };
  }

  const blob = new Blob([new Uint8Array(rasterBytes)], { type: 'application/pdf' });
  const finalKB = blob.size / 1024;

  return {
    blob,
    filename: `${baseName}-${targetKB}kb.pdf`,
    originalBytes,
    outputBytes: blob.size,
    pageCount: pdf.numPages,
    note:
      finalKB <= targetKB
        ? `Ready (${finalKB.toFixed(1)} KB <= ${targetKB} KB${grayscale ? ', grayscale' : ''}).`
        : `Reduced from ${(originalBytes / 1024).toFixed(1)} KB to ${finalKB.toFixed(1)} KB. For < ${targetKB} KB, try Grayscale or Extract Pages.`,
    passedTarget: finalKB <= targetKB,
    processingMs: Math.round(performance.now() - start),
  };
}
