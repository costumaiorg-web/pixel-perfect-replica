import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch, apiPut } from "@/lib/api-route";
import { NotificationPrefs, Stats, Username } from "@/lib/api-schemas/social";
import { decodeBase64, extensionFor, PROFILE_COLUMNS, removeUserFiles, signedUrls, statsFor } from "@/lib/social.server";
import type { Database, Json } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// The person's synced preferences. Every field is optional so a new app version can add one.
const Preferences = z.object({
  themeId: z.string().max(40).optional(),
  appearance: z.enum(["system", "light", "dark"]).optional(),
  fastMode: z.boolean().optional(),
  exportFormat: z.enum(["webp", "png"]).optional(),
  outline: z.boolean().optional(),
  outlineWidth: z.number().int().min(0).max(40).optional(),
});

const Profile = z.object({
  id: z.uuid(),
  displayName: z.string(),
  username: z.string().nullable(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  isPublic: z.boolean(),
  preferences: Preferences,
  notificationPrefs: NotificationPrefs,
  stats: Stats,
});

type Db = SupabaseClient<Database>;

async function readProfile(supabase: Db, userId: string) {
  let { data: row, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
  if (error) throw error;
  if (!row) {
    // An account made before profiles existed gets its row on first read.
    const created = await supabase.from("profiles").insert({ id: userId }).select(PROFILE_COLUMNS).single();
    if (created.error) throw created.error;
    row = created.data;
  }
  const [settings, avatars, stats] = await Promise.all([
    supabase.from("user_settings").select("settings, notification_prefs").eq("user_id", userId).maybeSingle(),
    signedUrls(supabase, "avatars", [row.avatar_path]),
    statsFor(supabase, userId),
  ]);
  if (settings.error) throw settings.error;
  const preferences = Preferences.safeParse(settings.data?.settings ?? {});
  const notificationPrefs = NotificationPrefs.safeParse(settings.data?.notification_prefs ?? {});
  return {
    id: row.id,
    displayName: row.display_name,
    username: row.username,
    bio: row.bio,
    avatarUrl: row.avatar_path ? (avatars.get(row.avatar_path) ?? null) : null,
    isPublic: row.is_public,
    preferences: preferences.success ? preferences.data : {},
    notificationPrefs: notificationPrefs.success ? notificationPrefs.data : {},
    stats,
  };
}

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        output: Profile,
        handler: async ({ supabase, userId }) => readProfile(supabase, userId),
      }),
      apiPatch({
        name: "updateProfile",
        summary: "Changes the signed-in person's name, username, bio, visibility, preferences or notification choices.",
        input: z.object({
          displayName: z.string().trim().max(40).optional(),
          username: Username.optional(),
          bio: z.string().trim().max(160).optional(),
          isPublic: z.boolean().optional(),
          preferences: Preferences.optional(),
          notificationPrefs: NotificationPrefs.optional(),
        }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          const current = await readProfile(supabase, userId);
          const username = input.username ?? current.username;
          if (input.isPublic === true && !username) {
            throw apiError(400, "Choose a username before making your profile public");
          }
          const profilePatch: Database["public"]["Tables"]["profiles"]["Update"] = { updated_at: new Date().toISOString() };
          if (input.displayName !== undefined) profilePatch.display_name = input.displayName;
          if (input.username !== undefined) profilePatch.username = input.username;
          if (input.bio !== undefined) profilePatch.bio = input.bio;
          if (input.isPublic !== undefined) profilePatch.is_public = input.isPublic;
          const { error } = await supabase.from("profiles").update(profilePatch).eq("id", userId);
          if (error) {
            if (error.code === "23505") throw apiError(409, "That username is taken");
            throw error;
          }
          // A profile that goes private takes its published creations out of public view too.
          if (input.isPublic === false && current.isPublic) {
            const { error: hideError } = await supabase
              .from("creations")
              .update({ is_public: false, published_at: null })
              .eq("user_id", userId)
              .eq("is_public", true);
            if (hideError) throw hideError;
          }
          if (input.preferences !== undefined || input.notificationPrefs !== undefined) {
            const { error: settingsError } = await supabase.from("user_settings").upsert({
              user_id: userId,
              settings: (input.preferences ?? current.preferences) as NonNullable<Json>,
              notification_prefs: { ...current.notificationPrefs, ...input.notificationPrefs } as NonNullable<Json>,
              updated_at: new Date().toISOString(),
            });
            if (settingsError) throw settingsError;
          }
          return readProfile(supabase, userId);
        },
      }),
      apiPut({
        name: "setAvatar",
        summary: "Uploads or replaces the signed-in person's profile photo. Send no picture to remove it.",
        input: z.object({
          base64: z.string().min(1).max(900_000).optional(),
          mime: z.enum(["image/jpeg", "image/png", "image/webp"]).optional(),
        }),
        output: z.object({ avatarUrl: z.string().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
          let path: string | null = null;
          if (input.base64) {
            const mime = input.mime ?? "image/jpeg";
            path = `${userId}/avatar-${Date.now()}.${extensionFor(mime)}`;
            const upload = await supabase.storage.from("avatars").upload(path, decodeBase64(input.base64), { contentType: mime });
            if (upload.error) throw apiError(400, "That photo could not be saved");
          }
          const { error } = await supabase
            .from("profiles")
            .update({ avatar_path: path, updated_at: new Date().toISOString() })
            .eq("id", userId);
          if (error) throw error;
          if (before?.avatar_path && before.avatar_path !== path) {
            await supabase.storage.from("avatars").remove([before.avatar_path]);
          }
          const urls = await signedUrls(supabase, "avatars", [path]);
          return { avatarUrl: path ? (urls.get(path) ?? null) : null };
        },
      }),
      apiDelete({
        name: "deleteAccount",
        summary: "Deletes the signed-in account with its profile, creations, follows, notifications, favorites and sticker packs.",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          // Removing the account needs the privileged client; it acts only on the verified caller.
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await removeUserFiles(supabaseAdmin, userId);
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
