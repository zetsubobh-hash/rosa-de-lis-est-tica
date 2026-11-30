import { describe, expect, it } from "vitest";
import { canManageWhatsAppApi, canConnectWhatsApp, WHATSAPP_MASTER_ID } from "../../supabase/functions/_shared/whatsappApiAccess";
describe("Configuração privada do WhatsApp", () => {
  it("permite QR Code para Jaqueline admin, mas não para clientes ou outros admins", () => {
    expect(canConnectWhatsApp("bf3d1422-298f-421e-a0e7-55a63e18c6ce", true)).toBe(true);
    expect(canConnectWhatsApp("bf3d1422-298f-421e-a0e7-55a63e18c6ce", false)).toBe(false);
    expect(canConnectWhatsApp("other-admin", true)).toBe(false);
    expect(canConnectWhatsApp(WHATSAPP_MASTER_ID, true)).toBe(true);
  });
  it("permite somente Walliston com papel admin", () => {
    expect(canManageWhatsAppApi(WHATSAPP_MASTER_ID, true)).toBe(true);
    expect(canManageWhatsAppApi(WHATSAPP_MASTER_ID, false)).toBe(false);
  });
  it("nega consulta de status e configuração para Jaqueline e outros administradores", () => {
    expect(canManageWhatsAppApi("bf3d1422-298f-421e-a0e7-55a63e18c6ce", true)).toBe(false);
    expect(canManageWhatsAppApi("other-admin", true)).toBe(false);
    expect(canManageWhatsAppApi(undefined, false)).toBe(false);
  });
});