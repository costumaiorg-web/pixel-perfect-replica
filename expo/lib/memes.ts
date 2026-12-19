import { fetchImage, type SearchMemesOutput } from "@/lib/api.gen";

export type MemeAsset = SearchMemesOutput["items"][number];
export type Filter = "all" | "images" | "cutouts" | "hebrew" | "reactions";

export const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "images", label: "Images" },
  { value: "cutouts", label: "Cutouts" },
  { value: "hebrew", label: "עברית" },
  { value: "reactions", label: "Reactions" },
];

/** The badge on a tile. A kind this version does not know yet reads as a plain picture. */
export function typeLabel(type: MemeAsset["type"]): string {
  if (type === "cutout") return "CUTOUT";
  if (type === "gif") return "GIF";
  return "IMAGE";
}

export type LoadedImage = { base64: string; mime: string };

export async function loadImage(asset: MemeAsset): Promise<LoadedImage> {
  const { base64, mime } = await fetchImage({ url: asset.downloadUrl });
  return { base64, mime };
}

export function extensionFor(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/gif") return "gif";
  if (mime === "image/webp") return "webp";
  if (mime === "image/svg+xml") return "svg";
  return "jpg";
}

export function fileNameFor(title: string, mime: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\u0590-\u05FF]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "meme"}.${extensionFor(mime)}`;
}

/** What the Shuffle Burst button searches for. */
export const SHUFFLE_TERMS = [
  "surprised",
  "facepalm",
  "cat",
  "dog",
  "crying",
  "party",
  "monday",
  "coffee",
  "thumbs up",
  "confused",
  "laughing",
  "angry",
  "frog",
  "monkey",
  "חתול",
  "מצחיק",
];
