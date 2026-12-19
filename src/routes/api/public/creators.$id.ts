import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Creation, Creator } from "@/lib/api-schemas/social";
import { CREATION_COLUMNS, PROFILE_COLUMNS, toCreations, toCreators } from "@/lib/social.server";

const PAGE = 24;

export const Route = createFileRoute("/api/public/creators/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getCreator",
        summary: "A public creator's profile with their published creations. Private profiles answer not found.",
        public: true,
        input: z.object({ id: z.uuid(), cursor: z.number().int().min(0).max(50).optional() }),
        output: z.object({ creator: Creator, creations: z.array(Creation), nextCursor: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const { data: row, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", input.id).maybeSingle();
          if (error) throw error;
          // A private profile is only its owner's to open; to everyone else it does not exist.
          if (!row || (!row.is_public && row.id !== userId)) throw apiError(404, "Creator not found");
          const cursor = input.cursor ?? 0;
          const { data: rows, error: listError } = await supabase
            .from("creations")
            .select(CREATION_COLUMNS)
            .eq("user_id", input.id)
            .eq("is_public", true)
            .order("published_at", { ascending: false })
            .order("id")
            .range(cursor * PAGE, cursor * PAGE + PAGE - 1);
          if (listError) throw listError;
          const [creators, creations] = await Promise.all([toCreators(supabase, [row], userId), toCreations(supabase, rows)]);
          const creator = creators[0];
          if (!creator) throw apiError(404, "Creator not found");
          return { creator, creations, nextCursor: rows.length === PAGE ? cursor + 1 : null };
        },
      }),
    ),
  },
});
