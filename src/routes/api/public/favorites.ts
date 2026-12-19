import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { MemeAsset } from "@/lib/api-schemas/meme";

export const Route = createFileRoute("/api/public/favorites")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listFavorites",
        output: z.object({ favorites: z.array(MemeAsset) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("favorites")
            .select("asset, created_at, asset_id")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("asset_id")
            .limit(1000);
          if (error) throw error;
          const favorites = [];
          for (const row of data) {
            const parsed = MemeAsset.safeParse(row.asset);
            if (parsed.success) favorites.push(parsed.data);
          }
          return { favorites };
        },
      }),
      apiPost({
        name: "addFavorite",
        input: z.object({ asset: MemeAsset }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase
            .from("favorites")
            .upsert({ user_id: userId, asset_id: input.asset.id, asset: input.asset });
          if (error) throw error;
          return { id: input.asset.id };
        },
      }),
      apiDelete({
        name: "removeFavorite",
        input: z.object({ assetId: z.string().min(1).max(200) }),
        output: z.object({ id: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("favorites").delete().eq("user_id", userId).eq("asset_id", input.assetId);
          if (error) throw error;
          return { id: input.assetId };
        },
      }),
    ),
  },
});
