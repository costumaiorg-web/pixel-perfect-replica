import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

const REPORTS_PER_HOUR = 5;

async function hashIp(request: Request): Promise<string> {
  const ip =
    request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`memenova-report:${ip}`));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export const Route = createFileRoute("/api/public/reports")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createTakedownReport",
        summary: "Report a picture for copyright, privacy or offensive content. Needs no account.",
        public: true,
        input: z.object({
          assetId: z.string().min(1).max(200),
          imageUrl: z.string().min(1).max(2000),
          sourceName: z.string().min(1).max(200),
          sourceUrl: z.string().min(1).max(2000),
          reason: z.enum(["copyright", "privacy", "offensive", "other"]),
          details: z.string().trim().max(2000).optional(),
          contactEmail: z.email().max(320).optional(),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, request }) => {
          // The table is closed to the app's users; only this server step writes to it.
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const ipHash = await hashIp(request);
          const windowStart = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000).toISOString();

          const { data: limit } = await supabaseAdmin
            .from("report_rate_limits")
            .select("count")
            .eq("ip_hash", ipHash)
            .eq("window_start", windowStart)
            .maybeSingle();
          if ((limit?.count ?? 0) >= REPORTS_PER_HOUR) {
            throw apiError(429, "Too many reports from this device. Try again in an hour.");
          }
          const { error: limitError } = await supabaseAdmin
            .from("report_rate_limits")
            .upsert({ ip_hash: ipHash, window_start: windowStart, count: (limit?.count ?? 0) + 1 });
          if (limitError) throw limitError;

          const { data, error } = await supabaseAdmin
            .from("takedown_reports")
            .insert({
              asset_id: input.assetId,
              image_url: input.imageUrl,
              source_name: input.sourceName,
              source_url: input.sourceUrl,
              reason: input.reason,
              details: input.details ?? "",
              contact_email: input.contactEmail ?? null,
            })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
    ),
  },
});
