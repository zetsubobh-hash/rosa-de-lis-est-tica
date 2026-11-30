import { describe, expect, it } from "vitest";
import {
  filterPendingNotices,
  isMasterAdmin,
  MASTER_ADMIN_ID,
  NOTICE_MESSAGE_MAX,
  NOTICE_TITLE_MAX,
  validateNoticeInput,
  type InternalNotice,
} from "./internalNotices";

const baseNotice = (overrides: Partial<InternalNotice> = {}): InternalNotice => ({
  id: "n-1",
  recipient_user_id: "user-1",
  title: "Informativo",
  message: "Mensagem de teste.",
  is_active: true,
  frequency: "once",
  created_at: "2026-11-30T12:00:00Z",
  updated_at: "2026-11-30T12:00:00Z",
  ...overrides,
});

describe("Regras dos Avisos internos", () => {
  it("autoriza somente o administrador master", () => {
    expect(isMasterAdmin(MASTER_ADMIN_ID)).toBe(true);
    expect(isMasterAdmin("outro-admin")).toBe(false);
    expect(isMasterAdmin(null)).toBe(false);
  });

  it("valida destinatário, título, mensagem e frequência", () => {
    expect(validateNoticeInput({ recipient_user_id: "", title: "Oi", message: "Msg", frequency: "once", is_active: true })).toMatchObject({ ok: false });
    expect(validateNoticeInput({ recipient_user_id: "u1", title: "   ", message: "Msg", frequency: "once", is_active: true })).toMatchObject({ ok: false });
    expect(validateNoticeInput({ recipient_user_id: "u1", title: "a".repeat(NOTICE_TITLE_MAX + 1), message: "Msg", frequency: "once", is_active: true })).toMatchObject({ ok: false });
    expect(validateNoticeInput({ recipient_user_id: "u1", title: "Oi", message: "   ", frequency: "once", is_active: true })).toMatchObject({ ok: false });
    expect(validateNoticeInput({ recipient_user_id: "u1", title: "Oi", message: "a".repeat(NOTICE_MESSAGE_MAX + 1), frequency: "once", is_active: true })).toMatchObject({ ok: false });
    expect(validateNoticeInput({ recipient_user_id: " u1 ", title: " Informativo ", message: " Olá! ", frequency: "every_login", is_active: true })).toEqual({
      ok: true,
      value: { recipient_user_id: "u1", title: "Informativo", message: "Olá!", frequency: "every_login", is_active: true },
    });
  });

  it("filtra avisos inativos, já lidos (uma vez) e já exibidos na sessão", () => {
    const notices = [
      baseNotice({ id: "inactive", is_active: false }),
      baseNotice({ id: "once-read", frequency: "once" }),
      baseNotice({ id: "once-new", frequency: "once" }),
      baseNotice({ id: "always-new", frequency: "every_login" }),
      baseNotice({ id: "always-shown", frequency: "every_login" }),
    ];
    const pending = filterPendingNotices(notices, new Set(["once-read", "always-new"]), new Set(["always-shown"]));
    expect(pending.map((n) => n.id)).toEqual(["once-new", "always-new"]);
  });
});