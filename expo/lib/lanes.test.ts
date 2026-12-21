import { expect, test } from "bun:test";

import { groupLanes } from "./lanes";
import type { MemeAsset } from "./memes";

function asset(id: string, type: MemeAsset["type"], match?: MemeAsset["match"]): MemeAsset {
  return {
    id, title: id, type, imageUrl: "", thumbUrl: "", downloadUrl: "", width: 1, height: 1,
    sourceName: "", sourceUrl: "", licenseOrAttribution: "", creator: null, lang: "en", tags: [],
    ...(match ? { match } : {}),
  };
}

test("fallback ideas stay in their own row, after every match", () => {
  const items = [
    asset("imgflip:idea1", "image", "fallback"),
    ...Array.from({ length: 14 }, (_, i) => asset(`openverse:${i}`, "image", i < 5 ? "exact" : "related")),
    asset("commons:gif", "gif", "related"),
    asset("memegen:idea2", "image", "fallback"),
  ];
  const lanes = groupLanes(items);
  expect(lanes.at(-1)?.key).toBe("ideas");
  expect(lanes.at(-1)?.items.map((item) => item.id)).toEqual(["imgflip:idea1", "memegen:idea2"]);
  for (const lane of lanes.slice(0, -1)) {
    expect(lane.items.some((item) => item.match === "fallback")).toBe(false);
  }
});

test("a search with only ideas shows no match rows", () => {
  const lanes = groupLanes([asset("imgflip:a", "image", "fallback")]);
  expect(lanes.map((lane) => lane.key)).toEqual(["ideas"]);
});
