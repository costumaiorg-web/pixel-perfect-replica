import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers, apiPut } from "@/lib/api-route";

const PackId = z.string().min(1).max(60);

const StickerSummary = z.object({ id: z.string(), title: z.string(), createdAt: z.iso.datetime({ offset: true }) });
const Pack = z.object({ id: z.string(), name: z.string(), stickers: z.array(StickerSummary) });

export const Route = createFileRoute("/api/public/packs")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPacks",
        summary: "The person's sticker packs in order, without the sticker pictures.",
        output: z.object({ packs: z.array(Pack) }),
        handler: async ({ supabase, userId }) => {
          const { data: packs, error } = await supabase
            .from("sticker_packs")
            .select("id, name, position")
            .eq("user_id", userId)
            .order("position")
            .order("id")
            .limit(200);
          if (error) throw error;
          const { data: stickers, error: stickerError } = await supabase
            .from("stickers")
            .select("id, pack_id, title, position, created_at")
            .eq("user_id", userId)
            .order("position")
            .order("id")
            .limit(1000);
          if (stickerError) throw stickerError;
          return {
            packs: packs.map((pack) => ({
              id: pack.id,
              name: pack.name,
              stickers: stickers
                .filter((sticker) => sticker.pack_id === pack.id)
                .map((sticker) => ({
                  id: sticker.id,
                  title: sticker.title,
                  createdAt: new Date(sticker.created_at).toISOString(),
                })),
            })),
          };
        },
      }),
      apiPut({
        name: "savePack",
        summary: "Creates or renames a pack, sets its place, and sets the order of its stickers.",
        input: z.object({
          id: PackId,
          name: z.string().trim().min(1).max(60),
          position: z.number().int().min(0).max(1000),
          stickerOrder: z.array(z.string().min(1).max(60)).max(120).optional(),
        }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("sticker_packs")
            .upsert({ user_id: userId, id: input.id, name: input.name, position: input.position });
          if (error) throw error;
          for (const [position, stickerId] of (input.stickerOrder ?? []).entries()) {
            const { error: orderError } = await supabase
              .from("stickers")
              .update({ position })
              .eq("user_id", userId)
              .eq("pack_id", input.id)
              .eq("id", stickerId);
            if (orderError) throw orderError;
          }
          return { id: input.id };
        },
      }),
      apiDelete({
        name: "deletePack",
        input: z.object({ id: PackId }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("sticker_packs").delete().eq("user_id", userId).eq("id", input.id);
          if (error) throw error;
          return { id: input.id };
        },
      }),
    ),
  },
});
