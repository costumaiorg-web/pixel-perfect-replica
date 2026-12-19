import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Creation, Tag } from "@/lib/api-schemas/social";
import { CREATION_COLUMNS, decodeBase64, extensionFor, toCreations } from "@/lib/social.server";

const PAGE = 30;

export const Route = createFileRoute("/api/public/creations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyCreations",
        summary: "The signed-in person's creations, private and published, newest first.",
        input: z.object({ cursor: z.number().int().min(0).max(100).optional() }),
        output: z.object({ creations: z.array(Creation), nextCursor: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const cursor = input.cursor ?? 0;
          const { data, error } = await supabase
            .from("creations")
            .select(CREATION_COLUMNS)
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("id")
            .range(cursor * PAGE, cursor * PAGE + PAGE - 1);
          if (error) throw error;
          return { creations: await toCreations(supabase, data), nextCursor: data.length === PAGE ? cursor + 1 : null };
        },
      }),
      apiPost({
        name: "createCreation",
        summary: "Saves a meme made in the editor to the account. Private unless the person chose to publish.",
        input: z.object({
          title: z.string().trim().max(80),
          caption: z.string().trim().max(300).optional(),
          tags: z.array(Tag).max(8).optional(),
          base64: z.string().min(1).max(1_000_000),
          mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
          width: z.number().int().min(1).max(4096),
          height: z.number().int().min(1).max(4096),
          isPublic: z.boolean().optional(),
          templateAssetId: z.string().max(200).optional(),
          templateTitle: z.string().max(200).optional(),
          sourceName: z.string().max(200).optional(),
          sourceUrl: z.string().max(2000).optional(),
          attribution: z.string().max(500).optional(),
        }),
        output: Creation,
        handler: async ({ input, supabase, userId }) => {
          const publish = input.isPublic === true;
          if (publish) {
            const { data: profile } = await supabase.from("profiles").select("is_public").eq("id", userId).maybeSingle();
            if (!profile?.is_public) throw apiError(400, "Make your profile public to publish creations");
          }
          const path = `${userId}/${crypto.randomUUID()}.${extensionFor(input.mime)}`;
          const upload = await supabase.storage.from("creations").upload(path, decodeBase64(input.base64), { contentType: input.mime });
          if (upload.error) throw apiError(400, "That picture could not be saved");
          const { data, error } = await supabase
            .from("creations")
            .insert({
              user_id: userId,
              title: input.title,
              caption: input.caption ?? "",
              tags: [...new Set(input.tags ?? [])],
              image_path: path,
              mime: input.mime,
              width: input.width,
              height: input.height,
              is_public: publish,
              published_at: publish ? new Date().toISOString() : null,
              template_asset_id: input.templateAssetId ?? null,
              template_title: input.templateTitle ?? null,
              source_name: input.sourceName ?? null,
              source_url: input.sourceUrl ?? null,
              attribution: input.attribution ?? null,
            })
            .select(CREATION_COLUMNS)
            .single();
          if (error) {
            await supabase.storage.from("creations").remove([path]);
            throw error;
          }
          const creation = (await toCreations(supabase, [data]))[0];
          if (!creation) throw apiError(500, "The creation was saved but could not be read back");
          return creation;
        },
      }),
    ),
  },
});
