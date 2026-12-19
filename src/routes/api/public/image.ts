import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { IMAGE_HOSTS } from "@/lib/meme-search/providers.server";

const MAX_BYTES = 4 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export const Route = createFileRoute("/api/public/image")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "fetchImage",
        summary: "The bytes of a search result's picture, for saving, sharing and the sticker editor.",
        public: true,
        input: z.object({ url: z.string().max(2000) }),
        output: z.object({ base64: z.string(), mime: z.string(), bytes: z.number() }),
        handler: async ({ input }) => {
          let target: URL;
          try {
            target = new URL(input.url);
          } catch {
            throw apiError(400, "That picture address is not valid");
          }
          if (target.protocol !== "https:" || !IMAGE_HOSTS.includes(target.hostname)) {
            throw apiError(400, "That picture is not from a supported source");
          }
          const response = await fetch(target.toString(), {
            headers: { "User-Agent": "MemeNova/1.0 (meme search app)" },
            signal: AbortSignal.timeout(10000),
            redirect: "follow",
          });
          if (!response.ok) throw apiError(502, "The source did not return the picture");
          const mime = (response.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
          if (!mime.startsWith("image/")) throw apiError(502, "The source did not return a picture");
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.length > MAX_BYTES) throw apiError(413, "That picture is too large to save here");
          return { base64: toBase64(bytes), mime, bytes: bytes.length };
        },
      }),
    ),
  },
});
