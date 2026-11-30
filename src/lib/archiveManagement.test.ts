import { describe, expect, it, vi } from "vitest";
import { archivedChat, deleteArchivedMessage, listActiveChats, listDeletedMessages, restoreArchivedMessage, phoneSearchVariants } from "../../supabase/functions/evolution-conversations/archiveManagement";

describe("Histórico Evolution separado e preservado", () => {
  it("busca celular completo formatado e aceita o nono dígito ausente no Evolution", () => {
    expect(phoneSearchVariants("+55 (31) 99588-2521")).toEqual(["5531995882521", "553195882521"]);
    expect(phoneSearchVariants("(31) 99588-2521")).toEqual(["31995882521", "3195882521"]);
  });
  it("busca trecho do celular sem exigir DDI ou DDD", () => {
    expect(phoneSearchVariants("2521")).toEqual(["2521"]);
    expect(phoneSearchVariants("99588-2521")).toEqual(["995882521", "95882521"]);
    expect(phoneSearchVariants("Ana 2")).toEqual([]);
  });
  it("filtra telefones reais antes da paginação sem buscar IDs de mensagens ou LIDs", async () => {
    const query: any = { select: vi.fn(), eq: vi.fn(), or: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 0 }) };
    for (const key of ["select", "eq", "or", "order"]) query[key].mockReturnValue(query);
    await listActiveChats({ from: () => query }, "Rosa de Lis", "(31) 99588-2521", 1);
    expect(query.or).toHaveBeenCalledWith("phone.ilike.%31995882521%,phone.ilike.%3195882521%");
    expect(query.or.mock.invocationCallOrder[0]).toBeLessThan(query.range.mock.invocationCallOrder[0]);
  });
  it("restaura apenas a mensagem excluída escolhida sem modificar seu conteúdo ou o Evolution", async () => {
    const query: any = { update: vi.fn(), eq: vi.fn(), not: vi.fn(), select: vi.fn().mockResolvedValue({ data: [{ message_id: "important" }] }) };
    for (const key of ["update", "eq", "not"]) query[key].mockReturnValue(query);
    const db = { from: vi.fn().mockReturnValue(query) };
    expect(await restoreArchivedMessage(db, "evolution|Rosa de Lis", "5531995882521@s.whatsapp.net", "important")).toEqual({ restored: true, id: "important" });
    expect(query.update).toHaveBeenCalledWith({ deleted_at: null });
    expect(query.eq.mock.calls).toEqual([["instance", "evolution|Rosa de Lis"], ["jid", "5531995882521@s.whatsapp.net"], ["message_id", "important"]]);
    expect(query.not).toHaveBeenCalledWith("deleted_at", "is", null);
    expect(db.from).toHaveBeenCalledTimes(1);
  });
  it("recusa restauração sem confirmação da mensagem retornada", async () => {
    const query: any = { update: vi.fn(), eq: vi.fn(), not: vi.fn(), select: vi.fn().mockResolvedValue({ data: [{ message_id: "other" }] }) };
    for (const key of ["update", "eq", "not"]) query[key].mockReturnValue(query);
    await expect(restoreArchivedMessage({ from: () => query }, "wrong-instance", "jid", "important")).rejects.toThrow("Mensagem excluída não encontrada");
  });
  it("lista apenas mensagens excluídas da instância selecionada antes de paginar", async () => {
    const query: any = { select: vi.fn(), eq: vi.fn(), not: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 41 }) };
    for (const key of ["select", "eq", "not", "order"]) query[key].mockReturnValue(query);
    expect(await listDeletedMessages({ from: () => query }, "evolution|Rosa de Lis", 2)).toEqual({ results: [], total: 41, pages: 3 });
    expect(query.eq).toHaveBeenCalledWith("instance", "evolution|Rosa de Lis");
    expect(query.not).toHaveBeenCalledWith("deleted_at", "is", null);
    expect(query.range).toHaveBeenCalledWith(20, 39);
    expect(query.eq.mock.invocationCallOrder[0]).toBeLessThan(query.range.mock.invocationCallOrder[0]);
  });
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