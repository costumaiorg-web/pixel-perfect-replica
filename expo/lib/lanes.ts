import type { MemeAsset } from "./memes";

export type LaneKey = "top" | "templates" | "pictures" | "cutouts" | "gifs" | "ideas";
export type Lane = { key: LaneKey; items: MemeAsset[]; height: number };

const isTemplate = (item: MemeAsset) => item.id.startsWith("imgflip:") || item.id.startsWith("memegen:");

/**
 * Sorts search results into the rows the results screen shows. Ideas (fallback results) only ever
 * sit in their own labeled row at the end, never among the matches.
 */
export function groupLanes(items: MemeAsset[]): Lane[] {
  const matches = items.filter((item) => item.match !== "fallback");
  const ideas = items.filter((item) => item.match === "fallback");
  const top = matches.slice(0, 10);
  const rest = matches.slice(10);
  const lanes: Lane[] = [
    { key: "top", items: top, height: 230 },
    { key: "templates", items: rest.filter((item) => isTemplate(item) && item.type !== "gif"), height: 150 },
    {
      key: "pictures",
      items: rest.filter((item) => !isTemplate(item) && item.type !== "cutout" && item.type !== "gif"),
      height: 170,
    },
    { key: "cutouts", items: rest.filter((item) => item.type === "cutout"), height: 150 },
    { key: "gifs", items: rest.filter((item) => item.type === "gif"), height: 150 },
    { key: "ideas", items: ideas, height: 150 },
  ];
  return lanes.filter((lane) => lane.items.length > 0);
}
