import { expect, test } from "bun:test";

import { buildTheme, COLOR_SETS, contrast, randomSeed, SWATCHES } from "./palette";

const seeds = [
  ...COLOR_SETS.map((set) => set.seed),
  ...SWATCHES.map((primary, i) => ({ primary, accent: SWATCHES[(i + 5) % SWATCHES.length]!, ground: SWATCHES[(i + 9) % SWATCHES.length]! })),
  ...Array.from({ length: 20 }, (_, i) => randomSeed(() => (i * 0.137) % 1)),
];

test("every picked color set stays readable in light and dark", () => {
  for (const seed of seeds) {
    const pair = buildTheme(seed);
    for (const colors of [pair.light, pair.dark]) {
      expect(contrast(colors.foreground, colors.background)).toBeGreaterThanOrEqual(7);
      expect(contrast(colors.mutedForeground, colors.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.primary, colors.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.accent, colors.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.primaryForeground, colors.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.accentForeground, colors.accent)).toBeGreaterThanOrEqual(4.5);
    }
  }
});
