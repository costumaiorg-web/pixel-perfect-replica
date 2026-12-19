// WhatsApp takes a sticker only at 512 x 512 and 100 KB or less.
export const STICKER_SIZE = 512;
export const STICKER_MAX_BYTES = 100 * 1024;
/** Clear space kept around the picture so the outline never touches the edge. */
export const STICKER_MARGIN = 16;

export type EncodeStep = { quality: number; scale: number };

// Tried in order: lower the quality first, and only then soften the detail by drawing it smaller.
// The file stays 512 x 512 at every step.
export const ENCODE_STEPS: EncodeStep[] = [
  { quality: 90, scale: 1 },
  { quality: 80, scale: 1 },
  { quality: 70, scale: 1 },
  { quality: 60, scale: 1 },
  { quality: 50, scale: 1 },
  { quality: 40, scale: 1 },
  { quality: 70, scale: 0.75 },
  { quality: 55, scale: 0.75 },
  { quality: 40, scale: 0.75 },
  { quality: 60, scale: 0.5 },
  { quality: 40, scale: 0.5 },
  { quality: 25, scale: 0.5 },
];

export function base64Bytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

export type EncodeResult = { base64: string; bytes: number; step: EncodeStep; withinBudget: boolean };

/**
 * Encodes at each step until the file fits the budget. When nothing fits, the smallest file comes back
 * with `withinBudget` false, so the screen can say so instead of exporting an oversized sticker as ready.
 */
export function encodeWithinBudget(
  encode: (step: EncodeStep) => string | null,
  maxBytes: number = STICKER_MAX_BYTES,
  steps: EncodeStep[] = ENCODE_STEPS,
): EncodeResult | null {
  let smallest: EncodeResult | null = null;
  for (const step of steps) {
    const base64 = encode(step);
    if (!base64) continue;
    const bytes = base64Bytes(base64);
    if (bytes <= maxBytes) return { base64, bytes, step, withinBudget: true };
    if (!smallest || bytes < smallest.bytes) smallest = { base64, bytes, step, withinBudget: false };
  }
  return smallest;
}

export function formatKilobytes(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
