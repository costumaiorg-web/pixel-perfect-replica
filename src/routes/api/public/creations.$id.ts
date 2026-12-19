import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import { Creation, Tag } from "@/lib/api-schemas/social";
import { CREATION_COLUMNS, toCreations } from "@/lib/social.server";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/api/public/creations/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCreation",
        summary: "One creation: the owner's own, or a published one from a public creator.",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: Creation,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("creations").select(CREATION_COLUMNS).eq("id", input.id).maybeSingle();
          if (error) throw error;
          const creation = data ? (await toCreations(supabase, [data]))[0] : undefined;
          if (!creation) throw apiError(404, "Creation not found");
          return creation;
        },
      }),
      apiPatch({
        name: "updateCreation",
        summary: "Edits a creation's title, caption or tags, or publishes or unpublishes it.",
        input: z.object({
          id: z.uuid(),
          title: z.string().trim().max(80).optional(),
          caption: z.string().trim().max(300).optional(),
          tags: z.array(Tag).max(8).optional(),
          isPublic: z.boolean().optional(),
        }),
        output: Creation,
        handler: async ({ input, supabase, userId }) => {
          if (input.isPublic === true) {
            const { data: profile } = await supabase.from("profiles").select("is_public").eq("id", userId).maybeSingle();
            if (!profile?.is_public) throw apiError(400, "Make your profile public to publish creations");
          }
          const patch: Database["public"]["Tables"]["creations"]["Update"] = { updated_at: new Date().toISOString() };
          if (input.title !== undefined) patch.title = input.title;
          if (input.caption !== undefined) patch.caption = input.caption;
          if (input.tags !== undefined) patch.tags = [...new Set(input.tags)];
          if (input.isPublic !== undefined) {
            patch.is_public = input.isPublic;
            patch.published_at = input.isPublic ? new Date().toISOString() : null;
          }
          const { data, error } = await supabase
            .from("creations")
            .update(patch)
            .eq("id", input.id)
            .eq("user_id", userId)
            .select(CREATION_COLUMNS)
            .maybeSingle();
          if (error) throw error;
          const creation = data ? (await toCreations(supabase, [data]))[0] : undefined;
          if (!creation) throw apiError(404, "Creation not found");
          return creation;
        },
      }),
      apiDelete({
        name: "deleteCreation",
        input: z.object({ id: z.uuid() }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("creations")
            .delete()
            .eq("id", input.id)
            .eq("user_id", userId)
            .select("image_path")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Creation not found");
          await supabase.storage.from("creations").remove([data.image_path]);
          return { id: input.id };
        },
      }),
    ),
  },
});
