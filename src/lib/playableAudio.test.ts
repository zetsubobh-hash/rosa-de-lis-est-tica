import { afterEach, describe, expect, it, vi } from "vitest";
import { canDecodeAudio } from "./playableAudio";

afterEach(() => vi.unstubAllGlobals());
describe("Verificação real de áudios", () => {
  it("não considera um registro sem arquivo como áudio reproduzível", async () => {
    expect(await canDecodeAudio({ available: false })).toBe(false);
    expect(await canDecodeAudio({ available: true, mime: "audio/ogg" })).toBe(false);
  });
  it("exclui bytes que o navegador não consegue decodificar", async () => {
    vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = vi.fn().mockRejectedValue(new Error("invalid audio")); });
    expect(await canDecodeAudio({ available: true, mime: "audio/ogg", base64: "T2dnUw==" })).toBe(false);
  });
  it("inclui somente áudio com amostras e duração real positiva", async () => {
    const decode = vi.fn().mockResolvedValue({ length: 44100, duration: 1 });
    vi.stubGlobal("OfflineAudioContext", class { decodeAudioData = decode; });
    expect(await canDecodeAudio({ available: true, mime: "audio/wav", base64: "UklGRg==" })).toBe(true);
    decode.mockResolvedValue({ length: 0, duration: 0 });
    expect(await canDecodeAudio({ available: true, mime: "audio/wav", base64: "UklGRg==" })).toBe(false);
  });
});