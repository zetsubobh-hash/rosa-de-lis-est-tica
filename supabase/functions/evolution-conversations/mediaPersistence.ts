import { detectedImageMime } from "./storedMedia.ts";
import { detectedAudioMime, toBytes } from "./whatsappMedia.ts";

export const MEDIA_BUCKET = "whatsapp-media";
type Media = { base64: string; mimetype?: string; mimeType?: string };
type Storage = { from(bucket: string): {
  download(path: string): Promise<{ data: Blob | null; error: unknown }>;
  upload(path: string, bytes: Uint8Array, options: object): Promise<{ error: unknown }>;
} };

export async function mediaObjectPath(instance: string, jid: string, id: string, converted = false) {
  const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))))
    .map(b => b.toString(16).padStart(2, "0")).join("");
  return `${await hash(instance)}/${await hash(JSON.stringify([jid, id]))}/${converted ? "browser" : "original"}`;
}

export function validatedMedia(media: Media, kind: string) {
  const bytes = toBytes(media.base64);
  if (!bytes?.length || bytes.length > 20_000_000) return null;
  const mime = detectedImageMime(bytes) || detectedAudioMime(bytes)
    || String(media.mimetype || media.mimeType || "").split(";")[0].trim().toLowerCase();
  const allowed = kind === "image" || kind === "sticker" ? /^image\/(jpeg|png|webp|gif)$/
    : kind === "audio" ? /^audio\/(ogg|mpeg|mp4|aac|wav|webm|opus)$/
    : kind === "video" ? /^video\/(mp4|webm|quicktime)$/
    : /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|vnd\.ms-(excel|powerpoint))|text\/plain)$/;
  if (!allowed.test(mime)) return null;
  if (["image", "sticker"].includes(kind) && !detectedImageMime(bytes)) return null;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { bytes, mimetype: mime, base64: btoa(binary) };
}

export async function readSavedMedia(storage: Storage, path: string, kind: string, diag: string[]) {
  try {
    const { data, error } = await storage.from(MEDIA_BUCKET).download(path);
    if (error || !data || data.size > 20_000_000) { diag.push("app_storage:missing"); return null; }
    const bytes = new Uint8Array(await data.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const media = validatedMedia({ base64: btoa(binary), mimetype: data.type }, kind);
    diag.push(media ? "app_storage:hit" : "app_storage:invalid");
    return media;
  } catch { diag.push("app_storage:read_failed"); return null; }
}

export async function saveRecoveredMedia(storage: Storage, path: string, media: Media, kind: string, diag: string[]) {
  const valid = validatedMedia(media, kind);
  if (!valid) { diag.push("app_storage:invalid"); return false; }
  try {
    // Never overwrite an original, even when simultaneous requests recover it.
    const { error } = await storage.from(MEDIA_BUCKET).upload(path, valid.bytes, { contentType: valid.mimetype, upsert: false });
    if (error) {
      const existing = await readSavedMedia(storage, path, kind, diag);
      if (existing) return true;
      diag.push("app_storage:write_failed"); return false;
    }
    diag.push("app_storage:saved"); return true;
  } catch { diag.push("app_storage:write_failed"); return false; }
}