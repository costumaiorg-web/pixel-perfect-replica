// Browser versions of the save, share and copy actions; files.ts holds the phone's.
export type SaveOutcome = "saved" | "denied" | "unavailable";
export type ShareOutcome = "shared" | "unavailable";
export type CopyOutcome = "copied" | "unavailable";

function toBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function download(base64: string, mime: string, name: string) {
  const link = document.createElement("a");
  link.href = `data:${mime};base64,${base64}`;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function saveImage(base64: string, mime: string, name: string): Promise<SaveOutcome> {
  download(base64, mime, name);
  return "saved";
}

export async function shareImage(base64: string, mime: string, name: string): Promise<ShareOutcome> {
  const file = new File([toBlob(base64, mime)], name, { type: mime });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch {
      return "unavailable";
    }
  }
  download(base64, mime, name);
  return "shared";
}

export async function copyImage(base64: string, mime: string): Promise<CopyOutcome> {
  if (mime !== "image/png" || typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return "unavailable";
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": toBlob(base64, mime) })]);
    return "copied";
  } catch {
    return "unavailable";
  }
}

export async function copyText(text: string): Promise<CopyOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "unavailable";
  }
}

export async function persistSticker(base64: string, mime: string, _name: string): Promise<string> {
  return `data:${mime};base64,${base64}`;
}
