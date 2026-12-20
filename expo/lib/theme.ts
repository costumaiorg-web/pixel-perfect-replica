import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { useSyncExternalStore } from "react";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

import { buildTheme, COLOR_SETS, type ThemeColors, type ThemePair, type ThemeSeed } from "./palette";

export { innerRadius, radius } from "./radius";

// MemeNova's idea: a cinema marquee at night showing meme captions. Deep violet-black ground, neon sign pink for the
// one action, projector cyan for marks, captions in Anton (the Impact of the open web), and everything arrives with a slam.

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

/** The caption face: every title, row heading and the query slam. */
export const displayFont = "Anton_400Regular";
/** Anton has no Hebrew letters; Secular One carries the same weight for Hebrew captions. */
export const hebrewDisplayFont = "SecularOne_400Regular";
const HEBREW = /[\u0590-\u05FF]/;
export function isHebrew(text: string): boolean {
  return HEBREW.test(text);
}
export function displayFontFor(text: string): string {
  return isHebrew(text) ? hebrewDisplayFont : displayFont;
}

export type { ThemeColors, ThemePair, ThemeSeed };

export type ColorScheme = "light" | "dark";

type ThemeDefinition = { name: string; light: ThemeColors; dark: ThemeColors };

// Each theme is a made thing with lettering: a neon marquee, a printed comic page, a bank vault door.
export const themes = {
  cinema: {
    name: "Cinema Neon",
    light: {
      background: "#fbf9ff",
      foreground: "#150c26",
      card: "#ffffff",
      cardForeground: "#150c26",
      primary: "#c4126f",
      primaryForeground: "#ffffff",
      secondary: "#ece6f7",
      secondaryForeground: "#150c26",
      muted: "#ece6f7",
      mutedForeground: "#5f5578",
      destructive: "#c8101f",
      destructiveForeground: "#ffffff",
      border: "#e1d9ef",
      input: "#ece6f7",
      accent: "#0a7286",
      accentForeground: "#ffffff",
    },
    dark: {
      background: "#0b0714",
      foreground: "#f6f1ff",
      card: "#171026",
      cardForeground: "#f6f1ff",
      primary: "#ff3d9a",
      primaryForeground: "#1a0312",
      secondary: "#241a3a",
      secondaryForeground: "#f6f1ff",
      muted: "#241a3a",
      mutedForeground: "#b0a6ca",
      destructive: "#ff6a5e",
      destructiveForeground: "#1f0400",
      border: "#2e2447",
      input: "#241a3a",
      accent: "#3de8ff",
      accentForeground: "#001a1f",
    },
  },
  comic: {
    name: "Comic Print",
    light: {
      background: "#ffe14a",
      foreground: "#16130a",
      card: "#fffdf2",
      cardForeground: "#16130a",
      primary: "#d4002a",
      primaryForeground: "#ffffff",
      secondary: "#f4cf2e",
      secondaryForeground: "#16130a",
      muted: "#f4cf2e",
      mutedForeground: "#4d4000",
      destructive: "#a1001c",
      destructiveForeground: "#ffffff",
      border: "#e6c22a",
      input: "#fff3a6",
      accent: "#1247b8",
      accentForeground: "#ffffff",
    },
    dark: {
      background: "#15130a",
      foreground: "#fff3b8",
      card: "#221f10",
      cardForeground: "#fff3b8",
      primary: "#ffd400",
      primaryForeground: "#1a1500",
      secondary: "#2e2a16",
      secondaryForeground: "#fff3b8",
      muted: "#2e2a16",
      mutedForeground: "#bdb283",
      destructive: "#ff6b5e",
      destructiveForeground: "#1f0400",
      border: "#3a3520",
      input: "#2e2a16",
      accent: "#ff6278",
      accentForeground: "#1f0006",
    },
  },
  vault: {
    name: "Meme Vault",
    light: {
      background: "#f4faf6",
      foreground: "#06231a",
      card: "#ffffff",
      cardForeground: "#06231a",
      primary: "#0b7a45",
      primaryForeground: "#ffffff",
      secondary: "#dfeee6",
      secondaryForeground: "#06231a",
      muted: "#dfeee6",
      mutedForeground: "#44645a",
      destructive: "#c8101f",
      destructiveForeground: "#ffffff",
      border: "#d3e6db",
      input: "#dfeee6",
      accent: "#7a5600",
      accentForeground: "#ffffff",
    },
    dark: {
      background: "#07130f",
      foreground: "#e9fff4",
      card: "#0f211a",
      cardForeground: "#e9fff4",
      primary: "#39e58c",
      primaryForeground: "#02160b",
      secondary: "#173026",
      secondaryForeground: "#e9fff4",
      muted: "#173026",
      mutedForeground: "#93b8a7",
      destructive: "#ff6a5e",
      destructiveForeground: "#1f0400",
      border: "#1f3d31",
      input: "#173026",
      accent: "#f5c542",
      accentForeground: "#1a1200",
    },
  },
} as const satisfies Record<string, ThemeDefinition>;

export type ThemeId = keyof typeof themes;
export const themeIds = Object.keys(themes) as ThemeId[];

// Hex mirror of the RGB channels in global.css (the Cinema Neon theme); the other themes replace them at the root.
export const palette = { light: themes.cinema.light, dark: themes.cinema.dark } as const;

/** The colors for a saved choice: a named theme, a ready-made set, or the person's own three colors. */
export function themeFor(id: string, custom: ThemeSeed): ThemePair {
  if (id in themes) return themes[id as ThemeId];
  const set = COLOR_SETS.find((entry) => entry.id === id);
  return buildTheme(set ? set.seed : custom);
}

let currentPair: ThemePair = themes.cinema;
const themeListeners = new Set<() => void>();

export function setActiveTheme(pair: ThemePair) {
  currentPair = pair;
  for (const notify of themeListeners) notify();
}

function subscribeTheme(notify: () => void) {
  themeListeners.add(notify);
  return () => {
    themeListeners.delete(notify);
  };
}
const readTheme = () => currentPair;

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  const pair = useSyncExternalStore(subscribeTheme, readTheme, readTheme);
  return pair[useAppColorScheme()];
}

const tokenNames: Record<keyof ThemeColors, string> = {
  background: "--background",
  foreground: "--foreground",
  card: "--card",
  cardForeground: "--card-foreground",
  primary: "--primary",
  primaryForeground: "--primary-foreground",
  secondary: "--secondary",
  secondaryForeground: "--secondary-foreground",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  destructive: "--destructive",
  destructiveForeground: "--destructive-foreground",
  border: "--border",
  input: "--input",
  accent: "--accent",
  accentForeground: "--accent-foreground",
};

function channels(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

/** The theme's colors as the CSS variables the semantic classes read; pass to NativeWind's `vars()` at the root. */
export function themeVariables(colors: ThemeColors): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(tokenNames) as (keyof ThemeColors)[]) {
    out[tokenNames[key]] = channels(colors[key]);
  }
  return out;
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(colors: ThemeColors, base: Theme): Theme {
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.background,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme(palette.light, DefaultTheme),
  dark: navigationTheme(palette.dark, DarkTheme),
};

export function useNavigationTheme(): Theme {
  const scheme = useAppColorScheme();
  const colors = useThemeColors();
  return navigationTheme(colors, scheme === "dark" ? DarkTheme : DefaultTheme);
}
