import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Creator, Stats } from "@/lib/api-schemas/social";
import { statsFor, toCreators } from "@/lib/social.server";

const PAGE = 30;

export const Route = createFileRoute("/api/public/follows")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listFollows",
        summary: "Followers or following of a profile the caller may see. Private people are left out.",
        public: true,
        input: z.object({
          id: z.uuid(),
          direction: z.enum(["followers", "following"]),
          cursor: z.number().int().min(0).max(100).optional(),
        }),
        output: z.object({ creators: z.array(Creator), nextCursor: z.number().nullable() }),
        handler: async ({ input, supabase, userId }) => {
          const cursor = input.cursor ?? 0;
          const { data, error } = await supabase.rpc("list_follow_profiles", {
            target: input.id,
            direction: input.direction,
            page_size: PAGE,
            page_offset: cursor * PAGE,
          });
          if (error) throw error;
          const creators = await toCreators(
            supabase,
            data.map((row) => ({ ...row, is_public: true })),
            userId,
          );
          return { creators, nextCursor: data.length === PAGE ? cursor + 1 : null };
        },
      }),
      apiPost({
        name: "followCreator",
        input: z.object({ id: z.uuid() }),
        output: z.object({ isFollowing: z.boolean(), stats: Stats }),
        handler: async ({ input, supabase, userId }) => {
          if (input.id === userId) throw apiError(400, "You can't follow yourself");
          const { error } = await supabase
            .from("follows")
            .upsert({ follower_id: userId, following_id: input.id }, { onConflict: "follower_id,following_id", ignoreDuplicates: true });
          // The database only lets people follow public profiles.
          if (error) throw apiError(404, "Creator not found");
          return { isFollowing: true, stats: await statsFor(supabase, input.id) };
        },
      }),
      apiDelete({
        name: "unfollowCreator",
        input: z.object({ id: z.uuid() }),
        output: z.object({ isFollowing: z.boolean(), stats: Stats }),
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", input.id);
          if (error) throw error;
          return { isFollowing: false, stats: await statsFor(supabase, input.id) };
        },
      }),
    ),
  },
});
