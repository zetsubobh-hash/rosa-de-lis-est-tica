export type AudioMedia = { available: boolean; mime?: string; base64?: string };

// Decode the actual bytes, not just the MIME label or an archived message record.
export async function canDecodeAudio(media: AudioMedia): Promise<boolean> {
  if (!media.available || !media.mime?.startsWith("audio/") || !media.base64) return false;
  let context: OfflineAudioContext | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = atob(media.base64);
    const bytes = Uint8Array.from(raw, char => char.charCodeAt(0));
    context = new OfflineAudioContext(1, 1, 44100);
    const decoded = await Promise.race([
      context.decodeAudioData(bytes.buffer),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("decode timeout")), 12000); }),
    ]);
    return decoded.length > 0 && Number.isFinite(decoded.duration) && decoded.duration > 0;
  } catch { return false; }
  finally { if (timer) clearTimeout(timer); }
}