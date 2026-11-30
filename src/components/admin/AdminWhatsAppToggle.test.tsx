import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminWhatsApp from "./AdminWhatsApp";
import { MASTER_ADMIN_ID } from "@/lib/internalNotices";

const authState = vi.hoisted(() => ({ user: null as { id: string } | null }));
const upsertMock = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authState }));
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
            in: async () => ({ data: [{ key: "evolution_enabled", value: "true" }], error: null }),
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

beforeEach(() => upsertMock.mockClear());
afterEach(() => cleanup());

describe("Restrição da chave Integração WhatsApp", () => {
  it("bloqueia a alteração da chave para administradores que não são Walliston master", async () => {
    authState.user = { id: "outro-admin-id" };
    render(<AdminWhatsApp />);
    const toggle = await screen.findByRole("switch", { name: "Integração WhatsApp ativada" });
    expect(toggle).toBeDisabled();
    expect(screen.getByText("Somente o administrador master Walliston pode alterar esta chave.")).toBeVisible();
    fireEvent.click(toggle);
    expect(upsertMock).not.toHaveBeenCalled();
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
});