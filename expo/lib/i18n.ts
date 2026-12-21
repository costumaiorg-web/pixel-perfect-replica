import { useCallback } from "react";

import { he } from "./i18n-he";
import { useStore } from "./store";

export type Language = "system" | "he" | "en";
export type Lang = "he" | "en";

function systemLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    return locale.startsWith("he") || locale.startsWith("iw") ? "he" : "en";
  } catch {
    return "en";
  }
}

export function resolveLang(choice: Language): Lang {
  return choice === "system" ? systemLang() : choice;
}

/** The English text is the key; Hebrew comes from the dictionary, and a missing entry stays English. */
export function translate(lang: Lang, text: string, values?: Record<string, string | number>): string {
  let out = lang === "he" ? (he[text] ?? text) : text;
  if (values) for (const [key, value] of Object.entries(values)) out = out.split(`{${key}}`).join(String(value));
  return out;
}

export function useLang(): Lang {
  return resolveLang(useStore((state) => state.settings.language));
}

export type Translate = (text: string, values?: Record<string, string | number>) => string;

export function useT(): Translate {
  const lang = useLang();
  return useCallback((text, values) => translate(lang, text, values), [lang]);
}
