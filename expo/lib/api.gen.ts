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

export interface ClearNotificationsOutput {
  cleared: boolean;
}
export function clearNotifications(): Promise<ClearNotificationsOutput> {
  return api.delete<ClearNotificationsOutput>(`/api/public/notifications`);
}

export interface CreateCreationInput {
  title: string;
  caption?: string;
  /**
   * @maxItems 8
   */
  tags?: string[];
  base64: string;
  mime: "image/jpeg" | "image/png" | "image/webp";
  width: number;
  height: number;
  isPublic?: boolean;
  templateAssetId?: string;
  templateTitle?: string;
  sourceName?: string;
  sourceUrl?: string;
  attribution?: string;
}
export interface CreateCreationOutput {
  id: string;
  title: string;
  caption: string;
  tags: string[];
  imageUrl: string;
  width: number;
  height: number;
  isPublic: boolean;
  createdAt: string;
  publishedAt: string | null;
  templateAssetId: string | null;
  templateTitle: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  attribution: string | null;
  creator: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
}
/** Saves a meme made in the editor to the account. Private unless the person chose to publish. */
export function createCreation(input: CreateCreationInput): Promise<CreateCreationOutput> {
  return api.post<CreateCreationOutput>(`/api/public/creations`, input);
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
/** Deletes the signed-in account with its profile, creations, follows, notifications, favorites and sticker packs. */
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/profile`);
}

export interface DeleteCreationInput {
  id: string;
}
export interface DeleteCreationOutput {
  id: string;
}
export function deleteCreation(input: DeleteCreationInput): Promise<DeleteCreationOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteCreationOutput>(`/api/public/creations/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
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

export interface FollowCreatorInput {
  id: string;
}
export interface FollowCreatorOutput {
  isFollowing: boolean;
  stats: {
    creations: number;
    followers: number;
    following: number;
  };
}
export function followCreator(input: FollowCreatorInput): Promise<FollowCreatorOutput> {
  return api.post<FollowCreatorOutput>(`/api/public/follows`, input);
}

export interface GetCreationInput {
  id: string;
}
export interface GetCreationOutput {
  id: string;
  title: string;
  caption: string;
  tags: string[];
  imageUrl: string;
  width: number;
  height: number;
  isPublic: boolean;
  createdAt: string;
  publishedAt: string | null;
  templateAssetId: string | null;
  templateTitle: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  attribution: string | null;
  creator: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
}
/** One creation: the owner's own, or a published one from a public creator. */
export function getCreation(input: GetCreationInput): Promise<GetCreationOutput> {
  const { id, ...rest } = input;
  return api.get<GetCreationOutput>(`/api/public/creations/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetCreatorInput {
  id: string;
  cursor?: number;
}
export interface GetCreatorOutput {
  creator: {
    id: string;
    displayName: string;
    username: string | null;
    bio: string;
    avatarUrl: string | null;
    stats: {
      creations: number;
      followers: number;
      following: number;
    };
    isFollowing: boolean;
    isSelf: boolean;
  };
  creations: {
    id: string;
    title: string;
    caption: string;
    tags: string[];
    imageUrl: string;
    width: number;
    height: number;
    isPublic: boolean;
    createdAt: string;
    publishedAt: string | null;
    templateAssetId: string | null;
    templateTitle: string | null;
    sourceName: string | null;
    sourceUrl: string | null;
    attribution: string | null;
    creator: {
      id: string;
      displayName: string;
      username: string | null;
      avatarUrl: string | null;
    };
  }[];
  nextCursor: number | null;
}
/** A public creator's profile with their published creations. Private profiles answer not found. */
export function getCreator(input: GetCreatorInput): Promise<GetCreatorOutput> {
  const { id, ...rest } = input;
  return api.get<GetCreatorOutput>(`/api/public/creators/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetProfileOutput {
  id: string;
  displayName: string;
  username: string | null;
  bio: string;
  avatarUrl: string | null;
  isPublic: boolean;
  preferences: {
    themeId?: string;
    appearance?: "system" | "light" | "dark" | "__unknown__";
    fastMode?: boolean;
    exportFormat?: "webp" | "png" | "__unknown__";
    outline?: boolean;
    outlineWidth?: number;
  };
  notificationPrefs: {
    follows?: boolean;
    creations?: boolean;
    templates?: boolean;
    push?: boolean;
  };
  stats: {
    creations: number;
    followers: number;
    following: number;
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

export interface ListFollowsInput {
  id: string;
  direction: "followers" | "following";
  cursor?: number;
}
export interface ListFollowsOutput {
  creators: {
    id: string;
    displayName: string;
    username: string | null;
    bio: string;
    avatarUrl: string | null;
    stats: {
      creations: number;
      followers: number;
      following: number;
    };
    isFollowing: boolean;
    isSelf: boolean;
  }[];
  nextCursor: number | null;
}
/** Followers or following of a profile the caller may see. Private people are left out. */
export function listFollows(input: ListFollowsInput): Promise<ListFollowsOutput> {
  return api.get<ListFollowsOutput>(`/api/public/follows` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListMyCreationsInput {
  cursor?: number;
}
export interface ListMyCreationsOutput {
  creations: {
    id: string;
    title: string;
    caption: string;
    tags: string[];
    imageUrl: string;
    width: number;
    height: number;
    isPublic: boolean;
    createdAt: string;
    publishedAt: string | null;
    templateAssetId: string | null;
    templateTitle: string | null;
    sourceName: string | null;
    sourceUrl: string | null;
    attribution: string | null;
    creator: {
      id: string;
      displayName: string;
      username: string | null;
      avatarUrl: string | null;
    };
  }[];
  nextCursor: number | null;
}
/** The signed-in person's creations, private and published, newest first. */
export function listMyCreations(input: ListMyCreationsInput = {}): Promise<ListMyCreationsOutput> {
  return api.get<ListMyCreationsOutput>(`/api/public/creations` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListNotificationsOutput {
  notifications: {
    id: string;
    kind: "follow" | "new_creation" | "template_use" | "__unknown__";
    createdAt: string;
    read: boolean;
    count: number;
    actor: {
      id: string;
      displayName: string;
      username: string | null;
      avatarUrl: string | null;
    };
    creation: {
      id: string;
      title: string;
      imageUrl: string;
    } | null;
  }[];
  unread: number;
}
/** The signed-in person's inbox, newest first, with repeated activity from one creator grouped. */
export function listNotifications(): Promise<ListNotificationsOutput> {
  return api.get<ListNotificationsOutput>(`/api/public/notifications`).then((data) => _knownEnums(data, {"props":{"notifications":{"items":{"props":{"kind":{"enum":["follow","new_creation","template_use"]}}}}}}) as ListNotificationsOutput);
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

export interface MarkNotificationsReadOutput {
  unread: number;
}
/** Marks the whole inbox as read. */
export function markNotificationsRead(): Promise<MarkNotificationsReadOutput> {
  return api.post<MarkNotificationsReadOutput>(`/api/public/notifications`);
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

export interface SearchCreatorsInput {
  q?: string;
  cursor?: number;
}
export interface SearchCreatorsOutput {
  creators: {
    id: string;
    displayName: string;
    username: string | null;
    bio: string;
    avatarUrl: string | null;
    stats: {
      creations: number;
      followers: number;
      following: number;
    };
    isFollowing: boolean;
    isSelf: boolean;
  }[];
  nextCursor: number | null;
}
/** Public creators by name or username. With no search text: recently active public creators. */
export function searchCreators(input: SearchCreatorsInput = {}): Promise<SearchCreatorsOutput> {
  return api.get<SearchCreatorsOutput>(`/api/public/creators` + "?input=" + encodeURIComponent(JSON.stringify(input)));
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

export interface SetAvatarInput {
  base64?: string;
  mime?: "image/jpeg" | "image/png" | "image/webp";
}
export interface SetAvatarOutput {
  avatarUrl: string | null;
}
/** Uploads or replaces the signed-in person's profile photo. Send no picture to remove it. */
export function setAvatar(input: SetAvatarInput = {}): Promise<SetAvatarOutput> {
  return api.put<SetAvatarOutput>(`/api/public/profile`, input);
}

export interface UnfollowCreatorInput {
  id: string;
}
export interface UnfollowCreatorOutput {
  isFollowing: boolean;
  stats: {
    creations: number;
    followers: number;
    following: number;
  };
}
export function unfollowCreator(input: UnfollowCreatorInput): Promise<UnfollowCreatorOutput> {
  return api.delete<UnfollowCreatorOutput>(`/api/public/follows` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface UpdateCreationInput {
  id: string;
  title?: string;
  caption?: string;
  /**
   * @maxItems 8
   */
  tags?: string[];
  isPublic?: boolean;
}
export interface UpdateCreationOutput {
  id: string;
  title: string;
  caption: string;
  tags: string[];
  imageUrl: string;
  width: number;
  height: number;
  isPublic: boolean;
  createdAt: string;
  publishedAt: string | null;
  templateAssetId: string | null;
  templateTitle: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  attribution: string | null;
  creator: {
    id: string;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
  };
}
/** Edits a creation's title, caption or tags, or publishes or unpublishes it. */
export function updateCreation(input: UpdateCreationInput): Promise<UpdateCreationOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateCreationOutput>(`/api/public/creations/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateProfileInput {
  displayName?: string;
  username?: string;
  bio?: string;
  isPublic?: boolean;
  preferences?: {
    themeId?: string;
    appearance?: "system" | "light" | "dark";
    fastMode?: boolean;
    exportFormat?: "webp" | "png";
    outline?: boolean;
    outlineWidth?: number;
  };
  notificationPrefs?: {
    follows?: boolean;
    creations?: boolean;
    templates?: boolean;
    push?: boolean;
  };
}
export interface UpdateProfileOutput {
  id: string;
  displayName: string;
  username: string | null;
  bio: string;
  avatarUrl: string | null;
  isPublic: boolean;
  preferences: {
    themeId?: string;
    appearance?: "system" | "light" | "dark" | "__unknown__";
    fastMode?: boolean;
    exportFormat?: "webp" | "png" | "__unknown__";
    outline?: boolean;
    outlineWidth?: number;
  };
  notificationPrefs: {
    follows?: boolean;
    creations?: boolean;
    templates?: boolean;
    push?: boolean;
  };
  stats: {
    creations: number;
    followers: number;
    following: number;
  };
}
/** Changes the signed-in person's name, username, bio, visibility, preferences or notification choices. */
export function updateProfile(input: UpdateProfileInput = {}): Promise<UpdateProfileOutput> {
  return api.patch<UpdateProfileOutput>(`/api/public/profile`, input).then((data) => _knownEnums(data, {"props":{"preferences":{"props":{"appearance":{"enum":["system","light","dark"]},"exportFormat":{"enum":["webp","png"]}}}}}) as UpdateProfileOutput);
}
