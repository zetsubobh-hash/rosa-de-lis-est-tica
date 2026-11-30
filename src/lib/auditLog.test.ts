import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const calls: { table: string; payload: any }[] = [];
  const data: Record<string, any> = {};
  const makeQuery = (table: string) => {
    const q: any = {
      select: () => q,
      eq: () => q,
      in: () => q,
      maybeSingle: async () => ({ data: data[table] ?? null }),
      insert: async (payload: any) => {
        calls.push({ table, payload });
        return { error: null };
      },
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: data[table] ?? [] }).then(resolve),
    };
    return q;
  };
  return { calls, data, makeQuery, userId: "11111111-1111-1111-1111-111111111111" };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: { id: h.userId } } }),
    },
    from: (table: string) => h.makeQuery(table),
  },
}));

import { logAudit } from "./auditLog";

const insertedAudit = () =>
  h.calls.filter((c) => c.table === "audit_logs").map((c) => c.payload);

describe("Auditoria de parceiros", () => {
  beforeEach(() => {
    h.calls.length = 0;
    for (const key of Object.keys(h.data)) delete h.data[key];
  });

  it("registra o parceiro pelo nome do cadastro de parceiros quando ele não tem perfil", async () => {
    h.data.profiles = null;
    h.data.partners = { full_name: "Camila Souza" };
    h.data.user_roles = [{ role: "partner" }];

    await logAudit({ action: "reschedule_appointment", details: { novo_horario: "14:00" } });

    const [row] = insertedAudit();
    expect(row).toMatchObject({
      user_id: h.userId,
      user_name: "Camila Souza",
      user_role: "partner",
      action: "reschedule_appointment",
      details: { novo_horario: "14:00" },
    });
  });

  it("usa o nome do perfil e o perfil admin quando o admin tem cadastro completo", async () => {
    h.data.profiles = { full_name: "Walliston Ademir" };
    h.data.user_roles = [{ role: "admin" }];

    await logAudit({ action: "navigate_tab", details: { tab: "audit-log" } });

    const [row] = insertedAudit();
    expect(row).toMatchObject({
      user_name: "Walliston Ademir",
      user_role: "admin",
      action: "navigate_tab",
    });
  });

  it("grava o registro mesmo sem nome conhecido, em vez de perder a ação do parceiro", async () => {
    h.data.profiles = null;
    h.data.partners = null;
    h.data.user_roles = [{ role: "partner" }];

    await logAudit({ action: "open_anamnesis", details: { cliente: "Fernanda Cristina" } });

    const [row] = insertedAudit();
    expect(row).toMatchObject({
      user_name: "Desconhecido",
      user_role: "partner",
      action: "open_anamnesis",
      details: { cliente: "Fernanda Cristina" },
    });
  });
});
