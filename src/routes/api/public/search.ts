import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { SearchFilter, SearchResult } from "@/lib/api-schemas/meme";
import { aggregateSearch } from "@/lib/meme-search/providers.server";

export const Route = createFileRoute("/api/public/search")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchMemes",
        summary: "Search memes, reaction pictures, cutouts and GIFs across every legal source.",
        public: true,
        input: z.object({
          q: z.string().max(120).optional(),
          filter: SearchFilter.optional(),
          cursor: z.number().int().min(0).max(10).optional(),
        }),
        output: SearchResult,
        handler: async ({ input, supabase }) => {
          const result = await aggregateSearch(input.q ?? "", input.filter ?? "all", input.cursor ?? 0);
          // Pictures removed after a takedown request never come back in results.
          const { data: blocked } = await supabase.from("blocked_assets").select("asset_id").limit(1000);
          const removed = new Set((blocked ?? []).map((row) => row.asset_id));
          return removed.size === 0 ? result : { ...result, items: result.items.filter((item) => !removed.has(item.id)) };
        },
      }),
    ),
  },
});
