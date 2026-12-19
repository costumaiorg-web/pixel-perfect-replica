import { describe, expect, test } from "bun:test";

import { backgroundMask, fitRect } from "./sticker-mask";

const SIZE = 32;

/** A white square with a red block in the middle. */
function picture(): Uint8Array {
  const rgba = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const subject = x >= 10 && x < 22 && y >= 10 && y < 22;
      rgba[i] = 255;
      rgba[i + 1] = subject ? 0 : 255;
      rgba[i + 2] = subject ? 0 : 255;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

describe("background removal", () => {
  const rect = { x: 0, y: 0, width: SIZE, height: SIZE };

  test("removes the plain backdrop and keeps the subject", () => {
    const mask = backgroundMask(picture(), SIZE, rect, 4);
    expect(mask[0]).toBe(0);
    expect(mask[5 * SIZE + 5]).toBe(0);
    expect(mask[16 * SIZE + 16]).toBe(255);
    expect(mask[10 * SIZE + 10]).toBe(255);
  });

  test("keeps a backdrop-colored area that the subject encloses", () => {
    const rgba = picture();
    const hole = (16 * SIZE + 16) * 4;
    rgba[hole + 1] = 255;
    rgba[hole + 2] = 255;
    const mask = backgroundMask(rgba, SIZE, rect, 4);
    expect(mask[16 * SIZE + 16]).toBe(255);
  });
});

describe("sticker safe margin", () => {
  test("a wide picture is centered inside the margin", () => {
    expect(fitRect(1000, 500, 512, 24)).toEqual({ x: 24, y: 140, width: 464, height: 232 });
  });
});
