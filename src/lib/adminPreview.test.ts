import { afterEach, describe, expect, it, vi } from "vitest";
import { adminPreviewFetch, beginAdminPreview, isPreviewRequestAllowed } from "./adminPreview";

afterEach(() => vi.unstubAllGlobals());

describe("Painel em somente leitura", () => {
  it("bloqueia gravações, exclusões e ações Evolution durante a prévia", async () => {
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    const release = beginAdminPreview();
    try {
      for (const [path, method] of [["/rest/v1/payment_settings", "PATCH"], ["/rest/v1/internal_notice_reads", "POST"], ["/rest/v1/profiles", "DELETE"], ["/functions/v1/evolution-api", "POST"], ["/rest/v1/rpc/system_maintenance", "POST"]]) {
        const response = await adminPreviewFetch(`https://example.test${path}`, { method });
        expect(response.status).toBe(403);
      }
      expect(network).not.toHaveBeenCalled();
    } finally { release(); }
  });

  it("permite consultas do painel e restaura gravações do master ao fechar", async () => {
    const network = vi.fn().mockResolvedValue(new Response("[]"));
    vi.stubGlobal("fetch", network);
    const release = beginAdminPreview();
    await adminPreviewFetch("https://example.test/rest/v1/appointments");
    expect(network).toHaveBeenCalledTimes(1);
    release();
    release();
    await adminPreviewFetch("https://example.test/rest/v1/payment_settings", { method: "PATCH" });
    expect(network).toHaveBeenCalledTimes(2);
  });

  it("permite apenas RPCs de consulta e renovação da sessão, nunca login ou logout", () => {
    expect(isPreviewRequestAllowed("https://example.test/rest/v1/rpc/search_admin_clients", "POST")).toBe(true);
    expect(isPreviewRequestAllowed("https://example.test/rest/v1/rpc/set_app_access_enabled", "POST")).toBe(false);
    expect(isPreviewRequestAllowed("https://example.test/auth/v1/token?grant_type=password", "POST")).toBe(false);
    expect(isPreviewRequestAllowed("https://example.test/auth/v1/logout", "POST")).toBe(false);
    expect(isPreviewRequestAllowed("https://example.test/auth/v1/token?grant_type=refresh_token", "POST")).toBe(true);
  });
});