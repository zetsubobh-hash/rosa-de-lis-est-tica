import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminWhatsApp from "./AdminWhatsApp";
import { MASTER_ADMIN_ID } from "@/lib/internalNotices";

const authState = vi.hoisted(() => ({ user: null as { id: string } | null }));
const upsertMock = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
const toastMock = vi.hoisted(() => vi.fn());
const selectedKeys = vi.hoisted(() => vi.fn());

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authState }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: toastMock }) }));
vi.mock("@/components/admin/WhatsAppQRGenerator", () => ({ default: () => null }));
vi.mock("@/components/admin/WhatsAppBookingBot", () => ({ default: () => null }));
vi.mock("@/components/BirthdayRoulette", () => ({ default: () => null }));
vi.mock("@/components/admin/ClientBirthdayPreview", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: authState.user, access_token: "tok" } } }) },
    from: (table: string) => {
      if (table === "payment_settings") {
        return {
          select: () => ({
            in: async (key: string, keys: string[]) => { selectedKeys(keys); return { data: [{ key: "evolution_enabled", value: "true" }], error: null }; },
          }),
          upsert: upsertMock,
        };
      }
      if (table === "services") return { select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }) }) };
      if (table === "site_settings") return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }), in: async () => ({ data: [] }) }) };
      if (table === "partners") return { select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }) }) };
      if (table === "user_roles") return { select: () => ({ eq: async () => ({ data: [] }) }) };
      return { select: () => ({ in: async () => ({ data: [] }) }) };
    },
  },
}));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ base64: "data:image/png;base64,aGVsbG8=" }), { headers: { "Content-Type": "application/json" } })));
  upsertMock.mockClear();
  toastMock.mockClear();
  selectedKeys.mockClear();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Restrição da chave Integração WhatsApp", () => {
  it("Walliston salva manualmente o aviso sem alterar a conexão", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    render(<AdminWhatsApp />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Aviso de conexão" }), { target: { value: "Consulte a equipe antes de conectar." } });
    expect(upsertMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar aviso" }));
    await waitFor(() => expect(upsertMock).toHaveBeenCalledWith({ key: "whatsapp_connection_notice", value: "Consulte a equipe antes de conectar.", updated_by: MASTER_ADMIN_ID }, { onConflict: "key" }));
    expect(fetch).not.toHaveBeenCalled();
  });
  it("Jaqueline não pode gravar o aviso pelo salvamento geral", async () => {
    authState.user = { id: "bf3d1422-298f-421e-a0e7-55a63e18c6ce" };
    render(<AdminWhatsApp />);
    await screen.findByRole("button", { name: "Gerar QR Code" });
    fireEvent.click(screen.getByRole("button", { name: /Salvar todas/i }));
    await waitFor(() => expect(upsertMock).toHaveBeenCalled());
    expect(upsertMock.mock.calls.some(call => call[0]?.key === "whatsapp_connection_notice")).toBe(false);
  });
  it("Jaqueline solicita o QR da instância configurada sem criar ou desconectar", async () => {
    authState.user = { id: "bf3d1422-298f-421e-a0e7-55a63e18c6ce" };
    render(<AdminWhatsApp />);
    fireEvent.click(await screen.findByRole("button", { name: "Gerar QR Code" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/functions/v1/evolution"), expect.objectContaining({ body: JSON.stringify({ action: "connect_qrcode" }) })));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(upsertMock).not.toHaveBeenCalled();
  });
  it("bloqueia a alteração da chave para administradores que não são Walliston master", async () => {
    authState.user = { id: "outro-admin-id" };
    render(<AdminWhatsApp />);
    const toggle = await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    expect(toggle).toBeDisabled();
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it("mostra mensagem de permissão quando outro admin tenta desativar a chave", async () => {
    authState.user = { id: "outro-admin-id" };
    render(<AdminWhatsApp />);
    const toggle = await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    fireEvent.click(toggle.parentElement as HTMLElement);
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "Você não tem permissão para desativar esta opção.",
      }),
    );
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it("não mostra a mensagem de permissão para o administrador master Walliston", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    render(<AdminWhatsApp />);
    const toggle = await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    fireEvent.click(toggle.parentElement as HTMLElement);
    expect(toastMock).not.toHaveBeenCalled();
  });

  it("permite que o administrador master Walliston altere a chave", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    render(<AdminWhatsApp />);
    const toggle = await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    expect(toggle).toBeEnabled();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(upsertMock).toHaveBeenCalledWith(
        { key: "evolution_enabled", value: "false", updated_by: MASTER_ADMIN_ID },
        { onConflict: "key" },
      ),
    );
  });
  it("não solicita chaves privadas nem oferece consulta de status para outro admin", async () => {
    authState.user = { id: "bf3d1422-298f-421e-a0e7-55a63e18c6ce" };
    render(<AdminWhatsApp />);
    await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    const keys = selectedKeys.mock.calls[0]?.[0] || [];
    expect(keys).not.toContain("evolution_api_key");
    expect(keys).not.toContain("evolution_api_url");
    expect(keys).not.toContain("evolution_instance_name");
    expect(screen.queryByRole("button", { name: "Verificar Status" })).not.toBeInTheDocument();
  });
  it("permite ao master consultar o status e carregar as configurações privadas", async () => {
    authState.user = { id: MASTER_ADMIN_ID };
    render(<AdminWhatsApp />);
    await screen.findByRole("button", { name: "Verificar Status" });
    expect(selectedKeys.mock.calls[0]?.[0]).toContain("evolution_api_key");
  });
});
