// Pure search logic shared by every provider: query expansion, de-duplication and ranking.
import { ENGLISH_TERMS, HEBREW_TERMS, MISSPELLINGS } from "./dictionary";

export type MemeType = "image" | "cutout" | "gif";
export type MemeMatch = "exact" | "related" | "fallback";
export type SearchFilterName =
  | "all"
  | "templates"
  | "images"
  | "cutouts"
  | "stickers"
  | "gifs"
  | "hebrew"
  | "reactions";

export interface MemeAssetData {
  id: string;
  title: string;
  type: MemeType;
  imageUrl: string;
  thumbUrl: string;
  downloadUrl: string;
  width: number;
  height: number;
  sourceName: string;
  sourceUrl: string;
  licenseOrAttribution: string;
  creator: string | null;
  lang: "en" | "he";
  tags: string[];
  /** How the picture relates to the search: a direct hit, a related term, or a labeled idea. */
  match?: MemeMatch;
}

const HEBREW = /[\u0590-\u05FF]/;

export function isHebrew(text: string): boolean {
  return HEBREW.test(text);
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u05F3\u05F4'’"]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

function normalizeKey(key: string): string {
  return tokenize(key).join(" ");
}

let hebrewIndex: Map<string, string[]> | null = null;
function hebrewLookup(): Map<string, string[]> {
  if (!hebrewIndex) {
    hebrewIndex = new Map();
    for (const [key, value] of Object.entries(HEBREW_TERMS)) hebrewIndex.set(normalizeKey(key), value.split("|"));
  }
  return hebrewIndex;
}

// One-letter Hebrew prefixes: the, and, in, to, from, that, like.
const HEBREW_PREFIXES = ["ה", "ו", "ב", "ל", "מ", "ש", "כ"];

function lookupHebrew(phrase: string): string[] | undefined {
  const index = hebrewLookup();
  const direct = index.get(phrase);
  if (direct) return direct;
  if (!phrase.includes(" ") && phrase.length >= 3 && HEBREW_PREFIXES.includes(phrase.charAt(0))) {
    return index.get(phrase.slice(1));
  }
  return undefined;
}

function lookupEnglish(token: string): string[] | undefined {
  const direct = ENGLISH_TERMS[token];
  if (direct) return direct.split("|");
  // Plural forms: cats, puppies, bosses.
  const singular = token.endsWith("ies")
    ? `${token.slice(0, -3)}y`
    : token.endsWith("es")
      ? token.slice(0, -2)
      : token.endsWith("s")
        ? token.slice(0, -1)
        : "";
  const viaSingular = singular ? ENGLISH_TERMS[singular] : undefined;
  return viaSingular ? [singular, ...viaSingular.split("|")] : undefined;
}

export interface ExpandedQuery {
  /** The query as typed. */
  original: string;
  /** English version of the query for catalogs that are tagged in English. */
  english: string;
  lang: "en" | "he";
  /** Related English searches (synonyms, meme phrasings) run in the background, closest first. */
  alternates: string[];
}

const MAX_ALTERNATES = 6;

/** The query as typed, an English version, and the related searches that widen it. */
export function expandQuery(query: string): ExpandedQuery {
  const original = query.trim().replace(/\s+/g, " ");
  const tokens = tokenize(original);
  // Each part of the query: its closest English term and the related ones.
  const parts: { primary: string; related: string[] }[] = [];

  if (isHebrew(original)) {
    let i = 0;
    while (i < tokens.length) {
      let matched = false;
      for (let span = Math.min(3, tokens.length - i); span >= 1; span--) {
        const found = lookupHebrew(tokens.slice(i, i + span).join(" "));
        if (found && found[0]) {
          parts.push({ primary: found[0], related: found.slice(1) });
          i += span;
          matched = true;
          break;
        }
      }
      if (matched) continue;
      const token = tokens[i] ?? "";
      if (!isHebrew(token)) parts.push({ primary: token, related: lookupEnglish(token) ?? [] });
      i += 1;
    }
  } else {
    for (const raw of tokens) {
      const token = MISSPELLINGS[raw] ?? raw;
      parts.push({ primary: token, related: lookupEnglish(token) ?? [] });
    }
  }

  const english = isHebrew(original)
    ? parts.map((part) => part.primary).join(" ")
    : parts.some((part, index) => part.primary !== tokens[index])
      ? parts.map((part) => part.primary).join(" ")
      : original;

  // One alternate per related term, swapping it in for its part; round-robin so every part widens.
  const alternates: string[] = [];
  const seen = new Set([english.toLowerCase()]);
  const longest = Math.max(0, ...parts.map((part) => part.related.length));
  for (let depth = 0; depth < longest && alternates.length < MAX_ALTERNATES; depth++) {
    for (let index = 0; index < parts.length && alternates.length < MAX_ALTERNATES; index++) {
      const related = parts[index]?.related[depth];
      if (!related) continue;
      const alternate = parts.map((part, at) => (at === index ? related : part.primary)).join(" ");
      if (seen.has(alternate.toLowerCase())) continue;
      seen.add(alternate.toLowerCase());
      alternates.push(alternate);
    }
  }

  return { original, english, lang: isHebrew(original) ? "he" : "en", alternates };
}

function urlKey(url: string): string {
  return url
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[?#].*$/, "");
}

/**
 * Drops repeats of the same picture: by address, by the page it came from, then by title and size.
 * Perceptual hashing needs the decoded pixels, so it belongs to an indexing worker, not to a live search.
 */
export function dedupe<T extends MemeAssetData>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const keys = [`i:${item.id}`, `u:${urlKey(item.imageUrl)}`];
    if (item.sourceUrl) keys.push(`s:${urlKey(item.sourceUrl)}`);
    const title = tokenize(item.title).join(" ");
    if (title.length > 3 && item.width > 0 && item.height > 0) keys.push(`t:${title}:${item.width}x${item.height}`);
    // The same template listed by two catalogs.
    if (title.length > 5 && item.tags.includes("template")) keys.push(`tpl:${title}`);
    if (keys.some((key) => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    out.push(item);
  }
  return out;
}

const TYPE_WEIGHT: Record<MemeType, number> = { image: 100, cutout: 60, gif: 30 };
const MATCH_WEIGHT: Record<MemeMatch, number> = { exact: 300, related: 150, fallback: 0 };

function crispness(item: MemeAssetData): number {
  const short = Math.min(item.width, item.height);
  if (short <= 0) return 5;
  if (short >= 600) return 20;
  if (short >= 400) return 12;
  if (short >= 250) return 5;
  return 0;
}

function relevance(item: MemeAssetData, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const haystack = `${item.title} ${item.tags.join(" ")}`.toLowerCase();
  const hits = tokens.filter((token) => haystack.includes(token)).length;
  return (hits / tokens.length) * 40;
}

export function score(item: MemeAssetData, query: string): number {
  return (
    (item.match ? MATCH_WEIGHT[item.match] : 0) +
    TYPE_WEIGHT[item.type] +
    crispness(item) +
    relevance(item, tokenize(query)) +
    (item.tags.includes("template") ? 6 : 0)
  );
}

/**
 * Direct hits first, then related terms, then labeled ideas. Inside each: crisp static pictures,
 * then cutouts, then GIFs, with the closest match leading.
 */
export function rank<T extends MemeAssetData>(items: T[], query: string): T[] {
  return items
    .map((item, index) => ({ item, index, value: score(item, query) }))
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .map((entry) => entry.item);
}

const BLOCKED_WORDS = ["nsfw", "nude", "nudity", "porn", "sex", "erotic", "penis", "vagina", "naked", "gore", "swastika"];

export function isSafe(item: MemeAssetData): boolean {
  const text = `${item.title} ${item.tags.join(" ")}`.toLowerCase();
  return !BLOCKED_WORDS.some((word) => text.includes(word));
}

/** Transparent or flat pictures that make a sticker without much cutting. */
export function isStickerReady(item: MemeAssetData): boolean {
  if (item.type === "cutout") return true;
  const url = item.imageUrl.toLowerCase().replace(/[?#].*$/, "");
  return item.type === "image" && (url.endsWith(".png") || url.endsWith(".svg"));
}

export function applyFilter<T extends MemeAssetData>(items: T[], filter: SearchFilterName): T[] {
  if (filter === "templates") return items.filter((item) => item.tags.includes("template"));
  if (filter === "images") return items.filter((item) => item.type === "image");
  if (filter === "cutouts") return items.filter((item) => item.type === "cutout");
  if (filter === "stickers") return items.filter(isStickerReady);
  if (filter === "gifs") return items.filter((item) => item.type === "gif");
  if (filter === "hebrew") return items.filter((item) => item.lang === "he");
  return items;
}

/** Minimum pictures a search should show before ideas are added below the hits. */
export const RICH_FEED_MIN = 10;
