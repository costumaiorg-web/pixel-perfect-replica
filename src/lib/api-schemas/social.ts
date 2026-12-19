import { z } from "zod/v4";

// Lowercase letters, numbers and underscores; 3 to 20 characters.
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

/** Cleans what someone typed into a username: no @, lower case, spaces to underscores. */
export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase().replace(/[\s-]+/g, "_");
}

export const Username = z
  .string()
  .max(40)
  .transform(normalizeUsername)
  .refine((value) => USERNAME_PATTERN.test(value), "Usernames are 3 to 20 letters, numbers or underscores");

export const Stats = z.object({ creations: z.number(), followers: z.number(), following: z.number() });

// What anyone may see of a creator. Never an email address.
export const Creator = z.object({
  id: z.uuid(),
  displayName: z.string(),
  username: z.string().nullable(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  stats: Stats,
  isFollowing: z.boolean(),
  isSelf: z.boolean(),
});

export const CreatorBrief = z.object({
  id: z.uuid(),
  displayName: z.string(),
  username: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

export const Creation = z.object({
  id: z.uuid(),
  title: z.string(),
  caption: z.string(),
  tags: z.array(z.string()),
  imageUrl: z.string(),
  width: z.number(),
  height: z.number(),
  isPublic: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
  templateAssetId: z.string().nullable(),
  templateTitle: z.string().nullable(),
  sourceName: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  attribution: z.string().nullable(),
  creator: CreatorBrief,
});

export const NotificationPrefs = z.object({
  // In-app inbox, per event.
  follows: z.boolean().optional(),
  creations: z.boolean().optional(),
  templates: z.boolean().optional(),
  // Device push, separate from the inbox.
  push: z.boolean().optional(),
});

export const Notification = z.object({
  id: z.uuid(),
  kind: z.enum(["follow", "new_creation", "template_use"]),
  createdAt: z.iso.datetime({ offset: true }),
  read: z.boolean(),
  // How many notices this row stands for when repeated activity is grouped.
  count: z.number(),
  actor: CreatorBrief,
  creation: z.object({ id: z.uuid(), title: z.string(), imageUrl: z.string() }).nullable(),
});

export const Tag = z
  .string()
  .max(40)
  .transform((value) => value.trim().replace(/^#+/, "").toLowerCase().replace(/\s+/g, "-"))
  .refine((value) => value.length > 0 && value.length <= 30, "Tags are 1 to 30 characters");
