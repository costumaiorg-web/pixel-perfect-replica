import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Creator } from "@/lib/api-schemas/social";
import { PROFILE_COLUMNS, toCreators } from "@/lib/social.server";

const PAGE = 20;

export const Route = createFileRoute("/api/public/creators")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "searchCreators",
        summary: "Public creators by name or username. With no search text: recently active public creators.",
        public: true,
        input: z.object({ q: z.string().max(60).optional(), cursor: z.number().int().min(0).max(50).optional() }),
        output: z.object({ creators: z.array(Creator), nextCursor: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const cursor = input.cursor ?? 0;
          // Only letters, numbers, spaces and underscores reach the pattern, so it cannot widen the filter.
          const text = (input.q ?? "").replace(/^@+/, "").replace(/[^\p{L}\p{N}_ ]/gu, " ").trim().slice(0, 40);
          let query = supabase.from("profiles").select(PROFILE_COLUMNS).eq("is_public", true);
          if (text) query = query.or(`username.ilike.%${text.toLowerCase().replace(/ /g, "_")}%,display_name.ilike.%${text}%`);
          const { data, error } = await query
            .order("updated_at", { ascending: false })
            .order("id")
            .range(cursor * PAGE, cursor * PAGE + PAGE - 1);
          if (error) throw error;
          const creators = await toCreators(supabase, data, userId);
          return { creators, nextCursor: data.length === PAGE ? cursor + 1 : null };
        },
      }),
    ),
  },
});
