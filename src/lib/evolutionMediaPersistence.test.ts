import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { Blob as NodeBlob } from "node:buffer";
import { MEDIA_BUCKET, mediaObjectPath, readSavedMedia, saveRecoveredMedia, validatedMedia } from "../../supabase/functions/evolution-conversations/mediaPersistence";

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ioAAAAASUVORK5CYII=";
beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => vi.unstubAllGlobals());
function memoryStorage() {
  const files = new Map<string, Blob>();
  const upload = vi.fn(async (path: string, bytes: Uint8Array, options: any) => {
    if (files.has(path)) return { error: new Error("Duplicate") };
    files.set(path, new NodeBlob([new Uint8Array(bytes)], { type: options.contentType }) as unknown as Blob);
    return { error: null };
  });
  const download = vi.fn(async (path: string) => ({ data: files.get(path) || null, error: null }));
  const from = vi.fn(() => ({ upload, download }));
  return { files, upload, download, from };
}

describe("Persistência de mídias Evolution", () => {
  it("detecta áudio AAC original sem rotulá-lo como MP3", () => {
    expect(validatedMedia({ base64: btoa(String.fromCharCode(0xff, 0xf1, 0x50, 0x80)), mimetype: "audio/aac" }, "audio")?.mimetype).toBe("audio/aac");
  });
  it.each([
    ["image", png, "image/png"], ["audio", "T2dnUw==", "audio/ogg"],
  ])("salva e lê o original %s, mesmo sem acesso ao Evolution", async (kind, base64, mimetype) => {
    const storage = memoryStorage();
    const path = await mediaObjectPath("Rosa de Lis", "contact@s.whatsapp.net", "original-message-id");
    const diag: string[] = [];
    expect(await saveRecoveredMedia(storage, path, { base64, mimetype }, kind, diag)).toBe(true);
    expect(await readSavedMedia(storage, path, kind, diag)).toMatchObject({ base64, mimetype });
    expect(storage.from).toHaveBeenCalledWith(MEDIA_BUCKET);
    expect(storage.upload.mock.calls[0][2]).toMatchObject({ upsert: false, contentType: mimetype });
  });
  it("separa instância, conversa, ID original e versão convertida", async () => {
    const paths = await Promise.all([
      mediaObjectPath("Rosa", "a@lid", "id"), mediaObjectPath("Outra", "a@lid", "id"),
      mediaObjectPath("Rosa", "b@lid", "id"), mediaObjectPath("Rosa", "a@lid", "outro"), mediaObjectPath("Rosa", "a@lid", "id", true),
    ]);
    expect(new Set(paths).size).toBe(5);
    expect(paths[0]).not.toContain("Rosa");
    expect(paths[0]).not.toContain("@lid");
  });
  it("guarda conversão separada sem sobrescrever o áudio original", async () => {
    const storage = memoryStorage(); const diag: string[] = [];
    const path = await mediaObjectPath("Rosa", "a@lid", "id");
    const converted = await mediaObjectPath("Rosa", "a@lid", "id", true);
    await saveRecoveredMedia(storage, path, { base64: "T2dnUw==", mimetype: "audio/ogg" }, "audio", diag);
    await saveRecoveredMedia(storage, converted, { base64: "SUQzBA==", mimetype: "audio/mpeg" }, "audio", diag);
    await saveRecoveredMedia(storage, path, { base64: "SUQzBA==", mimetype: "audio/mpeg" }, "audio", diag);
    expect((await readSavedMedia(storage, path, "audio", diag))?.base64).toBe("T2dnUw==");
    expect((await readSavedMedia(storage, converted, "audio", diag))?.mimetype).toBe("audio/mpeg");
    expect(storage.files.size).toBe(2);
  });
  it("não salva HTML, base64 inválido nem foto falsa", async () => {
    const storage = memoryStorage();
    for (const base64 of ["invalid!", btoa("<html>error</html>")]) {
      expect(await saveRecoveredMedia(storage, "original", { base64, mimetype: "image/jpeg" }, "image", [])).toBe(false);
    }
    expect(storage.upload).not.toHaveBeenCalled();
    expect(validatedMedia({ base64: png, mimetype: "image/jpeg" }, "audio")).toBeNull();
  });
  it("falha de armazenamento não é reportada como cópia permanente salva", async () => {
    const storage = memoryStorage(); storage.upload.mockResolvedValue({ error: new Error("Unavailable") });
    const diag: string[] = [];
    expect(await saveRecoveredMedia(storage, "original", { base64: png, mimetype: "image/png" }, "image", diag)).toBe(false);
    expect(diag).toContain("app_storage:write_failed");
  });
});