import { File, Paths } from "expo-file-system";

import { Clipboard, MediaLibrary, Sharing } from "./native-optional";

export type SaveOutcome = "saved" | "denied" | "unavailable";
export type ShareOutcome = "shared" | "unavailable";
export type CopyOutcome = "copied" | "unavailable";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LOOKUP = new Uint8Array(256);
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET.charCodeAt(i)] = i;

function decodeBase64(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/]/g, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let offset = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = LOOKUP[clean.charCodeAt(i)] ?? 0;
    const b = LOOKUP[clean.charCodeAt(i + 1)] ?? 0;
    const c = LOOKUP[clean.charCodeAt(i + 2)] ?? 0;
    const d = LOOKUP[clean.charCodeAt(i + 3)] ?? 0;
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (offset < bytes.length) bytes[offset++] = (triple >> 16) & 255;
    if (offset < bytes.length) bytes[offset++] = (triple >> 8) & 255;
    if (offset < bytes.length) bytes[offset++] = triple & 255;
  }
  return bytes;
}

function writeFile(directory: typeof Paths.cache, name: string, base64: string): string {
  const file = new File(directory, name);
  if (file.exists) file.delete();
  file.create();
  file.write(decodeBase64(base64));
  return file.uri;
}

/** Saves a picture to the phone's photo library, asking for add-only access the first time. */
export async function saveImage(base64: string, _mime: string, name: string): Promise<SaveOutcome> {
  if (!MediaLibrary) return "unavailable";
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) return "denied";
  await MediaLibrary.saveToLibraryAsync(writeFile(Paths.cache, name, base64));
  return "saved";
}

/** Opens the system share sheet with the picture: WhatsApp, TikTok, Messages and the rest. */
export async function shareImage(base64: string, mime: string, name: string): Promise<ShareOutcome> {
  if (!Sharing || !(await Sharing.isAvailableAsync())) return "unavailable";
  await Sharing.shareAsync(writeFile(Paths.cache, name, base64), { mimeType: mime, dialogTitle: "Share" });
  return "shared";
}

/** Copies the picture itself where the clipboard takes it (PNG and JPEG). */
export async function copyImage(base64: string, mime: string): Promise<CopyOutcome> {
  if (!Clipboard || (mime !== "image/png" && mime !== "image/jpeg")) return "unavailable";
  await Clipboard.setImageAsync(base64);
  return "copied";
}

export async function copyText(text: string): Promise<CopyOutcome> {
  if (!Clipboard) return "unavailable";
  await Clipboard.setStringAsync(text);
  return "copied";
}

/** Keeps a finished sticker on this phone and returns where it lives. */
export async function persistSticker(base64: string, _mime: string, name: string): Promise<string> {
  return writeFile(Paths.document, name, base64);
}
