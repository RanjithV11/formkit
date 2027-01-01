export interface DropSuggestion {
  detectedKind: 'signature' | 'photo';
  aspectRatio: number;
  width: number;
  height: number;
  recommendedPresetId: string;
  reason: string;
}

/**
 * Inspects an image file's natural dimensions locally and suggests whether it looks
 * like a wide signature scan or a portrait/square passport photo.
 */
export async function inspectDroppedImage(file: File): Promise<DropSuggestion> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image dimensions.'));
      el.src = url;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    const aspectRatio = width / Math.max(1, height);

    if (aspectRatio >= 1.65) {
      return {
        detectedKind: 'signature',
        aspectRatio,
        width,
        height,
        recommendedPresetId: 'ssc-signature',
        reason: `Wide image (${width}×${height}px) looks like a signature — switched suggestion to Signature mode.`,
      };
    }

    return {
      detectedKind: 'photo',
      aspectRatio,
      width,
      height,
      recommendedPresetId: 'ssc-photo',
      reason: `Portrait/square image (${width}×${height}px) looks like a passport photo.`,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
