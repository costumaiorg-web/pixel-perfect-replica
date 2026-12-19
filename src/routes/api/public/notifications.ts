import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Notification } from "@/lib/api-schemas/social";
import { signedUrls } from "@/lib/social.server";

const PAGE = 60;

export const Route = createFileRoute("/api/public/notifications")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listNotifications",
        summary: "The signed-in person's inbox, newest first, with repeated activity from one creator grouped.",
        output: z.object({ notifications: z.array(Notification), unread: z.number() }),
        handler: async ({ supabase, userId }) => {
          const [list, unread] = await Promise.all([
            supabase
              .from("notifications")
              .select("id, actor_id, kind, creation_id, read_at, created_at")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .order("id")
              .limit(PAGE),
            supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
          ]);
          if (list.error) throw list.error;
          const rows = list.data;
          const actorIds = [...new Set(rows.map((row) => row.actor_id))];
          const creationIds = [...new Set(rows.flatMap((row) => (row.creation_id ? [row.creation_id] : [])))];
          const [actors, creations] = await Promise.all([
            actorIds.length
              ? supabase.from("profiles").select("id, display_name, username, avatar_path").in("id", actorIds)
              : Promise.resolve({ data: [] as { id: string; display_name: string; username: string | null; avatar_path: string | null }[] }),
            creationIds.length
              ? supabase.from("creations").select("id, title, image_path").in("id", creationIds)
              : Promise.resolve({ data: [] as { id: string; title: string; image_path: string }[] }),
          ]);
          const actorRows = actors.data ?? [];
          const creationRows = creations.data ?? [];
          const [avatars, images] = await Promise.all([
            signedUrls(supabase, "avatars", actorRows.map((row) => row.avatar_path)),
            signedUrls(supabase, "creations", creationRows.map((row) => row.image_path)),
          ]);
          const actorById = new Map(actorRows.map((row) => [row.id, row]));
          const creationById = new Map(creationRows.map((row) => [row.id, row]));

          // Several publications in a row from one creator read as one line with a count.
          const notifications: z.infer<typeof Notification>[] = [];
          for (const row of rows) {
            const actor = actorById.get(row.actor_id);
            // The creator went private or left: nothing to show or open.
            if (!actor) continue;
            const creation = row.creation_id ? creationById.get(row.creation_id) : undefined;
            const imageUrl = creation ? images.get(creation.image_path) : undefined;
            if (row.kind !== "follow" && (!creation || !imageUrl)) continue;
            const previous = notifications[notifications.length - 1];
            if (previous && row.kind !== "follow" && previous.kind !== "follow" && previous.actor.id === row.actor_id && previous.read === (row.read_at !== null)) {
              previous.count += 1;
              continue;
            }
            notifications.push({
              id: row.id,
              kind: row.kind === "follow" ? "follow" : row.kind === "template_use" ? "template_use" : "new_creation",
              createdAt: new Date(row.created_at).toISOString(),
              read: row.read_at !== null,
              count: 1,
              actor: {
                id: actor.id,
                displayName: actor.display_name,
                username: actor.username,
                avatarUrl: actor.avatar_path ? (avatars.get(actor.avatar_path) ?? null) : null,
              },
              creation: creation && imageUrl ? { id: creation.id, title: creation.title, imageUrl } : null,
            });
          }
          return { notifications, unread: unread.count ?? 0 };
        },
      }),
      apiPost({
        name: "markNotificationsRead",
        summary: "Marks the whole inbox as read.",
        output: z.object({ unread: z.number() }),
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase
            .from("notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("user_id", userId)
            .is("read_at", null);
          if (error) throw error;
          return { unread: 0 };
        },
      }),
      apiDelete({
        name: "clearNotifications",
        output: z.object({ cleared: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const { error } = await supabase.from("notifications").delete().eq("user_id", userId);
          if (error) throw error;
          return { cleared: true };
        },
      }),
    ),
  },
});
