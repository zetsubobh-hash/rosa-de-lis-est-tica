import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useUserRole } from "./useUserRole";

const mocks = vi.hoisted(() => ({
  auth: { user: { id: "admin-1" }, loading: false },
  eq: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: mocks.eq }) }) },
}));
afterEach(() => { cleanup(); mocks.eq.mockReset(); });

describe("Navegação durante renovação de sessão", () => {
  it("não volta ao carregamento nem consulta novamente ao renovar o mesmo usuário", async () => {
    mocks.auth = { user: { id: "admin-1" }, loading: false };
    mocks.eq.mockResolvedValue({ data: [{ role: "admin" }] });
    const { result, rerender } = renderHook(() => useUserRole());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAdmin).toBe(true);
    mocks.auth = { user: { id: "admin-1" }, loading: false };
    rerender();
    expect(result.current.loading).toBe(false);
    expect(mocks.eq).toHaveBeenCalledTimes(1);
  });

  it("consulta as permissões novamente quando a conta muda", async () => {
    mocks.auth = { user: { id: "admin-1" }, loading: false };
    mocks.eq.mockResolvedValueOnce({ data: [{ role: "admin" }] });
    const { result, rerender } = renderHook(() => useUserRole());
    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    mocks.eq.mockResolvedValueOnce({ data: [{ role: "partner" }] });
    mocks.auth = { user: { id: "partner-2" }, loading: false };
    rerender();
    await waitFor(() => expect(result.current.isPartner).toBe(true));
    expect(result.current.isAdmin).toBe(false);
    expect(mocks.eq).toHaveBeenLastCalledWith("user_id", "partner-2");
  });
});