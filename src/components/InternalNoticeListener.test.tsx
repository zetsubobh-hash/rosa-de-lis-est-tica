import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InternalNoticeListener from "./InternalNoticeListener";
import AdminInternalNotices from "./admin/AdminInternalNotices";
import { MASTER_ADMIN_ID } from "@/lib/internalNotices";

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
const toastFn = vi.hoisted(() => vi.fn());
const insertRead = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
const noticesResult = vi.hoisted(() => ({ data: [] as any[], error: null }));
const readsResult = vi.hoisted(() => ({ data: [] as any[], error: null }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authState }));
vi.mock("sonner", () => ({ toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "internal_notices") {
        return {
          select: () => ({
            order: async () => noticesResult,
            eq: () => ({
              eq: () => ({
                order: async () => noticesResult,
              }),
            }),
          }),
        };
      }
      if (table === "internal_notice_reads") {
        return {
          select: () => ({ ...readsResult, eq: async () => readsResult }),
          insert: insertRead,
        };
      }
      if (table === "user_roles") return { select: () => ({ in: async () => ({ data: [{ user_id: "user-jaq", role: "admin" }] }) }) };
      if (table === "profiles") return { select: () => ({ in: async () => ({ data: [{ user_id: "user-jaq", full_name: "Jaqueline", username: "jaqueline" }] }) }) };
      return { select: () => ({ in: async () => ({ data: [], error: null }) }) };
    },
  },
}));

beforeEach(() => {
  sessionStorage.clear();
  toastFn.mockReset();
  insertRead.mockClear();
  noticesResult.data = [];
  readsResult.data = [];
  authState.loading = false;
});
afterEach(() => cleanup());

describe("Exibição e restrição dos Avisos internos", () => {
  it("master reproduz somente avisos pendentes da Jaqueline sem gravar leitura ao confirmar", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    noticesResult.data = [
      { id: "jaq-new", recipient_user_id: "user-jaq", title: "Informativo", message: "Aviso importante", is_active: true, frequency: "once", created_at: "2026-11-30T12:00:00Z" },
      { id: "jaq-read", recipient_user_id: "user-jaq", is_active: true, frequency: "once", created_at: "2026-11-30T12:00:00Z" },
      { id: "other", recipient_user_id: "other-admin", is_active: true, frequency: "every_login", created_at: "2026-11-30T12:00:00Z" },
    ];
    readsResult.data = [{ notice_id: "jaq-read", dismissed_at: "2026-11-30T12:05:00Z" }];
    render(<AdminInternalNotices />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Visão da Jaqueline" })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Visão da Jaqueline" }));
    fireEvent.click(screen.getByRole("button", { name: "Reproduzir avisos" }));
    expect(toastFn).toHaveBeenCalledTimes(1);
    expect(toastFn.mock.calls[0][1].id).toBe("internal-notice-preview-jaq-new");
    toastFn.mock.calls[0][1].action.onClick();
    toastFn.mock.calls[0][1].onDismiss();
    expect(insertRead).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("internal_notices_shown:user-jaq")).toBeNull();
  });

  it("exibe aviso de exibição única ao destinatário e grava leitura ao confirmar", async () => {
    authState.user = { id: "user-jaq" };
    noticesResult.data = [
      { id: "n1", recipient_user_id: "user-jaq", title: "Informativo", message: "Aviso importante", is_active: true, frequency: "once", created_at: "2026-11-30T12:00:00Z", updated_at: "2026-11-30T12:00:00Z" },
    ];
    render(<InternalNoticeListener />);
    await waitFor(() => expect(toastFn).toHaveBeenCalledTimes(1));
    expect(toastFn).toHaveBeenCalledWith("Informativo", expect.objectContaining({ description: "Aviso importante", duration: Infinity }));
    const opts = toastFn.mock.calls[0][1];
    opts.action.onClick();
    expect(insertRead).toHaveBeenCalledWith({ notice_id: "n1", user_id: "user-jaq" });
  });

  it("exibe aviso 'sempre que entrar' sem gravar leitura permanente e reexibe após logout/login", async () => {
    authState.user = { id: "user-jaq" };
    noticesResult.data = [
      { id: "n2", recipient_user_id: "user-jaq", title: "Lembrete", message: "Sempre ao entrar", is_active: true, frequency: "every_login", created_at: "2026-11-30T12:00:00Z", updated_at: "2026-11-30T12:00:00Z" },
    ];
    const { rerender } = render(<InternalNoticeListener />);
    await waitFor(() => expect(toastFn).toHaveBeenCalledTimes(1));
    toastFn.mock.calls[0][1].action.onClick();
    expect(insertRead).not.toHaveBeenCalled();

    // Simulate logout then new login
    authState.user = null;
    rerender(<InternalNoticeListener />);
    authState.user = { id: "user-jaq" };
    rerender(<InternalNoticeListener />);
    await waitFor(() => expect(toastFn).toHaveBeenCalledTimes(2));
  });

  it("bloqueia o painel de Avisos internos para usuários que não são master", () => {
    authState.user = { id: "other-admin-id" };
    render(<AdminInternalNotices />);
    expect(screen.getByRole("alert")).toHaveTextContent("Área exclusiva do administrador master.");
  });
  it("mantém o aviso do Walliston aberto e registra leitura somente quando ele fecha", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    noticesResult.data = [{ id: "login-notice", recipient_user_id: MASTER_ADMIN_ID, title: "Jaqueline entrou no app", message: "Entrada registrada", frequency: "once", is_active: true }];
    render(<InternalNoticeListener />);
    await waitFor(() => expect(toastFn).toHaveBeenCalledTimes(1));
    expect(insertRead).not.toHaveBeenCalled();
    const options = toastFn.mock.calls[0][1];
    expect(options.duration).toBe(Infinity);
    expect(options.closeButton).toBe(true);
    options.onDismiss();
    expect(insertRead).toHaveBeenCalledWith({ notice_id: "login-notice", user_id: MASTER_ADMIN_ID });
  });
  it("não volta a exibir um aviso fechado no próximo login do master", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    noticesResult.data = [{ id: "login-notice", recipient_user_id: MASTER_ADMIN_ID, title: "Jaqueline entrou no app", message: "Entrada registrada", frequency: "once", is_active: true }];
    readsResult.data = [{ notice_id: "login-notice" }];
    render(<InternalNoticeListener />);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(toastFn).not.toHaveBeenCalled();
  });
});