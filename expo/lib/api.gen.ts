// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddFavoriteInput {
  asset: {
    id: string;
    title: string;
    type: "image" | "cutout" | "gif";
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
    match?: "exact" | "related" | "fallback";
  };
}
export interface AddFavoriteOutput {
  id: string;
}
export function addFavorite(input: AddFavoriteInput): Promise<AddFavoriteOutput> {
  return api.post<AddFavoriteOutput>(`/api/public/favorites`, input);
}

export interface CreateTakedownReportInput {
  assetId: string;
  imageUrl: string;
  sourceName: string;
  sourceUrl: string;
  reason: "copyright" | "privacy" | "offensive" | "other";
  details?: string;
  contactEmail?: string;
}
export interface CreateTakedownReportOutput {
  id: string;
}
/** Report a picture for copyright, privacy or offensive content. Needs no account. */
export function createTakedownReport(input: CreateTakedownReportInput): Promise<CreateTakedownReportOutput> {
  return api.post<CreateTakedownReportOutput>(`/api/public/reports`, input);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
/** Deletes the signed-in account with its profile, favorites and sticker packs. */
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/profile`);
}

export interface DeletePackInput {
  id: string;
}
export interface DeletePackOutput {
  id: string;
}
export function deletePack(input: DeletePackInput): Promise<DeletePackOutput> {
  return api.delete<DeletePackOutput>(`/api/public/packs` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface DeleteStickerInput {
  id: string;
}
export interface DeleteStickerOutput {
  id: string;
}
export function deleteSticker(input: DeleteStickerInput): Promise<DeleteStickerOutput> {
  return api.delete<DeleteStickerOutput>(`/api/public/stickers` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface FetchImageInput {
  url: string;
}
export interface FetchImageOutput {
  base64: string;
  mime: string;
  bytes: number;
}
/** The bytes of a search result's picture, for saving, sharing and the sticker editor. */
export function fetchImage(input: FetchImageInput): Promise<FetchImageOutput> {
  return api.get<FetchImageOutput>(`/api/public/image` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetProfileOutput {
  displayName: string;
  preferences: {
    themeId?: string;
    appearance?: "system" | "light" | "dark" | "__unknown__";
    fastMode?: boolean;
    exportFormat?: "webp" | "png" | "__unknown__";
    outline?: boolean;
    outlineWidth?: number;
  };
}
export function getProfile(): Promise<GetProfileOutput> {
  return api.get<GetProfileOutput>(`/api/public/profile`).then((data) => _knownEnums(data, {"props":{"preferences":{"props":{"appearance":{"enum":["system","light","dark"]},"exportFormat":{"enum":["webp","png"]}}}}}) as GetProfileOutput);
}

export interface GetStickerImageInput {
  id: string;
}
export interface GetStickerImageOutput {
  base64: string;
  mime: string;
}
export function getStickerImage(input: GetStickerImageInput): Promise<GetStickerImageOutput> {
  return api.get<GetStickerImageOutput>(`/api/public/stickers` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListFavoritesOutput {
  favorites: {
    id: string;
    title: string;
    type: "image" | "cutout" | "gif" | "__unknown__";
    imageUrl: string;
    thumbUrl: string;
    downloadUrl: string;
    width: number;
    height: number;
    sourceName: string;
    sourceUrl: string;
    licenseOrAttribution: string;
    creator: string | null;
    lang: "en" | "he" | "__unknown__";
    tags: string[];
    match?: "exact" | "related" | "fallback" | "__unknown__";
  }[];
}
export function listFavorites(): Promise<ListFavoritesOutput> {
  return api.get<ListFavoritesOutput>(`/api/public/favorites`).then((data) => _knownEnums(data, {"props":{"favorites":{"items":{"props":{"type":{"enum":["image","cutout","gif"]},"lang":{"enum":["en","he"]},"match":{"enum":["exact","related","fallback"]}}}}}}) as ListFavoritesOutput);
}

export interface ListPacksOutput {
  packs: {
    id: string;
    name: string;
    stickers: {
      id: string;
      title: string;
      createdAt: string;
    }[];
  }[];
}
/** The person's sticker packs in order, without the sticker pictures. */
export function listPacks(): Promise<ListPacksOutput> {
  return api.get<ListPacksOutput>(`/api/public/packs`);
}

export interface RemoveFavoriteInput {
  assetId: string;
}
export interface RemoveFavoriteOutput {
  id: string;
}
export function removeFavorite(input: RemoveFavoriteInput): Promise<RemoveFavoriteOutput> {
  return api.delete<RemoveFavoriteOutput>(`/api/public/favorites` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface SavePackInput {
  id: string;
  name: string;
  position: number;
  /**
   * @maxItems 120
   */
  stickerOrder?: string[];
}
export interface SavePackOutput {
  id: string;
}
/** Creates or renames a pack, sets its place, and sets the order of its stickers. */
export function savePack(input: SavePackInput): Promise<SavePackOutput> {
  return api.put<SavePackOutput>(`/api/public/packs`, input);
}

export interface SaveStickerInput {
  id: string;
  packId: string;
  title: string;
  position: number;
  mime: "image/webp" | "image/png";
  base64: string;
}
export interface SaveStickerOutput {
  id: string;
}
export function saveSticker(input: SaveStickerInput): Promise<SaveStickerOutput> {
  return api.put<SaveStickerOutput>(`/api/public/stickers`, input);
}

export interface SearchMemesInput {
  q?: string;
  filter?: "all" | "templates" | "images" | "cutouts" | "stickers" | "gifs" | "hebrew" | "reactions";
  cursor?: number;
}
export interface SearchMemesOutput {
  query: string;
  items: {
    id: string;
    title: string;
    type: "image" | "cutout" | "gif" | "__unknown__";
    imageUrl: string;
    thumbUrl: string;
    downloadUrl: string;
    width: number;
    height: number;
    sourceName: string;
    sourceUrl: string;
    licenseOrAttribution: string;
    creator: string | null;
    lang: "en" | "he" | "__unknown__";
    tags: string[];
    match?: "exact" | "related" | "fallback" | "__unknown__";
  }[];
  nextCursor: number | null;
  expanded?: string[];
  sources: {
    name: string;
    ok: boolean;
    count: number;
  }[];
}
/** Search memes, reaction pictures, cutouts and GIFs across every legal source. */
export function searchMemes(input: SearchMemesInput = {}): Promise<SearchMemesOutput> {
  return api.get<SearchMemesOutput>(`/api/public/search` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"items":{"items":{"props":{"type":{"enum":["image","cutout","gif"]},"lang":{"enum":["en","he"]},"match":{"enum":["exact","related","fallback"]}}}}}}) as SearchMemesOutput);
}

export interface UpdateProfileInput {
  displayName?: string;
  preferences?: {
    themeId?: string;
    appearance?: "system" | "light" | "dark";
    fastMode?: boolean;
    exportFormat?: "webp" | "png";
    outline?: boolean;
    outlineWidth?: number;
  };
}
export interface UpdateProfileOutput {
  displayName: string;
  preferences: {
    themeId?: string;
    appearance?: "system" | "light" | "dark" | "__unknown__";
    fastMode?: boolean;
    exportFormat?: "webp" | "png" | "__unknown__";
    outline?: boolean;
    outlineWidth?: number;
  };
}
export function updateProfile(input: UpdateProfileInput = {}): Promise<UpdateProfileOutput> {
  return api.patch<UpdateProfileOutput>(`/api/public/profile`, input).then((data) => _knownEnums(data, {"props":{"preferences":{"props":{"appearance":{"enum":["system","light","dark"]},"exportFormat":{"enum":["webp","png"]}}}}}) as UpdateProfileOutput);
}
