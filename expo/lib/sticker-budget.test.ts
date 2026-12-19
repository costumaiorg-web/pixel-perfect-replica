import { describe, expect, test } from "bun:test";

import { base64Bytes, encodeWithinBudget, ENCODE_STEPS, STICKER_MAX_BYTES } from "./sticker-budget";

// A fake encoder: the file shrinks with quality and with the square of the scale.
const sized = (bytesAtFull: number) => (step: { quality: number; scale: number }) =>
  "A".repeat(Math.ceil(((bytesAtFull * (step.quality / 90) * step.scale * step.scale) / 3) * 4));

describe("WhatsApp sticker budget", () => {
  test("the limit is 100 KB", () => {
    expect(STICKER_MAX_BYTES).toBe(102400);
  });

  test("keeps the best quality when the first try already fits", () => {
    const result = encodeWithinBudget(sized(60 * 1024));
    expect(result?.step).toEqual({ quality: 90, scale: 1 });
    expect(result?.withinBudget).toBe(true);
  });

  test("lowers quality before softening detail", () => {
    const result = encodeWithinBudget(sized(150 * 1024));
    expect(result?.step.scale).toBe(1);
    expect(result?.step.quality).toBeLessThan(90);
    expect(result?.bytes).toBeLessThanOrEqual(STICKER_MAX_BYTES);
  });

  test("softens detail only when quality alone cannot reach 100 KB", () => {
    const result = encodeWithinBudget(sized(400 * 1024));
    expect(result?.step.scale).toBeLessThan(1);
    expect(result?.bytes).toBeLessThanOrEqual(STICKER_MAX_BYTES);
  });

  test("says so when nothing fits, and returns the smallest file", () => {
    const result = encodeWithinBudget(sized(5000 * 1024));
    expect(result?.withinBudget).toBe(false);
    expect(result?.step).toEqual(ENCODE_STEPS[ENCODE_STEPS.length - 1]!);
  });

  test("counts base64 padding", () => {
    expect(base64Bytes("TWFu")).toBe(3);
    expect(base64Bytes("TWE=")).toBe(2);
    expect(base64Bytes("TQ==")).toBe(1);
  });
});
