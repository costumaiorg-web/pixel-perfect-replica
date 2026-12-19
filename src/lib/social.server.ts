// Shared server steps for profiles, creations and follows. Everything here runs as the caller,
// so row-level security decides what comes back.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;
type Bucket = "avatars" | "creations";

const SIGNED_SECONDS = 60 * 60 * 12;

/** Time-limited addresses for stored pictures the caller is allowed to open. */
export async function signedUrls(supabase: Db, bucket: Bucket, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => typeof path === "string" && path.length > 0))];
  const out = new Map<string, string>();
  if (unique.length === 0) return out;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, SIGNED_SECONDS);
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) out.set(row.path, row.signedUrl);
  }
  return out;
}

export function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64.replace(/[^A-Za-z0-9+/=]/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function extensionFor(mime: string): string {
  return mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
}

export type ProfileRow = {
  id: string;
  display_name: string;
  username: string | null;
  bio: string;
  avatar_path: string | null;
  is_public: boolean;
};

export const PROFILE_COLUMNS = "id, display_name, username, bio, avatar_path, is_public" as const;

export async function statsFor(supabase: Db, id: string): Promise<{ creations: number; followers: number; following: number }> {
  const { data } = await supabase.rpc("profile_stats", { target: id });
  const row = data?.[0];
  return { creations: row?.creations ?? 0, followers: row?.followers ?? 0, following: row?.following ?? 0 };
}

/** Profile rows as creator cards, with counts, avatars and whether the caller follows each. */
export async function toCreators(supabase: Db, rows: ProfileRow[], userId: string | null) {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const [avatars, stats, following] = await Promise.all([
    signedUrls(supabase, "avatars", rows.map((row) => row.avatar_path)),
    Promise.all(ids.map((id) => statsFor(supabase, id))),
    userId
      ? supabase.from("follows").select("following_id").eq("follower_id", userId).in("following_id", ids)
      : Promise.resolve({ data: [] as { following_id: string }[] }),
  ]);
  const followed = new Set((following.data ?? []).map((row) => row.following_id));
  return rows.map((row, index) => ({
    id: row.id,
    displayName: row.display_name,
    username: row.username,
    bio: row.bio,
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    stats: stats[index] ?? { creations: 0, followers: 0, following: 0 },
    isFollowing: followed.has(row.id),
    isSelf: row.id === userId,
  }));
}

export type CreationRow = {
  id: string;
  user_id: string;
  title: string;
  caption: string;
  tags: string[];
  image_path: string;
  width: number;
  height: number;
  is_public: boolean;
  created_at: string;
  published_at: string | null;
  template_asset_id: string | null;
  template_title: string | null;
  source_name: string | null;
  source_url: string | null;
  attribution: string | null;
};

export const CREATION_COLUMNS =
  "id, user_id, title, caption, tags, image_path, width, height, is_public, created_at, published_at, template_asset_id, template_title, source_name, source_url, attribution" as const;

export async function toCreations(supabase: Db, rows: CreationRow[]) {
  if (rows.length === 0) return [];
  const creatorIds = [...new Set(rows.map((row) => row.user_id))];
  const [images, creators] = await Promise.all([
    signedUrls(supabase, "creations", rows.map((row) => row.image_path)),
    supabase.from("profiles").select("id, display_name, username, avatar_path").in("id", creatorIds),
  ]);
  const creatorRows = creators.data ?? [];
  const avatars = await signedUrls(supabase, "avatars", creatorRows.map((row) => row.avatar_path));
  const byId = new Map(creatorRows.map((row) => [row.id, row]));
  const out = [];
  for (const row of rows) {
    const imageUrl = images.get(row.image_path);
    if (!imageUrl) continue;
    const creator = byId.get(row.user_id);
    out.push({
      id: row.id,
      title: row.title,
      caption: row.caption,
      tags: row.tags,
      imageUrl,
      width: row.width,
      height: row.height,
      isPublic: row.is_public,
      createdAt: new Date(row.created_at).toISOString(),
      publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
      templateAssetId: row.template_asset_id,
      templateTitle: row.template_title,
      sourceName: row.source_name,
      sourceUrl: row.source_url,
      attribution: row.attribution,
      creator: {
        id: row.user_id,
        displayName: creator?.display_name ?? "",
        username: creator?.username ?? null,
        avatarUrl: creator?.avatar_path ? (avatars.get(creator.avatar_path) ?? null) : null,
      },
    });
  }
  return out;
}

/** Removes every stored picture of an account. Runs with the privileged client, on the verified caller only. */
export async function removeUserFiles(admin: Db, userId: string): Promise<void> {
  for (const bucket of ["avatars", "creations"] as const) {
    for (let guard = 0; guard < 20; guard++) {
      const { data } = await admin.storage.from(bucket).list(userId, { limit: 100 });
      if (!data || data.length === 0) break;
      await admin.storage.from(bucket).remove(data.map((file) => `${userId}/${file.name}`));
    }
  }
}
