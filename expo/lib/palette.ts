// Builds a whole app palette from three picked colors. Pure math, no react-native, so `bun test` can run it.

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  accent: string;
  accentForeground: string;
};

export type ThemePair = { light: ThemeColors; dark: ThemeColors };

/** What the person picks: the main color, a second color for marks, and the color the ground is tinted with. */
export type ThemeSeed = { primary: string; accent: string; ground: string };

type Hsl = { h: number; s: number; l: number };

export function hexToHsl(hex: string): Hsl {
  const value = parseInt(hex.slice(1), 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const part = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v + m)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel((value >> 16) & 255) + 0.7152 * channel((value >> 8) & 255) + 0.0722 * channel(value & 255);
}

/** WCAG contrast ratio between two hex colors. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Moves a color lighter or darker, keeping its hue, until it reads on `ground`. */
function readable(hex: string, ground: string, lighter: boolean): string {
  const hsl = hexToHsl(hex);
  let out = hex;
  for (let i = 0; i < 40 && contrast(out, ground) < 4.5; i++) {
    hsl.l = Math.min(1, Math.max(0, hsl.l + (lighter ? 0.025 : -0.025)));
    out = hslToHex(hsl);
  }
  return out;
}

/** White or a near-black in the color's own hue, whichever reads better on it. */
function inkOn(hex: string): string {
  const dark = hslToHex({ h: hexToHsl(hex).h, s: 0.6, l: 0.06 });
  return contrast("#ffffff", hex) >= contrast(dark, hex) ? "#ffffff" : dark;
}

export function buildTheme(seed: ThemeSeed): ThemePair {
  const ground = hexToHsl(seed.ground);
  const h = ground.h;
  const s = Math.min(ground.s, 0.6);
  const tone = (sat: number, l: number) => hslToHex({ h, s: s * sat, l });

  const darkGround = tone(0.9, 0.06);
  const darkPrimary = readable(seed.primary, darkGround, true);
  const darkAccent = readable(seed.accent, darkGround, true);
  const dark: ThemeColors = {
    background: darkGround,
    foreground: tone(0.5, 0.96),
    card: tone(0.8, 0.11),
    cardForeground: tone(0.5, 0.96),
    primary: darkPrimary,
    primaryForeground: inkOn(darkPrimary),
    secondary: tone(0.7, 0.17),
    secondaryForeground: tone(0.5, 0.96),
    muted: tone(0.7, 0.17),
    mutedForeground: tone(0.35, 0.74),
    destructive: "#ff6a5e",
    destructiveForeground: "#1f0400",
    border: tone(0.6, 0.23),
    input: tone(0.7, 0.17),
    accent: darkAccent,
    accentForeground: inkOn(darkAccent),
  };

  const lightGround = tone(0.9, 0.98);
  const lightPrimary = readable(seed.primary, lightGround, false);
  const lightAccent = readable(seed.accent, lightGround, false);
  const light: ThemeColors = {
    background: lightGround,
    foreground: tone(0.8, 0.1),
    card: "#ffffff",
    cardForeground: tone(0.8, 0.1),
    primary: lightPrimary,
    primaryForeground: inkOn(lightPrimary),
    secondary: tone(0.7, 0.93),
    secondaryForeground: tone(0.8, 0.1),
    muted: tone(0.7, 0.93),
    mutedForeground: tone(0.3, 0.36),
    destructive: "#c8101f",
    destructiveForeground: "#ffffff",
    border: tone(0.6, 0.89),
    input: tone(0.7, 0.93),
    accent: lightAccent,
    accentForeground: inkOn(lightAccent),
  };

  return { light, dark };
}

/** Ready-made color sets beside the three named themes. */
export const COLOR_SETS: { id: string; name: string; seed: ThemeSeed }[] = [
  { id: "set-sunset", name: "Sunset", seed: { primary: "#ff6b35", accent: "#ffd23f", ground: "#5a189a" } },
  { id: "set-ocean", name: "Deep Ocean", seed: { primary: "#00b4d8", accent: "#90f1ef", ground: "#03045e" } },
  { id: "set-bubblegum", name: "Bubblegum", seed: { primary: "#ff5fa2", accent: "#7afcff", ground: "#3a0ca3" } },
  { id: "set-lime", name: "Lime Soda", seed: { primary: "#b5e300", accent: "#ff4d6d", ground: "#2d6a4f" } },
  { id: "set-lava", name: "Lava", seed: { primary: "#ff3b30", accent: "#ffb703", ground: "#7f1d1d" } },
  { id: "set-grape", name: "Grape Soda", seed: { primary: "#9b5de5", accent: "#00f5d4", ground: "#3c096c" } },
  { id: "set-arctic", name: "Arctic", seed: { primary: "#4cc9f0", accent: "#f72585", ground: "#1d3557" } },
  { id: "set-gold", name: "Gold Rush", seed: { primary: "#f5b700", accent: "#e8e8e8", ground: "#3d3d3d" } },
];

/** The swatches offered for each of the three picked colors. */
export const SWATCHES = [
  "#ff3b30", "#ff6b35", "#ff9f1c", "#f5b700", "#b5e300", "#39e58c", "#00c2a8",
  "#00b4d8", "#3d7bff", "#6c5ce7", "#9b5de5", "#d63af9", "#ff3d9a", "#8d99ae",
];

/** Three colors that go together, from one random hue. `random` is injectable so a test can pin it. */
export function randomSeed(random: () => number = Math.random): ThemeSeed {
  const h = Math.floor(random() * 360);
  const step = random() < 0.5 ? 150 : 210;
  return {
    primary: hslToHex({ h, s: 0.95, l: 0.58 }),
    accent: hslToHex({ h: (h + step) % 360, s: 0.9, l: 0.62 }),
    ground: hslToHex({ h: (h + 300) % 360, s: 0.6, l: 0.3 }),
  };
}
