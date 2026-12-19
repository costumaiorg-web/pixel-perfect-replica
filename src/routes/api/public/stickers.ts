import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const Id = z.string().min(1).max(60);
// A sticker is 100 KB at most; this leaves room for a PNG export.
const MAX_BASE64 = 700_000;

export const Route = createFileRoute("/api/public/stickers")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getStickerImage",
        input: z.object({ id: Id }),
        output: z.object({ base64: z.string(), mime: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("stickers")
            .select("image_base64, mime")
            .eq("user_id", userId)
            .eq("id", input.id)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Sticker not found");
          return { base64: data.image_base64, mime: data.mime };
        },
      }),
      apiPut({
        name: "saveSticker",
        input: z.object({
          id: Id,
          packId: Id,
          title: z.string().max(200),
          position: z.number().int().min(0).max(1000),
          mime: z.enum(["image/webp", "image/png"]),
          base64: z.string().min(1).max(MAX_BASE64),
        }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("stickers").upsert({
            user_id: userId,
            id: input.id,
            pack_id: input.packId,
            title: input.title,
            position: input.position,
            mime: input.mime,
            image_base64: input.base64,
          });
          if (error) throw error;
          return { id: input.id };
        },
      }),
      apiDelete({
        name: "deleteSticker",
        input: z.object({ id: Id }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("stickers").delete().eq("user_id", userId).eq("id", input.id);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
