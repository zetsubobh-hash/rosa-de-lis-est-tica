import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminAuditLog from "./AdminAuditLog";

const query = vi.hoisted(() => {
  const q: Record<string, any> = {};
  for (const method of ["select", "order", "limit", "eq", "gte", "lt"]) q[method] = vi.fn(() => q);
  q.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
  return q;
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => table === "audit_logs" ? query : { select: () => ({ in: async () => ({ data: [] }) }) },
} }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); });

describe("Consulta histórica da auditoria", () => {
  it("consulta desde o início local de um dia anterior e inclui todo o dia final", async () => {
    render(<AdminAuditLog />);
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-11-10" } });
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-11-11" } });
    await waitFor(() => expect(query.gte).toHaveBeenCalledWith("created_at", new Date("2026-11-10T00:00:00").toISOString()));
    expect(query.lt).toHaveBeenCalledWith("created_at", new Date("2026-11-12T00:00:00").toISOString());
  });

  it("não consulta um período invertido e remove os limites ao selecionar todas as datas", async () => {
    render(<AdminAuditLog />);
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2026-11-20" } });
    await waitFor(() => expect(query.gte).toHaveBeenCalled());
    vi.clearAllMocks();
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2026-11-10" } });
    expect(query.select).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Todas as datas" }));
    await waitFor(() => expect(query.select).toHaveBeenCalled());
    expect(query.gte).not.toHaveBeenCalled();
    expect(query.lt).not.toHaveBeenCalled();
  });
});