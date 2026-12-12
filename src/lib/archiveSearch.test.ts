import { describe, expect, it, vi } from "vitest";
import { listArchivedImages, listArchivedMedia, searchArchivedMessages } from "../../supabase/functions/evolution-conversations/archiveSearch";

describe("Busca geral de conversas", () => {
  it("lista apenas candidatos de áudio não excluídos na instância selecionada antes da paginação", async () => {
    const query: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [], count: 25 }) };
    for (const key of ["select", "eq", "is", "order"]) query[key].mockReturnValue(query);
    const result = await listArchivedMedia({ from: vi.fn().mockReturnValue(query) }, "selected-source", 2, "audio");
    expect(query.eq.mock.calls).toEqual([["instance", "selected-source"], ["content->>kind", "audio"]]);
    expect(query.is).toHaveBeenCalledWith("deleted_at", null);
    expect(query.range).toHaveBeenCalledWith(24, 47);
    expect(result).toEqual({ results: [], total: 25, pages: 2 });
  });
  it("a busca geral também localiza conversas pelo celular parcial, sem exigir o número no texto da mensagem", async () => {
    const query: any = { select: vi.fn(), eq: vi.fn(), or: vi.fn(), order: vi.fn(), range: vi.fn().mockResolvedValue({ data: [{ jid: "553195882521@s.whatsapp.net", name: "Cliente", last_message: { id: "1", text: "Olá" } }], count: 1 }) };
    for (const key of ["select", "eq", "or", "order"]) query[key].mockReturnValue(query);
    const db = { from: vi.fn().mockReturnValue(query) };
    const result = await searchArchivedMessages(db, "Rosa de Lis", "2521", 1);
    expect(db.from).toHaveBeenCalledWith("evolution_active_conversations");
    expect(query.eq).toHaveBeenCalledWith("instance", "Rosa de Lis");
    expect(query.or).toHaveBeenCalledWith("phone.ilike.%2521%");
    expect(result).toMatchObject({ mode: "phone", total: 1, results: [{ chat: { phone: "553195882521" }, message: { text: "Olá" } }] });
  });
  it("busca todas as conversas da instância antes de paginar e identifica cada contato", async () => {
    const messages = [{ jid: "ana", content: { id: "1", text: "Horário de Ana" } }, { jid: "bia", content: { id: "2", text: "Horário de Bia" } }];
    const range = vi.fn().mockResolvedValue({ data: messages, count: 120, error: null });
    const messageQuery: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), ilike: vi.fn(), order: vi.fn(), range };
    for (const name of ["select", "eq", "is", "ilike", "order"]) messageQuery[name].mockReturnValue(messageQuery);
    const contactQuery: any = { select: vi.fn(), eq: vi.fn(), in: vi.fn().mockResolvedValue({ data: [{ jid: "ana", name: "Ana", phone: "5511999999999", phone_verified: true }, { jid: "bia", name: "Bia", phone: null }], error: null }) };
    contactQuery.select.mockReturnValue(contactQuery); contactQuery.eq.mockReturnValue(contactQuery);
    const db = { from: vi.fn((table: string) => table === "evolution_message_archive" ? messageQuery : contactQuery) };
    const result = await searchArchivedMessages(db, "configured-instance", "HORÁRIO", 2);
    expect(messageQuery.eq.mock.calls).toEqual([["instance", "configured-instance"]]);
    expect(messageQuery.is).toHaveBeenCalledWith("deleted_at", null);
    expect(messageQuery.ilike).toHaveBeenCalledWith("search_text", "%horario%");
    expect(range).toHaveBeenCalledWith(50, 99);
    expect(messageQuery.ilike.mock.invocationCallOrder[0]).toBeLessThan(range.mock.invocationCallOrder[0]);
    expect(contactQuery.eq).toHaveBeenCalledWith("instance", "configured-instance");
    expect(contactQuery.in).toHaveBeenCalledWith("jid", ["ana", "bia"]);
    expect(result.total).toBe(120); expect(result.pages).toBe(3);
    expect(result.results).toMatchObject([{ chat: { name: "Ana", phone: "5511999999999" }, message: { id: "1" } }, { chat: { name: "Bia", phone: null }, message: { id: "2" } }]);
  });
  it("não consulta nem expõe o histórico quando o termo está vazio", async () => {
    const db = { from: vi.fn() };
    expect(await searchArchivedMessages(db, "configured-instance", "  %_ ", 1)).toEqual({ results: [], total: 0, pages: 1 });
    expect(db.from).not.toHaveBeenCalled();
  });

  it("lista imagens arquivadas da instância com paginação de 24 itens e identifica cada contato", async () => {
    const rows = [{ jid: "5511999999999@s.whatsapp.net", content: { id: "img-1", kind: "image", text: "Antes", timestamp: 200 } }];
    const range = vi.fn().mockResolvedValue({ data: rows, count: 50, error: null });
    const messageQuery: any = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), range };
    for (const name of ["select", "eq", "is", "order"]) messageQuery[name].mockReturnValue(messageQuery);
    const contactQuery: any = { select: vi.fn(), eq: vi.fn(), in: vi.fn().mockResolvedValue({ data: [{ jid: "5511999999999@s.whatsapp.net", name: "Carla", phone: "5511999999999", unread: 0 }], error: null }) };
    contactQuery.select.mockReturnValue(contactQuery); contactQuery.eq.mockReturnValue(contactQuery);
    const db = { from: vi.fn((table: string) => table === "evolution_message_archive" ? messageQuery : contactQuery) };
    const result = await listArchivedImages(db, "configured-instance", 2);
    expect(messageQuery.eq.mock.calls).toEqual([["instance", "configured-instance"], ["content->>kind", "image"]]);
    expect(range).toHaveBeenCalledWith(24, 47);
    expect(result.total).toBe(50);
    expect(result.pages).toBe(3);
    expect(result.results).toMatchObject([{ chat: { name: "Carla", phone: "5511999999999" }, message: { id: "img-1", kind: "image" } }]);
  });
});