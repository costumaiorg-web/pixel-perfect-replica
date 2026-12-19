// Background removal on the phone: everything connected to the picture's edge that looks like the
// edge's own color is removed. It suits pictures on a plain backdrop; the brush handles the rest.

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * @param rgba unpremultiplied pixels, 4 bytes each, `size` x `size`
 * @param rect where the picture sits inside the square
 * @param strength 1 to 10; higher removes colors further from the backdrop
 * @returns one byte per pixel: 255 keeps the pixel, 0 removes it
 */
export function backgroundMask(rgba: Uint8Array, size: number, rect: Rect, strength: number): Uint8Array {
  const mask = new Uint8Array(size * size).fill(255);
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(size - 1, Math.ceil(rect.x + rect.width) - 1);
  const y1 = Math.min(size - 1, Math.ceil(rect.y + rect.height) - 1);
  if (x1 <= x0 || y1 <= y0) return mask;

  // The backdrop's colors, sampled just inside each corner.
  const inset = 2;
  const corners = [
    [x0 + inset, y0 + inset],
    [x1 - inset, y0 + inset],
    [x0 + inset, y1 - inset],
    [x1 - inset, y1 - inset],
  ].map(([x, y]) => {
    const i = ((y ?? 0) * size + (x ?? 0)) * 4;
    return [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0] as const;
  });

  const limit = (12 + strength * 9) ** 2;
  const isBackdrop = (index: number): boolean => {
    const i = index * 4;
    if ((rgba[i + 3] ?? 0) < 24) return true;
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    for (const [cr, cg, cb] of corners) {
      const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
      if (d <= limit) return true;
    }
    return false;
  };

  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;
  const visit = (x: number, y: number) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return;
    const index = y * size + x;
    if (mask[index] === 0 || !isBackdrop(index)) return;
    mask[index] = 0;
    queue[tail++] = index;
  };

  for (let x = x0; x <= x1; x++) {
    visit(x, y0);
    visit(x, y1);
  }
  for (let y = y0; y <= y1; y++) {
    visit(x0, y);
    visit(x1, y);
  }
  while (head < tail) {
    const index = queue[head++] ?? 0;
    const x = index % size;
    const y = (index - x) / size;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  return mask;
}

/** Where a picture of the given size sits when fitted inside a square with a margin on every side. */
export function fitRect(width: number, height: number, size: number, margin: number): Rect {
  const box = size - margin * 2;
  const scale = Math.min(box / width, box / height);
  const w = width * scale;
  const h = height * scale;
  return { x: (size - w) / 2, y: (size - h) / 2, width: w, height: h };
}
