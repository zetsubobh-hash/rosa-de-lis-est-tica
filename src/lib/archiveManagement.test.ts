import { describe, expect, it, vi } from "vitest";
import { archivedChat, deleteArchivedMessage, listActiveChats } from "../../supabase/functions/evolution-conversations/archiveManagement";

describe("Histórico Evolution separado e preservado", () => {
  it("lista somente a visão de conversas com mensagens, na instância escolhida, antes da paginação", async () => {
    const query: any = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 105 }) };
    for (const key of ["select", "eq", "order"]) query[key].mockReturnValue(query);
    const db = { from: vi.fn().mockReturnValue(query) };
    expect(await listActiveChats(db, "evolution|Rosa de Lis", "", 3)).toEqual({ chats: [], total: 105, pages: 3 });
    expect(db.from).toHaveBeenCalledWith("evolution_active_conversations");
    expect(query.eq).toHaveBeenCalledWith("instance", "evolution|Rosa de Lis");
    expect(query.range).toHaveBeenCalledWith(100, 149);
    expect(query.eq.mock.invocationCallOrder[0]).toBeLessThan(query.range.mock.invocationCallOrder[0]);
  });
  it("exclui somente a mensagem selecionada da instância e conversa, sem apagar fisicamente", async () => {
    const query: any = { update: vi.fn(), eq: vi.fn(), is: vi.fn(), select: vi.fn().mockResolvedValue({ data: [{ message_id: "chosen" }] }) };
    for (const key of ["update", "eq", "is"]) query[key].mockReturnValue(query);
    const db = { from: vi.fn().mockReturnValue(query) };
    expect(await deleteArchivedMessage(db, "evolution|Rosa de Lis", "5531995882521@s.whatsapp.net", "chosen")).toEqual({ deleted: true, id: "chosen" });
    expect(query.eq.mock.calls).toEqual([["instance", "evolution|Rosa de Lis"], ["jid", "5531995882521@s.whatsapp.net"], ["message_id", "chosen"]]);
    expect(query.update).toHaveBeenCalledWith({ deleted_at: expect.any(String) });
    expect(query.is).toHaveBeenCalledWith("deleted_at", null);
    expect(db.from).toHaveBeenCalledTimes(1);
  });
  it("não anuncia exclusão quando a mensagem não pertence à instância e conversa", async () => {
    const query: any = { update: vi.fn(), eq: vi.fn(), is: vi.fn(), select: vi.fn().mockResolvedValue({ data: [] }) };
    for (const key of ["update", "eq", "is"]) query[key].mockReturnValue(query);
    await expect(deleteArchivedMessage({ from: () => query }, "wrong-instance", "jid", "chosen")).rejects.toThrow("Mensagem não encontrada");
  });
  it("não mostra celulares antigos não verificados em identificadores LID", () => {
    expect(archivedChat({ jid: "123456789012345@lid", phone: "50973527543890", phone_verified: false }).phone).toBeNull();
    expect(archivedChat({ jid: "123456789012345@lid", phone: "5531995882521", phone_verified: true }).phone).toBe("5531995882521");
    expect(archivedChat({ jid: "5531995882521@s.whatsapp.net", phone: "50973527543890" }).phone).toBe("5531995882521");
  });
});