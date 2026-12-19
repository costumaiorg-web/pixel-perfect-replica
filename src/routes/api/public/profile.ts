import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers, apiPatch } from "@/lib/api-route";
import type { Json } from "@/integrations/supabase/types";

// The person's synced preferences. Every field is optional so a new app version can add one.
const Preferences = z.object({
  themeId: z.string().max(40).optional(),
  appearance: z.enum(["system", "light", "dark"]).optional(),
  fastMode: z.boolean().optional(),
  exportFormat: z.enum(["webp", "png"]).optional(),
  outline: z.boolean().optional(),
  outlineWidth: z.number().int().min(0).max(40).optional(),
});

const Profile = z.object({ displayName: z.string(), preferences: Preferences });

function toProfile(row: { display_name: string; settings: Json }) {
  const parsed = Preferences.safeParse(row.settings);
  return { displayName: row.display_name, preferences: parsed.success ? parsed.data : {} };
}

export const Route = createFileRoute("/api/public/profile")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProfile",
        output: Profile,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("profiles").select("display_name, settings").eq("id", userId).maybeSingle();
          if (error) throw error;
          if (data) return toProfile(data);
          // An account made before profiles existed gets its row on first read.
          const { data: created, error: createError } = await supabase
            .from("profiles")
            .insert({ id: userId })
            .select("display_name, settings")
            .single();
          if (createError) throw createError;
          return toProfile(created);
        },
      }),
      apiPatch({
        name: "updateProfile",
        input: z.object({ displayName: z.string().trim().max(40).optional(), preferences: Preferences.optional() }),
        output: Profile,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .upsert({
              id: userId,
              ...(input.displayName !== undefined ? { display_name: input.displayName } : {}),
              ...(input.preferences !== undefined ? { settings: input.preferences } : {}),
              updated_at: new Date().toISOString(),
            })
            .select("display_name, settings")
            .single();
          if (error) throw error;
          return toProfile(data);
        },
      }),
      apiDelete({
        name: "deleteAccount",
        summary: "Deletes the signed-in account with its profile, favorites and sticker packs.",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          // Removing the account needs the privileged client; it acts only on the verified caller.
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
