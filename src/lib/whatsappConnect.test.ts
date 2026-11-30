import { describe, expect, it, vi } from "vitest";
import { requestConnectionQr } from "../../supabase/functions/_shared/whatsappConnect";

describe("Conexão QR sem desconexão", () => {
  it("não desconecta nem solicita QR quando já está conectada", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ instance: { state: "open" } }));
    expect(await requestConnectionQr("https://example.test", "Rosa de Lis", {}, request)).toEqual({ alreadyConnected: true });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toBe("https://example.test/instance/connectionState/Rosa%20de%20Lis");
  });
  it("retorna somente QR da instância existente, sem credenciais ou criação", async () => {
    const request = vi.fn().mockResolvedValueOnce(Response.json({ instance: { state: "close" } })).mockResolvedValueOnce(Response.json({ qrcode: { base64: "image" }, hash: { apikey: "provider-secret" }, instance: { owner: "private" } }));
    expect(await requestConnectionQr("https://example.test", "Rosa de Lis", {}, request)).toEqual({ base64: "image", code: undefined });
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toBe("https://example.test/instance/connect/Rosa%20de%20Lis");
    expect(request.mock.calls.every(call => !call[1]?.method || call[1].method === "GET")).toBe(true);
  });
  it("não cria uma instância ausente nem vaza o erro do provedor", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ apikey: "secret" }, { status: 404 }));
    const result = await requestConnectionQr("https://example.test", "Rosa de Lis", {}, request);
    expect(result.error).toContain("Peça ao master");
    expect(request).toHaveBeenCalledTimes(1);
  });
});