import type { ImageSegmenter } from '@mediapipe/tasks-vision';

let segmenterPromise: Promise<ImageSegmenter> | null = null;

async function getSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );
      return ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })();
  }
  return segmenterPromise;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Replaces the background behind a person with a clean solid color (default pure white #FFFFFF)
 * using Google's lightweight (~250 KB) MediaPipe Selfie Segmenter running 100% locally in-browser.
 * The user's photo never leaves the device.
 */
export async function removePortraitBackground(
  img: HTMLImageElement,
  bgColorHex = '#FFFFFF'
): Promise<HTMLCanvasElement> {
  const segmenter = await getSegmenter();

  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.drawImage(img, 0, 0, w, h);

  const result = segmenter.segment(work);
  try {
    const mask = result.confidenceMasks?.[0];
    if (!mask) throw new Error('Could not generate person mask from this photo.');

    // confidenceMasks[0] is foreground (person) confidence in [0, 1]
    const probs = mask.getAsFloat32Array();
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const [bgR, bgG, bgB] = hexToRgb(bgColorHex);

    const expected = w * h;
    for (let i = 0; i < expected && i < probs.length; i++) {
      const p = probs[i];
      // Steep sigmoid eliminates soft blue/wall halo around hair & glasses
      const alpha = 1 / (1 + Math.exp(-12 * (p - 0.5)));
      const inv = 1 - alpha;
      const o = i * 4;
      d[o] = Math.round(d[o] * alpha + bgR * inv);
      d[o + 1] = Math.round(d[o + 1] * alpha + bgG * inv);
      d[o + 2] = Math.round(d[o + 2] * alpha + bgB * inv);
      d[o + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
    return work;
  } finally {
    result.close();
  }
}
