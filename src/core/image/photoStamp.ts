export interface StampOptions {
  name?: string;
  date?: string; // e.g. "01-01-2027"
}

/**
 * Adds a clean white bottom strip with candidate Name and Date of Photo (DOP),
 * scaled proportionally to canvas dimensions so it stays readable at any exam size.
 */
export function applyPhotoStamp(
  canvas: HTMLCanvasElement,
  options: StampOptions
): void {
  const name = (options.name || '').trim().toUpperCase();
  const date = (options.date || '').trim();
  if (!name && !date) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const lines: string[] = [];
  if (name) lines.push(name);
  if (date) lines.push(`DOP: ${date}`);

  const stripRatio = lines.length === 2 ? 0.19 : 0.12;
  const stripH = Math.max(22, Math.round(h * stripRatio));
  const yStart = h - stripH;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, yStart, w, stripH);

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextWidth = w - 10;
  let fontSize = Math.max(9, Math.floor(stripH / (lines.length === 2 ? 2.5 : 1.7)));
  ctx.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;

  // Shrink slightly if a long name overflows canvas width
  const longest = lines.reduce((a, b) => (a.length >= b.length ? a : b), '');
  while (fontSize > 7 && ctx.measureText(longest).width > maxTextWidth) {
    fontSize -= 1;
    ctx.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`;
  }

  if (lines.length === 1) {
    ctx.fillText(lines[0], w / 2, yStart + stripH / 2);
  } else {
    ctx.fillText(lines[0], w / 2, yStart + stripH * 0.34);
    ctx.fillText(lines[1], w / 2, yStart + stripH * 0.72);
  }
}
