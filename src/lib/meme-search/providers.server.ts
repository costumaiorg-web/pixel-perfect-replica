// Provider adapters for the unified search. Each one talks to a public, documented API and keeps the
// source, the link back and the license on every item. No scraping, no closed platforms.
import {
  applyFilter,
  dedupe,
  expandQuery,
  isHebrew,
  isSafe,
  rank,
  RICH_FEED_MIN,
  tokenize,
  type MemeAssetData,
  type MemeMatch,
  type MemeType,
  type SearchFilterName,
} from "./rank";

export interface ProviderQuery {
  /** The query as typed; empty for the trending view. */
  query: string;
  /** English version of the query for catalogs tagged in English. */
  english: string;
  lang: "en" | "he";
  type: SearchFilterName;
  cursor: number;
  /** Related English searches. Catalogs kept in memory match them too and mark those hits "related". */
  related?: string[];
}

export interface ProviderAdapter {
  name: string;
  search(query: ProviderQuery): Promise<MemeAssetData[]>;
}

const USER_AGENT = "MemeNova/1.0 (meme search app; contact via app legal screen)";
const PAGE_SIZE = 20;

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return response.json();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const CUTOUT_HINT = /transparent|cutout|cut-out|sticker|emoji|no background|icon|clipart|silhouette/i;

function classify(mime: string, url: string, title: string): MemeType {
  const lower = url.toLowerCase();
  if (mime === "image/gif" || lower.endsWith(".gif")) return "gif";
  if (mime === "image/svg+xml" || lower.endsWith(".svg")) return "cutout";
  if ((mime === "image/png" || lower.endsWith(".png")) && CUTOUT_HINT.test(title)) return "cutout";
  return "image";
}

// ---------------------------------------------------------------- Imgflip: community meme templates

interface ImgflipTemplate {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
}
let imgflipCache: { at: number; templates: ImgflipTemplate[] } | null = null;

async function imgflipTemplates(): Promise<ImgflipTemplate[]> {
  if (imgflipCache && Date.now() - imgflipCache.at < 60 * 60 * 1000) return imgflipCache.templates;
  const body = asRecord(await getJson("https://api.imgflip.com/get_memes"));
  const memes = asRecord(body["data"])["memes"];
  const templates = (Array.isArray(memes) ? memes : []).map((entry) => {
    const meme = asRecord(entry);
    return {
      id: asString(meme["id"]),
      name: asString(meme["name"]),
      url: asString(meme["url"]),
      width: asNumber(meme["width"]),
      height: asNumber(meme["height"]),
    };
  });
  imgflipCache = { at: Date.now(), templates };
  return templates;
}

const NOISE = new Set(["meme", "memes", "reaction", "the", "a", "an", "of", "and", "to", "in", "is", "it"]);

function meaningful(text: string): string[] {
  return tokenize(text).filter((token) => !NOISE.has(token) && token.length > 1);
}

/** How a template relates to the search: every word of the query, any word of it, or a related term. */
function templateMatch(haystack: string, query: ProviderQuery): MemeMatch | null {
  const tokens = meaningful(query.english);
  if (tokens.length === 0) return "exact";
  const words = new Set(tokenize(haystack));
  const has = (token: string) => words.has(token) || (token.length >= 4 && haystack.includes(token));
  if (tokens.every(has)) return "exact";
  for (const alternate of query.related ?? []) {
    const alternateTokens = meaningful(alternate);
    if (alternateTokens.length > 0 && alternateTokens.every(has)) return "related";
  }
  if (tokens.some(has)) return "related";
  return null;
}

function page<T>(items: T[], cursor: number): T[] {
  return items.slice(cursor * PAGE_SIZE, (cursor + 1) * PAGE_SIZE);
}

const TEMPLATE_FILTERS: SearchFilterName[] = ["all", "templates", "images", "stickers", "reactions"];

function imgflipAsset(template: ImgflipTemplate, match: MemeMatch): MemeAssetData {
  return {
    id: `imgflip:${template.id}`,
    title: template.name,
    type: "image",
    imageUrl: template.url,
    thumbUrl: template.url,
    downloadUrl: template.url,
    width: template.width,
    height: template.height,
    sourceName: "Imgflip",
    sourceUrl: `https://imgflip.com/memegenerator/${template.id}`,
    licenseOrAttribution: "Meme template listed by Imgflip. The original picture may belong to its creator.",
    creator: null,
    lang: "en",
    tags: ["meme", "template"],
    match,
  };
}

export const imgflip: ProviderAdapter = {
  name: "Imgflip",
  async search(query) {
    if (!TEMPLATE_FILTERS.includes(query.type)) return [];
    const templates = await imgflipTemplates();
    const matched: MemeAssetData[] = [];
    for (const template of templates) {
      const match = templateMatch(template.name.toLowerCase(), query);
      if (match) matched.push(imgflipAsset(template, match));
    }
    matched.sort((a, b) => (a.match === b.match ? 0 : a.match === "exact" ? -1 : 1));
    return page(matched, query.cursor);
  },
};

// ---------------------------------------------------------------- Memegen: open-source template catalog with keywords

interface MemegenTemplate {
  id: string;
  name: string;
  blank: string;
  source: string;
  keywords: string[];
}
let memegenCache: { at: number; templates: MemegenTemplate[] } | null = null;

async function memegenTemplates(): Promise<MemegenTemplate[]> {
  if (memegenCache && Date.now() - memegenCache.at < 6 * 60 * 60 * 1000) return memegenCache.templates;
  const body = await getJson("https://api.memegen.link/templates");
  const templates = (Array.isArray(body) ? body : [])
    .map((entry) => {
      const item = asRecord(entry);
      return {
        id: asString(item["id"]),
        name: asString(item["name"]),
        blank: asString(item["blank"]),
        source: asString(item["source"]),
        keywords: (Array.isArray(item["keywords"]) ? item["keywords"] : []).map(asString).filter((word) => word.length > 0),
      };
    })
    .filter((template) => template.id.length > 0 && template.blank.startsWith("https://api.memegen.link/"));
  memegenCache = { at: Date.now(), templates };
  return templates;
}

function memegenAsset(template: MemegenTemplate, match: MemeMatch): MemeAssetData {
  return {
    id: `memegen:${template.id}`,
    title: template.name,
    type: "image",
    imageUrl: template.blank,
    thumbUrl: `${template.blank}?width=400`,
    downloadUrl: template.blank,
    width: 0,
    height: 0,
    sourceName: "Memegen.link",
    sourceUrl: template.source || `https://api.memegen.link/templates/${template.id}`,
    licenseOrAttribution: "Meme template listed by Memegen.link, an open-source catalog. The original picture may belong to its creator.",
    creator: null,
    lang: "en",
    tags: ["meme", "template", ...template.keywords.slice(0, 8)],
    match,
  };
}

export const memegen: ProviderAdapter = {
  name: "Memegen.link",
  async search(query) {
    if (!TEMPLATE_FILTERS.includes(query.type)) return [];
    const templates = await memegenTemplates();
    const matched: MemeAssetData[] = [];
    for (const template of templates) {
      const match = templateMatch(`${template.name} ${template.keywords.join(" ")}`.toLowerCase(), query);
      if (match) matched.push(memegenAsset(template, match));
    }
    matched.sort((a, b) => (a.match === b.match ? 0 : a.match === "exact" ? -1 : 1));
    return page(matched, query.cursor);
  },
};

// ---------------------------------------------------------------- Openverse: openly licensed pictures

export const openverse: ProviderAdapter = {
  name: "Openverse",
  async search({ english, type, cursor }) {
    if (type === "hebrew") return [];
    const base = english || (type === "reactions" ? "funny face" : "meme");
    if (type === "templates") return [];
    const terms =
      type === "reactions" ? `${base} reaction` : type === "cutouts" || type === "stickers" ? `${base} sticker` : base;
    const params = new URLSearchParams({
      q: terms,
      page_size: String(PAGE_SIZE),
      page: String(cursor + 1),
      mature: "false",
    });
    if (type === "cutouts" || type === "stickers") params.set("extension", "png");
    if (type === "gifs") params.set("extension", "gif");
    const body = asRecord(await getJson(`https://api.openverse.org/v1/images/?${params.toString()}`));
    const results = Array.isArray(body["results"]) ? body["results"] : [];
    return results.map((entry) => {
      const item = asRecord(entry);
      const id = asString(item["id"]);
      const url = asString(item["url"]);
      const title = asString(item["title"]) || "Untitled";
      const license = asString(item["license"]).toUpperCase();
      const version = asString(item["license_version"]);
      const creator = asString(item["creator"]) || null;
      const tags = (Array.isArray(item["tags"]) ? item["tags"] : [])
        .map((tag) => asString(asRecord(tag)["name"]))
        .filter((tag) => tag.length > 0)
        .slice(0, 12);
      const kind = classify(asString(item["filetype"]) === "gif" ? "image/gif" : "", url, `${title} ${tags.join(" ")}`);
      const thumb = asString(item["thumbnail"]) || url;
      return {
        id: `openverse:${id}`,
        title,
        type: type === "cutouts" && kind === "image" && url.toLowerCase().endsWith(".png") ? ("cutout" as const) : kind,
        match: "exact" as const,
        imageUrl: url,
        thumbUrl: thumb,
        downloadUrl: thumb,
        width: asNumber(item["width"]),
        height: asNumber(item["height"]),
        sourceName: `Openverse (${asString(item["source"]) || "open catalog"})`,
        sourceUrl: asString(item["foreign_landing_url"]) || `https://openverse.org/image/${id}`,
        licenseOrAttribution: `${license === "CC0" || license === "PDM" ? license : `CC ${license}`} ${version}`.trim() +
          (creator ? `, by ${creator}` : ""),
        creator,
        lang: isHebrew(title) ? ("he" as const) : ("en" as const),
        tags,
      };
    });
  },
};

// ---------------------------------------------------------------- Wikimedia Commons: free media, Hebrew included

export const wikimedia: ProviderAdapter = {
  name: "Wikimedia Commons",
  async search({ query, english, lang, type, cursor }) {
    if (type === "templates") return [];
    const typed = type === "hebrew" || lang === "he" ? query || "הומור" : english;
    const base = typed || (type === "reactions" ? "facial expression" : "internet meme");
    const terms =
      type === "cutouts" || type === "stickers"
        ? `${base} transparent filemime:image/png`
        : type === "gifs"
          ? `${base} filemime:image/gif`
          : type === "reactions"
          ? `${base} reaction`
          : `${base} filetype:bitmap|drawing`;
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      generator: "search",
      gsrsearch: terms,
      gsrnamespace: "6",
      gsrlimit: String(PAGE_SIZE),
      gsroffset: String(cursor * PAGE_SIZE),
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "800",
      iiextmetadatafilter: "LicenseShortName|Artist",
    });
    const body = asRecord(await getJson(`https://commons.wikimedia.org/w/api.php?${params.toString()}`));
    if (body["error"]) throw new Error("Wikimedia Commons search is busy");
    const pages = Object.values(asRecord(asRecord(body["query"])["pages"]))
      .map(asRecord)
      .sort((a, b) => asNumber(a["index"]) - asNumber(b["index"]));
    const out: MemeAssetData[] = [];
    for (const page of pages) {
      const info = asRecord((Array.isArray(page["imageinfo"]) ? page["imageinfo"] : [])[0]);
      const url = asString(info["url"]);
      const mime = asString(info["mime"]);
      if (!url || !mime.startsWith("image/") || mime === "image/tiff" || mime === "image/vnd.djvu") continue;
      const title = asString(page["title"])
        .replace(/^File:/, "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/_/g, " ");
      const meta = asRecord(info["extmetadata"]);
      const license = asString(asRecord(meta["LicenseShortName"])["value"]) || "See source for license";
      const creator = stripHtml(asString(asRecord(meta["Artist"])["value"])).slice(0, 80) || null;
      const thumb = asString(info["thumburl"]) || url;
      const kind = classify(mime, url, title);
      out.push({
        id: `commons:${asNumber(page["pageid"])}`,
        title,
        type: type === "cutouts" && mime === "image/png" ? "cutout" : kind,
        // GIFs keep their animation only at full size.
        imageUrl: kind === "gif" ? url : thumb,
        thumbUrl: thumb,
        downloadUrl: kind === "gif" ? url : thumb,
        width: asNumber(info["width"]),
        height: asNumber(info["height"]),
        sourceName: "Wikimedia Commons",
        sourceUrl: asString(info["descriptionurl"]) || url,
        licenseOrAttribution: creator ? `${license}, by ${creator}` : license,
        creator,
        lang: isHebrew(title) ? "he" : "en",
        tags: [],
        match: "exact",
      });
    }
    return out;
  },
};

export const providers: ProviderAdapter[] = [imgflip, memegen, openverse, wikimedia];

// ---------------------------------------------------------------- Aggregator

export interface AggregatedSearch {
  query: string;
  items: MemeAssetData[];
  nextCursor: number | null;
  expanded: string[];
  sources: { name: string; ok: boolean; count: number }[];
}

// Each server instance keeps recent answers for ten minutes. A shared cache store can replace this map
// behind the same two functions when traffic needs it.
const CACHE_TTL = 10 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; value: AggregatedSearch }>();

function readCache(key: string): AggregatedSearch | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function writeCache(key: string, value: AggregatedSearch): void {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), value });
}

/** One provider's results in turn, so no single source fills the first screen. */
function interleave(lists: MemeAssetData[][]): MemeAssetData[] {
  const out: MemeAssetData[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const item = list[i];
      if (item) out.push(item);
    }
  }
  return out;
}

/** How many related searches reach the network catalogs per request. */
const RELATED_SEARCHES = 2;

/**
 * Popular templates and reaction pictures for when a search has few hits. They are marked "fallback",
 * so the app shows them under their own heading and never as a match.
 */
async function fallbackIdeas(
  filter: SearchFilterName,
  english: string,
  cursor: number,
  adapters: ProviderAdapter[],
): Promise<MemeAssetData[]> {
  if (filter === "hebrew") return [];
  // The mood of the search steers the ideas where it is known; otherwise the popular templates lead.
  const mood = filter === "gifs" ? "funny reaction" : filter === "cutouts" || filter === "stickers" ? "emoji face" : "";
  const query: ProviderQuery = { query: "", english: mood, lang: "en", type: filter, cursor };
  const settled = await Promise.allSettled(
    adapters.filter((adapter) => adapter.name !== "Wikimedia Commons").map((adapter) => adapter.search(query)),
  );
  const lists = settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  void english;
  return interleave(lists).map((item) => ({ ...item, match: "fallback" as const }));
}

export async function aggregateSearch(
  rawQuery: string,
  filter: SearchFilterName,
  cursor: number,
  adapters: ProviderAdapter[] = providers,
): Promise<AggregatedSearch> {
  const { original, english, lang, alternates } = expandQuery(rawQuery);
  const key = `${original.toLowerCase()}|${filter}|${cursor}`;
  const cached = readCache(key);
  if (cached) return cached;

  const searching = original.length > 0;
  const providerQuery: ProviderQuery = { query: original, english, lang, type: filter, cursor, related: alternates };
  // The network catalogs also run the closest related searches; the in-memory ones match them locally.
  const relatedQueries = searching && filter !== "hebrew" ? alternates.slice(0, RELATED_SEARCHES) : [];
  const network = adapters.filter((adapter) => adapter.name === "Openverse");

  const [settled, relatedSettled] = await Promise.all([
    Promise.allSettled(adapters.map((adapter) => adapter.search(providerQuery))),
    Promise.allSettled(
      relatedQueries.flatMap((alternate) =>
        network.map((adapter) =>
          adapter.search({ query: alternate, english: alternate, lang: "en", type: filter, cursor }),
        ),
      ),
    ),
  ]);

  const lists: MemeAssetData[][] = [];
  let fullPage = false;
  const sources = settled.map((result, index) => {
    const name = adapters[index]?.name ?? "Source";
    if (result.status === "rejected") {
      console.error(`${name} search failed:`, result.reason);
      return { name, ok: false, count: 0 };
    }
    if (result.value.length >= PAGE_SIZE) fullPage = true;
    lists.push(result.value.map((item) => ({ ...item, match: searching ? (item.match ?? "exact") : "exact" })));
    return { name, ok: true, count: result.value.length };
  });
  for (const result of relatedSettled) {
    if (result.status !== "fulfilled") continue;
    if (result.value.length >= PAGE_SIZE) fullPage = true;
    lists.push(result.value.map((item) => ({ ...item, match: "related" as const })));
  }

  let merged = applyFilter(dedupe(interleave(lists)).filter(isSafe), filter);
  const hits = merged.length;

  // Never a dead end: when the first page is thin, popular ideas follow the hits under their own label.
  if (searching && cursor === 0 && merged.length < RICH_FEED_MIN) {
    const ideas = await fallbackIdeas(filter, english, 0, adapters).catch(() => []);
    merged = applyFilter(dedupe([...merged, ...ideas]).filter(isSafe), filter).slice(0, Math.max(hits, 0) + 24);
  }

  const value: AggregatedSearch = {
    query: original,
    items: rank(merged, english || original),
    nextCursor: (fullPage || hits >= 8) && cursor < 10 ? cursor + 1 : null,
    expanded: searching ? [...(lang === "he" && english ? [english] : []), ...alternates.slice(0, RELATED_SEARCHES)] : [],
    sources,
  };
  if (sources.some((source) => source.ok)) writeCache(key, value);
  return value;
}

// ---------------------------------------------------------------- Picture fetch for downloads and the editor

// Only hosts the adapters above hand out. Anything else is refused, so this never becomes an open proxy.
export const IMAGE_HOSTS = ["i.imgflip.com", "upload.wikimedia.org", "api.openverse.org", "api.memegen.link"];
