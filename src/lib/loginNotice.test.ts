import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { JAQUELINE_ID, WALLISTON_ID, notifyMasterOfLogin } from "../../supabase/functions/login/loginNotice";

function setup(enabled = "true", masterAdmin = true) {
  const roleEq = vi.fn();
  const profileEq = vi.fn();
  const saveNotice = vi.fn(async (_notice: Record<string, unknown>, _options: Record<string, unknown>) => ({ error: null }));
  const suppressNotice = vi.fn((_values: Record<string, unknown>) => ({ eq: vi.fn(async () => ({ error: null })) }));
  const db = {
    from: vi.fn((table: string) => {
      const chain: any = {
        upsert: saveNotice,
        update: suppressNotice,
        select: vi.fn(() => chain),
        eq: vi.fn((...args) => { (table === "user_roles" ? roleEq : profileEq)(...args); return chain; }),
        maybeSingle: vi.fn(async () => ({ data: table === "user_roles" ? (masterAdmin ? { user_id: WALLISTON_ID } : null) : { phone: "31999990000" }, error: null })),
        in: vi.fn(async () => ({ data: [
          { key: "evolution_enabled", value: enabled }, { key: "evolution_api_url", value: "https://evolution.example.test" },
          { key: "evolution_api_key", value: "test-only-key" }, { key: "evolution_instance_name", value: "Rosa de Lis" },
        ], error: null })),
      };
      return chain;
    }),
    rpc: vi.fn(async () => ({ data: true, error: null })),
  };
  const send = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
  return { db, send, roleEq, profileEq, saveNotice, suppressNotice };
}

describe("Aviso de login da Jaqueline ao master", () => {
  beforeAll(() => vi.stubGlobal("AbortSignal", { timeout: () => new AbortController().signal }));
  afterAll(() => vi.unstubAllGlobals());
  it("envia ao telefone do Walliston sem depender de uma sessão dele", async () => {
    const { db, send, roleEq, profileEq } = setup();
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login-123", new Date("2026-11-30T13:04:00Z"), send)).toBe("sent");
    expect(roleEq).toHaveBeenCalledWith("user_id", WALLISTON_ID);
    expect(roleEq).toHaveBeenCalledWith("role", "admin");
    expect(profileEq).toHaveBeenCalledWith("user_id", WALLISTON_ID);
    expect(JSON.parse(String(send.mock.calls[0]?.[1]?.body)).number).toBe("5531999990000");
  });
  it("não envia para logins de outras contas", async () => {
    const { db, send } = setup();
    expect(await notifyMasterOfLogin(db, WALLISTON_ID, "admin", "other", undefined, send)).toBe("not-target");
    expect(db.from).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("exige que Jaqueline seja administradora", async () => {
    const { db, send } = setup();
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "user", "login", undefined, send)).toBe("not-target");
    expect(send).not.toHaveBeenCalled();
  });
  it("não envia se Walliston não tiver o papel admin", async () => {
    const { db, send } = setup("true", false);
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login", undefined, send)).toBe("no-master");
    expect(send).not.toHaveBeenCalled();
  });
  it("respeita a integração desativada", async () => {
    const { db, send, saveNotice, suppressNotice } = setup("false");
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login", undefined, send)).toBe("disabled");
    expect(send).not.toHaveBeenCalled();
    expect(saveNotice).toHaveBeenCalledWith(expect.objectContaining({ id: "login", recipient_user_id: WALLISTON_ID, frequency: "once", is_active: true }), { onConflict: "id", ignoreDuplicates: true });
    expect(suppressNotice).not.toHaveBeenCalled();
  });
  it("mantém aviso pendente se a instância desconectada rejeitar o envio", async () => {
    const { db, send, saveNotice, suppressNotice } = setup();
    send.mockResolvedValue(new Response("{}", { status: 400 }));
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login", undefined, send)).toBe("send-failed");
    expect(saveNotice).toHaveBeenCalledWith(expect.objectContaining({ recipient_user_id: WALLISTON_ID, is_active: true }), expect.anything());
    expect(suppressNotice).not.toHaveBeenCalled();
  });
  it("mantém aviso pendente se o WhatsApp não responder", async () => {
    const { db, send, saveNotice, suppressNotice } = setup();
    send.mockRejectedValue(new Error("timeout"));
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login", undefined, send)).toBe("send-failed");
    expect(saveNotice).toHaveBeenCalledTimes(1);
    expect(suppressNotice).not.toHaveBeenCalled();
  });
  it("suprime aviso no sistema após envio aceito pelo WhatsApp", async () => {
    const { db, send, suppressNotice } = setup();
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login", undefined, send)).toBe("sent");
    expect(suppressNotice).toHaveBeenCalledWith({ is_active: false });
  });
  it("não repete o envio do mesmo evento", async () => {
    const { db, send } = setup();
    db.rpc.mockResolvedValue({ data: false, error: null });
    expect(await notifyMasterOfLogin(db, JAQUELINE_ID, "admin", "login-123", undefined, send)).toBe("duplicate");
    expect(db.rpc).toHaveBeenCalledWith("claim_whatsapp_send", { p_key: `staff-login:login-123:${WALLISTON_ID}`, p_source: "staff-login" });
    expect(send).not.toHaveBeenCalled();
  });
});