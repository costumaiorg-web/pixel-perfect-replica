import { describe, expect, it } from "vitest";

import { applyFilter, dedupe, expandQuery, rank, type MemeAssetData } from "@/lib/meme-search/rank";
import { aggregateSearch, type ProviderAdapter } from "@/lib/meme-search/providers.server";

function asset(overrides: Partial<MemeAssetData>): MemeAssetData {
  return {
    id: "a",
    title: "Surprised cat",
    type: "image",
    imageUrl: "https://example.org/a.jpg",
    thumbUrl: "https://example.org/a.jpg",
    downloadUrl: "https://example.org/a.jpg",
    width: 800,
    height: 800,
    sourceName: "Test",
    sourceUrl: "https://example.org/a",
    licenseOrAttribution: "CC0",
    creator: null,
    lang: "en",
    tags: [],
    ...overrides,
  };
}

describe("meme ranking", () => {
  it("puts crisp static pictures before cutouts and GIFs", () => {
    const gif = asset({ id: "gif", type: "gif", imageUrl: "https://example.org/1.gif" });
    const cutout = asset({ id: "cutout", type: "cutout", imageUrl: "https://example.org/2.png" });
    const blurry = asset({ id: "blurry", width: 120, height: 120, imageUrl: "https://example.org/3.jpg" });
    const crisp = asset({ id: "crisp", imageUrl: "https://example.org/4.jpg" });
    const ordered = rank([gif, cutout, blurry, crisp], "surprised cat").map((item) => item.id);
    expect(ordered).toEqual(["crisp", "blurry", "cutout", "gif"]);
  });

  it("leads with the closest match among pictures of one kind", () => {
    const off = asset({ id: "off", title: "Angry dog", imageUrl: "https://example.org/5.jpg" });
    const on = asset({ id: "on", title: "Surprised cat face", imageUrl: "https://example.org/6.jpg" });
    expect(rank([off, on], "surprised cat")[0]?.id).toBe("on");
  });
});

describe("de-duplication", () => {
  it("keeps one copy of the same picture from two sources", () => {
    const first = asset({ id: "one", imageUrl: "https://example.org/a.jpg?size=large" });
    const sameUrl = asset({ id: "two", imageUrl: "http://EXAMPLE.org/a.jpg", title: "Other name" });
    const sameTitleAndSize = asset({ id: "three", imageUrl: "https://mirror.example/b.jpg" });
    expect(dedupe([first, sameUrl, sameTitleAndSize]).map((item) => item.id)).toEqual(["one"]);
  });
});

describe("Hebrew search", () => {
  it("translates everyday Hebrew into the words open catalogs use", () => {
    expect(expandQuery("חתול מצחיק")).toMatchObject({ original: "חתול מצחיק", english: "cat funny", lang: "he" });
  });

  it("keeps only Hebrew pictures under the Hebrew filter", () => {
    const he = asset({ id: "he", lang: "he" });
    const en = asset({ id: "en" });
    expect(applyFilter([he, en], "hebrew").map((item) => item.id)).toEqual(["he"]);
  });
});

describe("query expansion", () => {
  it("widens Hebrew slang toward the meme phrasings from the brief", () => {
    const awkward = expandQuery("מביך");
    expect(awkward.english).toBe("awkward");
    expect(awkward.alternates).toEqual(expect.arrayContaining(["cringe", "embarrassing", "fail"]));
    expect(expandQuery("עצוב").alternates).toEqual(expect.arrayContaining(["crying", "depressed", "heartbreak"]));
    expect(expandQuery("כועס").alternates).toEqual(expect.arrayContaining(["rage", "mad", "furious"]));
    expect(expandQuery("צבא").alternates).toEqual(expect.arrayContaining(["military", "soldier", "commander"]));
    expect(expandQuery("חברה").alternates).toEqual(expect.arrayContaining(["friend", "relationship", "partner"]));
  });

  it("reads a two-word Hebrew phrase as one term", () => {
    const school = expandQuery("בית ספר");
    expect(school.english).toBe("school");
    expect(school.alternates).toEqual(expect.arrayContaining(["classroom", "teacher", "exam"]));
  });

  it("keeps the query as typed and fixes common English misspellings and plurals", () => {
    expect(expandQuery("Surprised Cat").original).toBe("Surprised Cat");
    expect(expandQuery("suprised").english).toBe("surprised");
    expect(expandQuery("cats").alternates).toContain("cat");
  });
});

describe("rich feed", () => {
  const provider = (name: string, make: (english: string) => MemeAssetData[]): ProviderAdapter => ({
    name,
    search: async (query) => make(query.english),
  });
  const many = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) =>
      asset({ id: `${prefix}${i}`, title: `${prefix} ${i}`, imageUrl: `https://example.org/${prefix}${i}.jpg`, sourceUrl: `https://example.org/${prefix}${i}` }),
    );

  it("adds labeled ideas, never fake matches, when a search has fewer than 10 hits", async () => {
    const adapters = [provider("Imgflip", (english) => (english === "zzqx-rare" ? many("hit", 2) : many("popular", 30)))];
    const result = await aggregateSearch("zzqx-rare", "all", 0, adapters);
    expect(result.items.length).toBeGreaterThanOrEqual(10);
    expect(result.items.slice(0, 2).every((item) => item.match === "exact")).toBe(true);
    expect(result.items.slice(2).every((item) => item.match === "fallback")).toBe(true);
  });

  it("never returns the same picture twice", async () => {
    const adapters = [provider("Imgflip", () => many("same", 12)), provider("Memegen.link", () => many("same", 12))];
    const result = await aggregateSearch("zzqx-dupes", "all", 0, adapters);
    expect(new Set(result.items.map((item) => item.id)).size).toBe(result.items.length);
    expect(result.items).toHaveLength(12);
  });

  it("ranks direct hits above related ones", () => {
    const related = asset({ id: "related", match: "related", imageUrl: "https://example.org/r.jpg" });
    const exact = asset({ id: "exact", match: "exact", type: "gif", imageUrl: "https://example.org/e.gif" });
    expect(rank([related, exact], "cat").map((item) => item.id)).toEqual(["exact", "related"]);
  });
});
