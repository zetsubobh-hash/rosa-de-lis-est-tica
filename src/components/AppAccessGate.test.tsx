import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AppAccessGate from "./AppAccessGate";
import AdminAppAccess from "./admin/AdminAppAccess";

const state = vi.hoisted(() => ({
  data: { enabled: true, can_manage: false, invoice_notice_enabled: false },
  isError: false,
  user: null as null | { id: string },
  setEnabled: vi.fn().mockResolvedValue(undefined),
  setInvoiceNotice: vi.fn().mockResolvedValue(undefined),
  refetch: vi.fn(),
}));
vi.mock("@/hooks/useAppAccess", () => ({ useAppAccess: () => ({ ...state, isPending: false, authLoading: false }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user, signOut: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { setSession: vi.fn() } } }));

const renderGate = (path = "/") => render(
  <MemoryRouter initialEntries={[path]}>
    <AppAccessGate><Routes>
      <Route path="/" element={<p>Catálogo disponível</p>} />
      <Route path="/admin" element={<p>Painel master disponível</p>} />
      <Route path="/parceiro" element={<p>Agenda disponível</p>} />
      <Route path="/meus-agendamentos" element={<p>Agendamentos do cliente disponíveis</p>} />
    </Routes></AppAccessGate>
  </MemoryRouter>,
);

beforeEach(() => {
  cleanup();
  state.data = { enabled: true, can_manage: false, invoice_notice_enabled: false };
  state.user = null;
  state.isError = false;
  state.setEnabled.mockReset().mockResolvedValue(undefined);
  state.setInvoiceNotice.mockReset().mockResolvedValue(undefined);
});

describe("Bloqueio geral do app", () => {
  it("mantém acesso público quando ligado", () => {
    renderGate();
    expect(screen.getByText("Catálogo disponível")).toBeTruthy();
  });

  it.each([null, { id: "cliente" }, { id: "parceiro" }, { id: "outro-admin" }])(
    "bloqueia visitantes, clientes, parceiros e outros admins quando desligado: %s", user => {
      state.data.enabled = false;
      state.user = user;
      renderGate("/parceiro");
      expect(screen.queryByText("Agenda disponível")).toBeNull();
      expect(screen.getByText("Acesso ao painel suspenso")).toBeTruthy();
    },
  );

  it("preserva acesso do master ao painel para reativação", () => {
    state.data = { enabled: false, can_manage: true, invoice_notice_enabled: false };
    renderGate("/admin");
    expect(screen.getByText("Painel master disponível")).toBeTruthy();
  });

  it("não usa o ID informado no cliente como autorização de master", () => {
    state.data.enabled = false;
    state.user = { id: "4649913b-f48b-470e-b407-251803756157" };
    renderGate("/admin");
    expect(screen.queryByText("Painel master disponível")).toBeNull();
  });

  it("retira o acesso já aberto quando chega o bloqueio", () => {
    const view = renderGate("/parceiro");
    expect(screen.getByText("Agenda disponível")).toBeTruthy();
    state.data.enabled = false;
    view.rerender(<MemoryRouter initialEntries={["/parceiro"]}><AppAccessGate><p>Agenda disponível</p></AppAccessGate></MemoryRouter>);
    expect(screen.queryByText("Agenda disponível")).toBeNull();
  });

  it("não libera acesso se a verificação falhar", () => {
    state.isError = true;
    renderGate("/admin");
    expect(screen.queryByText("Painel master disponível")).toBeNull();
  });

  it("mantém site público online com painéis bloqueados", () => {
    state.data.enabled = false;
    renderGate();
    expect(screen.getByText("Catálogo disponível")).toBeTruthy();
  });

  it("mantém agendamentos do cliente disponíveis com painéis bloqueados", () => {
    state.data.enabled = false;
    state.user = { id: "cliente" };
    renderGate("/meus-agendamentos");
    expect(screen.getByText("Agendamentos do cliente disponíveis")).toBeTruthy();
  });

  it("não interrompe site público quando a consulta de bloqueio falha", () => {
    state.isError = true;
    renderGate();
    expect(screen.getByText("Catálogo disponível")).toBeTruthy();
  });

  it("não oferece controle a outros admins", () => {
    render(<AdminAppAccess />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("só desabilita após confirmação do master", async () => {
    state.data.can_manage = true;
    render(<AdminAppAccess />);
    fireEvent.click(screen.getByRole("button", { name: "Bloquear acesso da equipe" }));
    expect(state.setEnabled).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Confirmar" })); });
    expect(state.setEnabled).toHaveBeenCalledWith(false);
  });

  it("master pode reativar pelo mesmo controle", async () => {
    state.data = { enabled: false, can_manage: true, invoice_notice_enabled: false };
    render(<AdminAppAccess />);
    fireEvent.click(screen.getByRole("button", { name: "Reativar acesso da equipe" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Confirmar" })); });
    expect(state.setEnabled).toHaveBeenCalledWith(true);
  });

  it("mostra aviso somente quando habilitado e painel bloqueado", () => {
    state.data.enabled = false;
    state.data.invoice_notice_enabled = true;
    renderGate("/parceiro");
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("não mostra aviso quando desligado", () => {
    state.data.enabled = false;
    renderGate("/admin");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each(["/", "/meus-agendamentos", "/parceiro"])("não cobra fatura em acesso liberado: %s", path => {
    state.data.invoice_notice_enabled = true;
    renderGate(path);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("master liga aviso sem alterar bloqueio", async () => {
    state.data.can_manage = true;
    render(<AdminAppAccess />);
    await act(async () => { fireEvent.click(screen.getByRole("switch")); });
    expect(state.setInvoiceNotice).toHaveBeenCalledWith(true);
    expect(state.setEnabled).not.toHaveBeenCalled();
  });

  it("master desliga aviso sem reativar acesso", async () => {
    state.data = { enabled: false, can_manage: true, invoice_notice_enabled: true };
    render(<AdminAppAccess />);
    await act(async () => { fireEvent.click(screen.getByRole("switch")); });
    expect(state.setInvoiceNotice).toHaveBeenCalledWith(false);
    expect(state.setEnabled).not.toHaveBeenCalled();
  });
});